const router = require('express').Router();
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const requireLogin = require('../middleware/requireLogin');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: 'Too many attempts. Try again later.' } });

function readCredentials(body) {
  const { username, password } = body || {};
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,30}$/.test(username)) return null;
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return null;
  return { username: username.toLowerCase(), password };
}
const RULES = 'Username: 3-30 letters, numbers or _. Password: 8-72 characters.';

function startSession(req, res, next, user, status) {
  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.userId = user.id;
    res.status(status).json({ username: user.username });
  });
}

router.post('/register', limiter, async (req, res, next) => {
  const c = readCredentials(req.body);
  if (!c) return res.status(400).json({ error: RULES });
  try {
    const user = await User.create({ username: c.username, passwordHash: await bcrypt.hash(c.password, 12) });
    startSession(req, res, next, user, 201);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Username is taken' });
    next(err);
  }
});

router.post('/login', limiter, async (req, res, next) => {
  const c = readCredentials(req.body);
  const user = c && await User.findOne({ username: c.username });
  if (!user || !(await bcrypt.compare(c.password, user.passwordHash)))
    return res.status(401).json({ error: 'Wrong username or password' });
  startSession(req, res, next, user, 200);
});

router.post('/logout', requireLogin, (req, res, next) => {
  req.session.destroy(err => {
    if (err) return next(err);
    res.clearCookie('connect.sid').json({ ok: true });
  });
});

router.get('/me', requireLogin, async (req, res) => {
  const user = await User.findById(req.session.userId);
  if (!user) return res.status(401).json({ error: 'Please log in' });
  res.json({ username: user.username, baselineRunId: user.baselineRunId });
});

module.exports = router;
