import { CAMPUS_MAPS } from '../mock/maps';
import { apiRequest } from './http';

export interface CampusMapData {
  campusId: string;
  imageUrl: string;
  sourceUrl: string;
  updatedAt?: string;
  places: Array<{
    id: string;
    areaId: string;
    name: string;
    kind: 'canteen' | 'shop';
    x: number;
    y: number;
    floors: Array<{
      number: number;
      label: string;
      windows: Array<{ stallId: string }>;
    }>;
  }>;
}

export async function getCampusMap(campusId: string): Promise<CampusMapData> {
  try {
    return await apiRequest<CampusMapData>(`/api/campuses/${encodeURIComponent(campusId)}/map`);
  } catch {
    const localMap = CAMPUS_MAPS[campusId];
    if (!localMap) throw new Error('暂时没有这所校区的地图');
    return localMap;
  }
}
