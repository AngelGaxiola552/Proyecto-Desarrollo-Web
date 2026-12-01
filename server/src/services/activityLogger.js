// Registra un evento en la bitácora de actividad en MongoDB.
const Activity = require('../models/Activity');

function log({ userId, action, entity, entityId = null, meta = {}, ip = '' }) {
  // Fire-and-forget: no bloqueamos la respuesta HTTP por el log
  Activity.create({ userId, action, entity, entityId: entityId?.toString() || null, meta, ip })
    .catch((err) => console.error('activityLogger error:', err.message));
}

module.exports = { log };
