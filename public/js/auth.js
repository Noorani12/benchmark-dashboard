const form = document.getElementById('authForm');

form.addEventListener('submit', async e => {
  e.preventDefault();
  const action = e.submitter?.value || 'login';
  const message = document.getElementById('message');
  try {
    const res = await fetch(`/api/auth/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: form.username.value, password: form.password.value })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    location.href = 'dashboard.html';
  } catch (err) {
    message.textContent = err.message;
  }
});
