// GET /api/activity — Bitácora con filtros y paginado (solo lectura)
// Usuario ve solo sus eventos; admin ve todos.
const Activity = require('../models/Activity');

async function listActivity(req, res, next) {
  try {
    const { action = '', userId: qUserId = '', from = '', to = '', page = '1', limit = '20' } = req.query;

    const filter = {};
    if (req.user.role !== 'admin') {
      filter.userId = req.user.id; // usuario normal: solo sus eventos
    } else if (qUserId) {
      filter.userId = qUserId;     // admin filtrando por usuario específico
    }

    if (action) filter.action = { $regex: action, $options: 'i' };
    if (from)   filter.timestamp = { ...filter.timestamp, $gte: new Date(from) };
    if (to)     filter.timestamp = { ...filter.timestamp, $lte: new Date(to) };

    const pageN  = Math.max(1, parseInt(page));
    const limitN = Math.min(100, Math.max(1, parseInt(limit)));
    const [items, total] = await Promise.all([
      Activity.find(filter).sort({ timestamp: -1 }).skip((pageN - 1) * limitN).limit(limitN),
      Activity.countDocuments(filter),
    ]);

    res.json({ items, total, page: pageN, pages: Math.ceil(total / limitN) });
  } catch (err) { next(err); }
}

module.exports = { listActivity };
