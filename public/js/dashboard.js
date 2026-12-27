const $ = id => document.getElementById(id);
let chart;
let baselineId;

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (res.status === 401) { location.href = 'index.html'; throw new Error('Please log in'); }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const show = text => { $('message').textContent = text; };

async function loadRuns(selected) {
  baselineId = (await api('/api/auth/me')).baselineRunId;
  const runs = await api('/api/runs');
  $('runs').replaceChildren(...runs.map(r =>
    new Option(`${r.label}, ${new Date(r.createdAt).toLocaleString()}${r._id === baselineId ? ' (baseline)' : ''}`, r._id)));
  if (selected) $('runs').value = selected;
  await render(runs.find(r => r._id === $('runs').value));
}

async function render(run) {
  $('rows').replaceChildren();
  chart?.destroy();
  if (!run) return show('Upload a JSON file to get started.');

  let rows = run.results.map(r => ({ ...r, baselineMs: null, changePct: null }));
  if (baselineId) {
    const data = await api(`/api/runs/${run._id}/compare?threshold=${encodeURIComponent($('threshold').value)}`);
    rows = data.rows;
    const slow = rows.filter(r => r.slower).length;
    show((slow ? `Warning: ${slow} benchmark(s) slower than the threshold.` : 'No regressions found.') +
      (data.missing.length ? ` Missing from this run: ${data.missing.join(', ')}` : ''));
  } else {
    show('Set a baseline to compare runs.');
  }

  for (const r of rows) {
    const tr = $('rows').insertRow();
    tr.className = r.slower ? 'slow' : '';
    const status = r.changePct === null ? 'Not compared' : r.slower ? 'Slower' : 'OK';
    for (const value of [r.name, r.baselineMs?.toFixed(3) ?? '-', r.timeMs.toFixed(3),
      r.changePct === null ? '-' : `${r.changePct.toFixed(1)}%`, status])
      tr.insertCell().textContent = value;
  }

  chart = new Chart($('chart'), {
    type: 'bar',
    data: {
      labels: rows.map(r => r.name),
      datasets: [
        { label: 'Baseline (ms)', data: rows.map(r => r.baselineMs), backgroundColor: '#9aa8b6' },
        { label: 'This run (ms)', data: rows.map(r => r.timeMs), backgroundColor: rows.map(r => r.slower ? '#c0392b' : '#14508c') }
      ]
    },
    options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
  });
}

const safely = fn => async e => { try { await fn(e); } catch (err) { show(err.message); } };
const refresh = () => loadRuns($('runs').value);

$('file').addEventListener('change', safely(async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('file').value = '';
  if (file.size > 100 * 1024) throw new Error('File must be under 100 KB');
  const text = await file.text();
  try { JSON.parse(text); } catch { throw new Error('That file is not valid JSON'); }
  const run = await api('/api/runs', { method: 'POST', body: text });
  await loadRuns(run._id);
}));
$('setBaseline').addEventListener('click', safely(async () => {
  if (!$('runs').value) throw new Error('Upload a run first');
  await api(`/api/runs/${$('runs').value}/baseline`, { method: 'PUT' });
  await refresh();
}));
$('runs').addEventListener('change', safely(refresh));
$('threshold').addEventListener('change', safely(refresh));
$('logout').addEventListener('click', safely(async () => {
  await api('/api/auth/logout', { method: 'POST' });
  location.href = 'index.html';
}));
safely(() => loadRuns())();
