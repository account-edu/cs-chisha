import { Stall } from '../types';
import { MOCK_STALLS } from '../mock/data';
import { apiRequest } from './http';

export async function getCampusStalls(campusId: string): Promise<Stall[]> {
  try {
    return await apiRequest<Stall[]>(`/api/campuses/${encodeURIComponent(campusId)}/stalls`);
  } catch {
    return MOCK_STALLS.filter((stall) => stall.campusId === campusId);
  }
}
