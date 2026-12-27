const router = require('express').Router();
const { isValidObjectId } = require('mongoose');
const Run = require('../models/Run');
const User = require('../models/User');
const requireLogin = require('../middleware/requireLogin');
const validateRun = require('../middleware/validateRun');

router.use(requireLogin);

const findOwnRun = (id, userId) => isValidObjectId(id) ? Run.findOne({ _id: id, userId }) : null;

router.post('/', validateRun, async (req, res) => {
  const run = await Run.create({ ...req.run, userId: req.session.userId });
  res.status(201).json(run);
});

router.get('/', async (req, res) => {
  res.json(await Run.find({ userId: req.session.userId }).sort({ createdAt: -1 }).limit(50));
});

router.put('/:id/baseline', async (req, res) => {
  const run = await findOwnRun(req.params.id, req.session.userId);
  if (!run) return res.status(404).json({ error: 'Run not found' });
  await User.updateOne({ _id: req.session.userId }, { baselineRunId: run._id });
  res.json({ ok: true });
});

router.get('/:id/compare', async (req, res) => {
  const threshold = Number(req.query.threshold ?? 5);
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1000)
    return res.status(400).json({ error: 'Threshold must be 0-1000' });

  const run = await findOwnRun(req.params.id, req.session.userId);
  if (!run) return res.status(404).json({ error: 'Run not found' });
  const user = await User.findById(req.session.userId);
  const baseline = user.baselineRunId && await findOwnRun(user.baselineRunId, user._id);
  if (!baseline) return res.status(409).json({ error: 'Set a baseline run first' });

  const base = new Map(baseline.results.map(r => [r.name, r.timeMs]));
  const rows = run.results.map(({ name, timeMs }) => {
    const baselineMs = base.get(name) ?? null;
    const changePct = baselineMs === null ? null : ((timeMs - baselineMs) / baselineMs) * 100;
    return { name, timeMs, baselineMs, changePct, slower: changePct !== null && changePct > threshold };
  });
  const missing = baseline.results.map(r => r.name).filter(n => !run.results.some(r => r.name === n));
  res.json({ rows, missing });
});

module.exports = router;
