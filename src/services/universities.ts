import type { Campus, University } from '../types';
import { apiRequest } from './http';

export function getUniversities() {
  return apiRequest<University[]>('/api/universities');
}

export function getAdminUniversities() {
  return apiRequest<University[]>('/api/admin/universities');
}

export function createAdminUniversity(input: { name: string; shortName?: string; city?: string }) {
  return apiRequest<University>('/api/admin/universities', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteAdminUniversity(id: string) {
  return apiRequest<{ ok: boolean }>(`/api/admin/universities/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createAdminCampus(universityId: string, input: { name: string }) {
  return apiRequest<{ universityId: string; campus: Campus }>(
    `/api/admin/universities/${encodeURIComponent(universityId)}/campuses`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
}

export function deleteAdminCampus(universityId: string, campusId: string) {
  return apiRequest<{ ok: boolean }>(
    `/api/admin/universities/${encodeURIComponent(universityId)}/campuses/${encodeURIComponent(campusId)}`,
    {
      method: 'DELETE',
    }
  );
}
