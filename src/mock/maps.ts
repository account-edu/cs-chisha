import type { CampusMapData } from '../services/campus';
import mapData from './maps.json';

/** Shared by the local API server and the frontend fallback. Coordinates are percentages on the supplied campus image. */
export const CAMPUS_MAPS = mapData as Record<string, CampusMapData>;
