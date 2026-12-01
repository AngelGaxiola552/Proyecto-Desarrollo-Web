// GET    /api/users/me      — Ver perfil propio
// PATCH  /api/users/me      — Actualizar perfil propio
// DELETE /api/users/me      — Eliminar cuenta propia (pide contraseña)
// GET    /api/users         — Listar usuarios (admin)
// POST   /api/users         — Crear usuario (admin)
// PATCH  /api/users/:id     — Editar usuario o rol (admin)
// DELETE /api/users/:id     — Dar de baja usuario (admin)
const bcrypt  = require('bcrypt');
const User    = require('../models/User');
const Target  = require('../models/Target');
const Profile = require('../models/Profile');
const Scan    = require('../models/Scan');
const { updateMeSchema, deleteMeSchema, adminCreateSchema, adminUpdateSchema } = require('../validators/user.validators');
const { log } = require('../services/activityLogger');

// ── Perfil propio ──────────────────────────────────────────────────────────
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(user); // toJSON quita passwordHash automáticamente
  } catch (err) { next(err); }
}

async function updateMe(req, res, next) {
  try {
    const data = updateMeSchema.parse(req.body);
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (data.email && data.email !== user.email && await User.findOne({ email: data.email })) {
      return res.status(409).json({ error: 'El correo ya está en uso' });
    }

    if (data.name)              user.name         = data.name;
    if (data.email)             user.email        = data.email;
    if (data.password)          user.passwordHash = await bcrypt.hash(data.password, 10);
    if (data.avatar !== undefined) user.avatar    = data.avatar;

    await user.save();
    log({ userId: user._id, action: 'user.update', entity: 'users', entityId: user._id, ip: req.ip });
    res.json(user);
  } catch (err) { next(err); }
}

async function deleteMe(req, res, next) {
  try {
    const { password } = deleteMeSchema.parse(req.body);
    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (!(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Contraseña incorrecta' });
    }

    // Borrar todos los recursos del usuario
    await Promise.all([
      Target.deleteMany({ userId: user._id }),
      Profile.deleteMany({ userId: user._id }),
      Scan.deleteMany({ userId: user._id }),
    ]);

    log({ userId: user._id, action: 'user.deleted', entity: 'users', entityId: user._id, ip: req.ip });
    await user.deleteOne();
    res.clearCookie('token');
    res.json({ message: 'Cuenta eliminada' });
  } catch (err) { next(err); }
}

// ── Admin: CRUD de usuarios ────────────────────────────────────────────────
async function listUsers(req, res, next) {
  try {
    const { q = '', role = '', page = '1', limit = '10' } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (q) filter.$or = [
      { name:  { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
    ];

    const pageN  = Math.max(1, parseInt(page));
    const limitN = Math.min(50, Math.max(1, parseInt(limit)));
    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: 1 }).skip((pageN - 1) * limitN).limit(limitN),
      User.countDocuments(filter),
    ]);

    res.json({ items, total, page: pageN, pages: Math.ceil(total / limitN) });
  } catch (err) { next(err); }
}

async function createUser(req, res, next) {
  try {
    const data = adminCreateSchema.parse(req.body);
    if (await User.findOne({ email: data.email })) {
      return res.status(409).json({ error: 'El correo ya está registrado' });
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({ name: data.name, email: data.email, passwordHash, role: data.role });
    log({ userId: req.user.id, action: 'admin.user.create', entity: 'users', entityId: user._id, ip: req.ip });
    res.status(201).json(user);
  } catch (err) { next(err); }
}

async function updateUser(req, res, next) {
  try {
    const data = adminUpdateSchema.parse(req.body);
    const user = await User.findById(req.params.id).select('+passwordHash');
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (data.email && data.email !== user.email && await User.findOne({ email: data.email })) {
      return res.status(409).json({ error: 'El correo ya está en uso' });
    }

    if (data.name)     user.name         = data.name;
    if (data.email)    user.email        = data.email;
    if (data.role)     user.role         = data.role;
    if (data.password) user.passwordHash = await bcrypt.hash(data.password, 10);

    await user.save();
    log({ userId: req.user.id, action: 'admin.user.update', entity: 'users', entityId: user._id, ip: req.ip });
    res.json(user);
  } catch (err) { next(err); }
}

async function deleteUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (user._id.toString() === req.user.id) {
      return res.status(400).json({ error: 'No puedes eliminarte a ti mismo' });
    }
    log({ userId: req.user.id, action: 'admin.user.delete', entity: 'users', entityId: user._id, ip: req.ip });
    await user.deleteOne();
    res.json({ message: 'Usuario eliminado' });
  } catch (err) { next(err); }
}

module.exports = { getMe, updateMe, deleteMe, listUsers, createUser, updateUser, deleteUser };
