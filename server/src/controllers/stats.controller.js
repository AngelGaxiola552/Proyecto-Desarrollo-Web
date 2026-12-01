// GET /api/stats — Conteos para el dashboard del usuario actual
const Scan    = require('../models/Scan');
const Target  = require('../models/Target');
const Profile = require('../models/Profile');

async function getStats(req, res, next) {
  try {
    const uid = req.user.id;
    const [totalScans, runningScans, completedScans, failedScans, totalTargets, totalProfiles] = await Promise.all([
      Scan.countDocuments({ userId: uid }),
      Scan.countDocuments({ userId: uid, status: 'running' }),
      Scan.countDocuments({ userId: uid, status: 'completed' }),
      Scan.countDocuments({ userId: uid, status: 'failed' }),
      Target.countDocuments({ userId: uid }),
      Profile.countDocuments({ userId: uid }),
    ]);

    res.json({ totalScans, runningScans, completedScans, failedScans, totalTargets, totalProfiles });
  } catch (err) { next(err); }
}

module.exports = { getStats };
