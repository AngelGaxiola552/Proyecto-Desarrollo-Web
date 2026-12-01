// GET    /api/targets       — Listar targets del usuario (con filtros y paginado)
// POST   /api/targets       — Crear target
// GET    /api/targets/:id   — Detalle
// PATCH  /api/targets/:id   — Editar
// DELETE /api/targets/:id   — Borrar
const Target = require('../models/Target');
const { targetSchema, targetUpdateSchema } = require('../validators/target.validators');
const { log } = require('../services/activityLogger');

function ownOrAdmin(target, req, res) {
  if (target.userId.toString() !== req.user.id && req.user.role !== 'admin') {
    res.status(403).json({ error: 'Sin permiso' });
    return false;
  }
  return true;
}

async function listTargets(req, res, next) {
  try {
    const { q = '', tag = '', sort = 'alias', page = '1', limit = '10' } = req.query;
    const filter = { userId: req.user.id };
    if (tag) filter.tags = tag;
    if (q) filter.$or = [
      { alias: { $regex: q, $options: 'i' } },
      { host:  { $regex: q, $options: 'i' } },
      { notes: { $regex: q, $options: 'i' } },
    ];

    const sortObj = sort === 'alias' ? { alias: 1 } : { createdAt: -1 };
    const pageN   = Math.max(1, parseInt(page));
    const limitN  = Math.min(50, Math.max(1, parseInt(limit)));
    const [items, total] = await Promise.all([
      Target.find(filter).sort(sortObj).skip((pageN - 1) * limitN).limit(limitN),
      Target.countDocuments(filter),
    ]);

    res.json({ items, total, page: pageN, pages: Math.ceil(total / limitN) });
  } catch (err) { next(err); }
}

async function createTarget(req, res, next) {
  try {
    const data   = targetSchema.parse(req.body);
    const target = await Target.create({ userId: req.user.id, ...data });
    log({ userId: req.user.id, action: 'target.create', entity: 'targets', entityId: target._id, ip: req.ip });
    res.status(201).json(target);
  } catch (err) { next(err); }
}

async function getTarget(req, res, next) {
  try {
    const target = await Target.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Target no encontrado' });
    if (!ownOrAdmin(target, req, res)) return;
    res.json(target);
  } catch (err) { next(err); }
}

async function updateTarget(req, res, next) {
  try {
    const target = await Target.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Target no encontrado' });
    if (!ownOrAdmin(target, req, res)) return;

    const data = targetUpdateSchema.parse(req.body);
    Object.assign(target, data);
    await target.save();
    log({ userId: req.user.id, action: 'target.update', entity: 'targets', entityId: target._id, ip: req.ip });
    res.json(target);
  } catch (err) { next(err); }
}

async function deleteTarget(req, res, next) {
  try {
    const target = await Target.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Target no encontrado' });
    if (!ownOrAdmin(target, req, res)) return;
    log({ userId: req.user.id, action: 'target.delete', entity: 'targets', entityId: target._id, ip: req.ip });
    await target.deleteOne();
    res.json({ message: 'Target eliminado' });
  } catch (err) { next(err); }
}

module.exports = { listTargets, createTarget, getTarget, updateTarget, deleteTarget };
