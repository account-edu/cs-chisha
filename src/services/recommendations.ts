import { DiningRecord, Dish, TasteProfile } from '../types';
import { apiRequest } from './http';

export interface RecommendationRequest {
  query: string;
  tasteProfile?: TasteProfile;
  diningHistory: DiningRecord[];
  candidates: Array<Pick<Dish, 'id' | 'name' | 'price' | 'taste' | 'tasteTags' | 'ingredients' | 'imageUrl' | 'stallName'>>;
}

export interface RecommendationResponse {
  message: string;
  dishIds: string[];
}

/** Requests recommendations from our server. Model credentials stay server side. */
export function requestRecommendations(payload: RecommendationRequest) {
  return apiRequest<RecommendationResponse>('/api/recommendations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
