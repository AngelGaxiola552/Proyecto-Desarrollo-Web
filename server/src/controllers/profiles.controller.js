// GET    /api/profiles       — Listar perfiles del usuario
// POST   /api/profiles       — Crear perfil
// GET    /api/profiles/:id   — Detalle
// PATCH  /api/profiles/:id   — Editar
// DELETE /api/profiles/:id   — Borrar
const Profile = require('../models/Profile');
const { profileSchema, profileUpdateSchema } = require('../validators/profile.validators');
const { log } = require('../services/activityLogger');

function ownOrAdmin(profile, req, res) {
  if (profile.userId.toString() !== req.user.id && req.user.role !== 'admin') {
    res.status(403).json({ error: 'Sin permiso' });
    return false;
  }
  return true;
}

async function listProfiles(req, res, next) {
  try {
    const { q = '', sort = 'name', page = '1', limit = '10' } = req.query;
    const filter = { userId: req.user.id };
    if (q) filter.name = { $regex: q, $options: 'i' };

    const sortObj = sort === 'name' ? { name: 1 } : { createdAt: -1 };
    const pageN   = Math.max(1, parseInt(page));
    const limitN  = Math.min(50, Math.max(1, parseInt(limit)));
    const [items, total] = await Promise.all([
      Profile.find(filter).sort(sortObj).skip((pageN - 1) * limitN).limit(limitN),
      Profile.countDocuments(filter),
    ]);

    res.json({ items, total, page: pageN, pages: Math.ceil(total / limitN) });
  } catch (err) { next(err); }
}

async function createProfile(req, res, next) {
  try {
    const data    = profileSchema.parse(req.body);
    const profile = await Profile.create({ userId: req.user.id, ...data });
    log({ userId: req.user.id, action: 'profile.create', entity: 'profiles', entityId: profile._id, ip: req.ip });
    res.status(201).json(profile);
  } catch (err) { next(err); }
}

async function getProfile(req, res, next) {
  try {
    const profile = await Profile.findById(req.params.id);
    if (!profile) return res.status(404).json({ error: 'Perfil no encontrado' });
    if (!ownOrAdmin(profile, req, res)) return;
    res.json(profile);
  } catch (err) { next(err); }
}

async function updateProfile(req, res, next) {
  try {
    const profile = await Profile.findById(req.params.id);
    if (!profile) return res.status(404).json({ error: 'Perfil no encontrado' });
    if (!ownOrAdmin(profile, req, res)) return;
    const data = profileUpdateSchema.parse(req.body);
    Object.assign(profile, data);
    await profile.save();
    log({ userId: req.user.id, action: 'profile.update', entity: 'profiles', entityId: profile._id, ip: req.ip });
    res.json(profile);
  } catch (err) { next(err); }
}

async function deleteProfile(req, res, next) {
  try {
    const profile = await Profile.findById(req.params.id);
    if (!profile) return res.status(404).json({ error: 'Perfil no encontrado' });
    if (!ownOrAdmin(profile, req, res)) return;
    log({ userId: req.user.id, action: 'profile.delete', entity: 'profiles', entityId: profile._id, ip: req.ip });
    await profile.deleteOne();
    res.json({ message: 'Perfil eliminado' });
  } catch (err) { next(err); }
}

module.exports = { listProfiles, createProfile, getProfile, updateProfile, deleteProfile };
