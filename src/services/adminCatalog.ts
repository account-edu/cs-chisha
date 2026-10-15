import type { InviteCode, Stall } from '../types';
import { apiRequest } from './http';

export interface CreateAdminStallInput {
  placeId: string;
  floorNumber: number;
  stall: Omit<Stall, 'id' | 'universityId' | 'campusId' | 'areaId' | 'areaName' | 'category'>;
}

export function getAdminStalls() {
  return apiRequest<Stall[]>('/api/admin/stalls');
}

export function createAdminStall(payload: CreateAdminStallInput) {
  return apiRequest<Stall>('/api/admin/stalls', { method: 'POST', body: JSON.stringify(payload) });
}

export function addAdminDish(stallId: string, dish: { name: string; price: number; taste: string; tasteTags: string[]; ingredients: string[]; imageUrl: string }) {
  return apiRequest<Stall['dishes'][number]>(`/api/admin/stalls/${encodeURIComponent(stallId)}/dishes`, {
    method: 'POST', body: JSON.stringify(dish),
  });
}

export async function uploadAdminImage(file: File) {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('读取图片失败。'));
    reader.onerror = () => reject(new Error('读取图片失败。'));
    reader.readAsDataURL(file);
  });
  return apiRequest<{ url: string }>('/api/admin/uploads', { method: 'POST', body: JSON.stringify({ dataUrl }) });
}

export function deleteAdminStall(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/admin/stalls/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getAdminInvites() {
  return apiRequest<InviteCode[]>('/api/admin/invites');
}

export function createAdminInvites(prefix: string, count: number) {
  return apiRequest<InviteCode[]>('/api/admin/invites', { method: 'POST', body: JSON.stringify({ prefix, count }) });
}
