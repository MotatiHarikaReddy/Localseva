function saveSession(token, user) {
  localStorage.setItem('localseva_token', token);
  localStorage.setItem('localseva_user', JSON.stringify(user));
}

function getUser() {
  const raw = localStorage.getItem('localseva_user');
  return raw ? JSON.parse(raw) : null;
}

function logout() {
  localStorage.removeItem('localseva_token');
  localStorage.removeItem('localseva_user');
  window.location.href = '/index.html';
}

// Redirects to login if not authenticated, or if role doesn't match the page's required role.
function requireRole(requiredRole) {
  const user = getUser();
  if (!user || !localStorage.getItem('localseva_token')) {
    window.location.href = '/index.html';
    return null;
  }
  if (requiredRole && user.role !== requiredRole) {
    window.location.href = '/index.html';
    return null;
  }
  return user;
}

function showToast(message, type = '') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
