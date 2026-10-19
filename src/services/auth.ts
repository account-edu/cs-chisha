import type { TasteProfile, User } from '../types';
import { apiRequest } from './http';

export interface AuthResult {
  authenticated: boolean;
  user: User | null;
}

export function getUserSession() {
  return apiRequest<AuthResult>('/api/auth/session');
}

export function loginUser(studentId: string, password: string) {
  return apiRequest<AuthResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ studentId, password }),
  });
}

export function registerUser(input: {
  inviteCode: string;
  name: string;
  studentId: string;
  department: string;
  password: string;
  tasteProfile: TasteProfile;
}) {
  return apiRequest<AuthResult>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function logoutUser() {
  return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}
