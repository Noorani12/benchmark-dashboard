require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const helmet = require('helmet');

const { MONGO_URI, SESSION_SECRET, PORT = 3000, NODE_ENV } = process.env;
if (!MONGO_URI || !SESSION_SECRET) {
  console.error('Set MONGO_URI and SESSION_SECRET in .env');
  process.exit(1);
}
const isProd = NODE_ENV === 'production';
const app = express();
if (isProd) app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: isProd ? [] : null } } }));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor', express.static(path.join(__dirname, 'node_modules/chart.js/dist')));

async function start() {
  await mongoose.connect(MONGO_URI);
  app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ client: mongoose.connection.getClient() }),
    cookie: { httpOnly: true, sameSite: 'strict', secure: isProd, maxAge: 2 * 60 * 60 * 1000 }
  }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/runs', require('./routes/runs'));
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Server error' : 'Invalid request' });
  });
  app.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`));
}
start().catch(err => { console.error(err.message); process.exit(1); });
