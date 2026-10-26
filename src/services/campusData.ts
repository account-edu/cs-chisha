import { Stall } from '../types';
import { apiRequest } from './http';

export function getCampusStalls(campusId: string): Promise<Stall[]> {
  return apiRequest<Stall[]>('/api/campuses/' + encodeURIComponent(campusId) + '/stalls');
}
