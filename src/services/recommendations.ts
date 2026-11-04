import { DiningRecord, Dish, TasteProfile } from '../types';
import { apiRequest } from './http';

export interface RecommendationRequest {
  query: string;
  allowAI?: boolean;
  campusId?: string;
  tasteProfile?: TasteProfile | null;
  diningHistory: DiningRecord[];
  candidates: Array<Pick<Dish, 'id' | 'name' | 'price' | 'taste' | 'tasteTags' | 'ingredients' | 'imageUrl' | 'stallName'>>;
}

export interface RecommendationResponse {
  message: string;
  dishIds: string[];
  mode: 'rules' | 'deepseek';
  fallbackReason: string | null;
  availability: 'unverified';
}

/** Requests recommendations from our server. Model credentials stay server side. */
export function requestRecommendations(payload: RecommendationRequest) {
  return apiRequest<RecommendationResponse>('/api/recommendations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
