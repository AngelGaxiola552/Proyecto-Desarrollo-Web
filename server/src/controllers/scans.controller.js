// POST /api/scans/preview    — Devolver el comando que se ejecutaría
// POST /api/scans            — Crear y lanzar escaneo (202)
// GET  /api/scans            — Historial con filtros y paginado
// GET  /api/scans/:id        — Detalle y estado (polling)
// PATCH /api/scans/:id       — Editar nombre, notas, etiquetas
// POST /api/scans/:id/cancel — Cancelar escaneo en curso
// DELETE /api/scans/:id      — Borrar del historial
const { spawn }  = require('child_process');
const Scan       = require('../models/Scan');
const Target     = require('../models/Target');
const Profile    = require('../models/Profile');
const { scanCreateSchema, scanUpdateSchema, previewSchema } = require('../validators/scan.validators');
const { buildArgs, buildPreview } = require('../services/buildCommand');
const { log } = require('../services/activityLogger');

const MAX_CONCURRENT   = 2;
const SCAN_TIMEOUT_MS  = 5 * 60 * 1000; // 5 minutos

// Mapa de procesos activos: scanId (string) → ChildProcess
const activeProcesses = new Map();

function ownOrAdmin(scan, req, res) {
  if (scan.userId.toString() !== req.user.id && req.user.role !== 'admin') {
    res.status(403).json({ error: 'Sin permiso' });
    return false;
  }
  return true;
}

// ── Preview ────────────────────────────────────────────────────────────────
function preview(req, res, next) {
  try {
    const { host, options } = previewSchema.parse(req.body);
    res.json({ command: buildPreview(host, options) });
  } catch (err) { next(err); }
}

// ── Crear y lanzar ─────────────────────────────────────────────────────────
async function createScan(req, res, next) {
  try {
    const data = scanCreateSchema.parse(req.body);

    // Regla: máximo MAX_CONCURRENT escaneos en curso por usuario
    const runningCount = await Scan.countDocuments({ userId: req.user.id, status: 'running' });
    if (runningCount >= MAX_CONCURRENT) {
      return res.status(429).json({ error: `No puedes tener más de ${MAX_CONCURRENT} escaneos en curso` });
    }

    // Resolver host: desde target o directo
    let host = data.hostSnapshot;
    if (data.targetId) {
      const target = await Target.findOne({ _id: data.targetId, userId: req.user.id });
      if (!target) return res.status(404).json({ error: 'Target no encontrado' });
      host = target.host;
    }
    if (!host) return res.status(400).json({ error: 'Se requiere targetId o hostSnapshot' });

    // Resolver opciones: desde perfil o directas
    let options = data.options || {};
    if (data.profileId) {
      const profile = await Profile.findOne({ _id: data.profileId, userId: req.user.id });
      if (!profile) return res.status(404).json({ error: 'Perfil no encontrado' });
      options = { ...profile.options.toObject(), ...options };
    }

    const args    = buildArgs(host, options);
    const cmdPrev = buildPreview(host, options);

    const ahora = new Date();
    const authorizedAt = data.authorizedAt && new Date(data.authorizedAt) <= ahora
      ? new Date(data.authorizedAt) : ahora;

    const scan = await Scan.create({
      userId:         req.user.id,
      name:           data.name || `Escaneo ${host}`,
      targetId:       data.targetId || null,
      hostSnapshot:   host,
      profileId:      data.profileId || null,
      options,
      commandPreview: cmdPrev,
      authorizedAt,
      status:         'running',
      startedAt:      new Date(),
      tags:           data.tags || [],
      notes:          data.notes || '',
    });

    log({ userId: req.user.id, action: 'scan.start', entity: 'scans', entityId: scan._id, meta: { host, command: cmdPrev, authorizedAt }, ip: req.ip });

    // Lanzar nmap en background
    let xmlOutput   = '';
    let errorOutput = '';
    const proc = spawn('nmap', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    activeProcesses.set(scan._id.toString(), proc);

    const timer = setTimeout(async () => {
      proc.kill('SIGTERM');
      activeProcesses.delete(scan._id.toString());
      await Scan.findByIdAndUpdate(scan._id, {
        status: 'failed', finishedAt: new Date(), durationMs: Date.now() - scan.startedAt.getTime(),
      });
      log({ userId: scan.userId, action: 'scan.timeout', entity: 'scans', entityId: scan._id, ip: '' });
    }, SCAN_TIMEOUT_MS);

    proc.stdout.on('data', (chunk) => { xmlOutput += chunk.toString(); });
    proc.stderr.on('data', (chunk) => { errorOutput += chunk.toString(); });

    proc.on('error', async (err) => {
      clearTimeout(timer);
      activeProcesses.delete(scan._id.toString());
      const errorMsg = err.code === 'ENOENT' ? 'Nmap no está instalado en el servidor' : err.message;
      await Scan.findByIdAndUpdate(scan._id, {
        status: 'failed', finishedAt: new Date(),
        durationMs: Date.now() - scan.startedAt.getTime(),
        result: { error: errorMsg },
      });
      log({ userId: scan.userId, action: 'scan.failed', entity: 'scans', entityId: scan._id, meta: { error: errorMsg }, ip: '' });
    });

    proc.on('close', async (code) => {
      clearTimeout(timer);
      activeProcesses.delete(scan._id.toString());

      // Verificar si ya fue cancelado o marcado por timeout
      const current = await Scan.findById(scan._id);
      if (!current || current.status !== 'running') return;

      const finishedAt = new Date();
      const durationMs = Date.now() - scan.startedAt.getTime();

      let status, result;
      if (code === 0 && xmlOutput) {
        status = 'completed';
        result = { raw: xmlOutput };
      } else {
        status = 'failed';
        result = { error: errorOutput || 'Nmap terminó con error' };
      }

      await Scan.findByIdAndUpdate(scan._id, { status, finishedAt, durationMs, result });
      log({ userId: scan.userId, action: `scan.${status}`, entity: 'scans', entityId: scan._id, meta: { durationMs }, ip: '' });
    });

    res.status(202).json({ id: scan._id.toString(), status: scan.status, commandPreview: cmdPrev });
  } catch (err) { next(err); }
}

// ── Historial ──────────────────────────────────────────────────────────────
async function listScans(req, res, next) {
  try {
    const { q = '', status = '', targetId = '', tag = '', from = '', to = '', sort = 'recent', page = '1', limit = '10' } = req.query;

    const filter = { userId: req.user.id };
    if (status)   filter.status   = status;
    if (targetId) filter.targetId = targetId;
    if (tag)      filter.tags     = tag;
    if (from || to) {
      filter.startedAt = {};
      if (from) filter.startedAt.$gte = new Date(from);
      if (to)   filter.startedAt.$lte = new Date(to);
    }
    if (q) filter.$or = [
      { name:         { $regex: q, $options: 'i' } },
      { hostSnapshot: { $regex: q, $options: 'i' } },
      { notes:        { $regex: q, $options: 'i' } },
    ];

    const sortMap = { oldest: { startedAt: 1 }, duration: { durationMs: -1 } };
    const sortObj = sortMap[sort] || { startedAt: -1 };
    const pageN   = Math.max(1, parseInt(page));
    const limitN  = Math.min(50, Math.max(1, parseInt(limit)));
    const [items, total] = await Promise.all([
      Scan.find(filter).sort(sortObj).skip((pageN - 1) * limitN).limit(limitN),
      Scan.countDocuments(filter),
    ]);

    res.json({ items, total, page: pageN, pages: Math.ceil(total / limitN) });
  } catch (err) { next(err); }
}

// ── Detalle ────────────────────────────────────────────────────────────────
async function getScan(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan) return res.status(404).json({ error: 'Escaneo no encontrado' });
    if (!ownOrAdmin(scan, req, res)) return;
    res.json(scan);
  } catch (err) { next(err); }
}

// ── Editar metadatos ───────────────────────────────────────────────────────
async function updateScan(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan) return res.status(404).json({ error: 'Escaneo no encontrado' });
    if (!ownOrAdmin(scan, req, res)) return;

    const data = scanUpdateSchema.parse(req.body);
    if (data.name  !== undefined) scan.name  = data.name;
    if (data.notes !== undefined) scan.notes = data.notes;
    if (data.tags  !== undefined) scan.tags  = data.tags;

    await scan.save();
    log({ userId: req.user.id, action: 'scan.update', entity: 'scans', entityId: scan._id, ip: req.ip });
    res.json(scan);
  } catch (err) { next(err); }
}

// ── Cancelar ───────────────────────────────────────────────────────────────
async function cancelScan(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan) return res.status(404).json({ error: 'Escaneo no encontrado' });
    if (!ownOrAdmin(scan, req, res)) return;

    if (scan.status !== 'running') {
      return res.status(400).json({ error: 'Solo se puede cancelar un escaneo en curso' });
    }

    const proc = activeProcesses.get(scan._id.toString());
    if (proc) proc.kill('SIGTERM');
    activeProcesses.delete(scan._id.toString());

    scan.status     = 'cancelled';
    scan.finishedAt = new Date();
    scan.durationMs = Date.now() - new Date(scan.startedAt).getTime();
    await scan.save();

    log({ userId: req.user.id, action: 'scan.cancel', entity: 'scans', entityId: scan._id, ip: req.ip });
    res.json({ message: 'Escaneo cancelado', scan });
  } catch (err) { next(err); }
}

// ── Borrar ─────────────────────────────────────────────────────────────────
async function deleteScan(req, res, next) {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan) return res.status(404).json({ error: 'Escaneo no encontrado' });
    if (!ownOrAdmin(scan, req, res)) return;
    if (scan.status === 'running') {
      return res.status(400).json({ error: 'No puedes borrar un escaneo en curso; cancélalo primero' });
    }
    log({ userId: req.user.id, action: 'scan.delete', entity: 'scans', entityId: scan._id, ip: req.ip });
    await scan.deleteOne();
    res.json({ message: 'Escaneo eliminado' });
  } catch (err) { next(err); }
}

module.exports = { preview, createScan, listScans, getScan, updateScan, cancelScan, deleteScan };
