import { apiRequest } from './http';

export interface AdminSession {
  authenticated: boolean;
  username?: string;
}

export function checkAdminSession() {
  return apiRequest<AdminSession>('/api/admin/session');
}

export function loginAdmin(username: string, password: string) {
  return apiRequest<AdminSession>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logoutAdmin() {
  return apiRequest<{ ok: boolean }>('/api/admin/logout', { method: 'POST' });
}
