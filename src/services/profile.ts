import type { TasteProfile, User, DiningRecord } from '../types';
import { apiRequest } from './http';

export const saveTasteProfile = (tasteProfile: TasteProfile | null) => apiRequest<{ tasteProfile: TasteProfile | null }>('/api/me/profile', { method: 'PUT', body: JSON.stringify({ tasteProfile }) });
export const saveFavorite = (kind: 'stall' | 'dish' | 'review' | 'canteen', id: string, favorite: boolean) => apiRequest<User['favorites']>('/api/me/favorites', { method: 'PUT', body: JSON.stringify({ kind, id, favorite }) });
export const getDiningHistory = () => apiRequest<DiningRecord[]>('/api/me/dining-history');
export const saveDiningRecord = (input: Omit<DiningRecord, 'id'>) => apiRequest<DiningRecord>('/api/me/dining-history', { method: 'POST', body: JSON.stringify(input) });
