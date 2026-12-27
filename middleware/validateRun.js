const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;

module.exports = (req, res, next) => {
  const { label, results } = req.body || {};
  const fail = error => res.status(400).json({ error });
  if (!isText(label, 60)) return fail('label must be 1-60 characters');
  if (!Array.isArray(results) || results.length < 1 || results.length > 500)
    return fail('results must contain 1-500 items');

  const names = new Set();
  const clean = [];
  for (const r of results) {
    if (!r || !isText(r.name, 80)) return fail('Each result needs a name (1-80 characters)');
    if (!Number.isFinite(r.timeMs) || r.timeMs <= 0) return fail('timeMs must be a positive number');
    const name = r.name.trim();
    if (names.has(name)) return fail('Benchmark names must be unique');
    names.add(name);
    clean.push({ name, timeMs: r.timeMs });
  }
  req.run = { label: label.trim(), results: clean };
  next();
};
