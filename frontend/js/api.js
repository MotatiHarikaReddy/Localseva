// Change this to your deployed backend URL when you deploy (e.g. Render URL).
// Left as localhost for local development/testing.
const API_BASE_URL = window.LOCALSEVA_API_URL || 'http://localhost:5000/api';

async function apiRequest(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = localStorage.getItem('localseva_token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = { success: false, message: 'Invalid server response' };
  }

  if (!res.ok || !data.success) {
    throw new Error(data.message || (data.errors && data.errors[0]?.msg) || 'Request failed');
  }
  return data;
}
