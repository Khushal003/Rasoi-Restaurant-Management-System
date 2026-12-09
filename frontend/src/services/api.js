const BASE = import.meta.env.VITE_API_URL || '/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;
const API_ORIGIN = BASE.replace(/\/api\/?$/, '');

// Uploaded images are stored as "/api/assets/<id>". When the API lives on another origin they need its address.
export const assetUrl = (u) => (!u ? '' : u.startsWith('/api/') ? `${API_ORIGIN}${u}` : u);

const STAFF_KEY = 'rasoi.token';
const MASTER_KEY = 'rasoi.master';

export const getToken = () => localStorage.getItem(STAFF_KEY);
export const setToken = (t) => (t ? localStorage.setItem(STAFF_KEY, t) : localStorage.removeItem(STAFF_KEY));
// Master Admin uses its own token, kept only for the browser tab session.
export const getMasterToken = () => sessionStorage.getItem(MASTER_KEY);
export const setMasterToken = (t) => (t ? sessionStorage.setItem(MASTER_KEY, t) : sessionStorage.removeItem(MASTER_KEY));

// Every API call goes through here so auth and errors are handled in one place.
// scope: 'staff' (default), 'master', or 'none' (public endpoints such as login).
export async function api(path, { method = 'GET', body, scope = 'staff' } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const bearer = scope === 'master' ? getMasterToken() : scope === 'staff' ? getToken() : null;
  if (bearer) headers.Authorization = `Bearer ${bearer}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Network error. Check your connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && bearer) window.dispatchEvent(new Event(scope === 'master' ? 'rasoi:master-logout' : 'rasoi:logout'));
    if (res.status === 403 && data.code === 'PASSWORD_CHANGE_REQUIRED') window.dispatchEvent(new Event('rasoi:password-change'));
    const err = new Error(data.message || 'Something went wrong');
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}
