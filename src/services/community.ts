import type { Review, ReviewReply, ReportItem, DishSubmission } from '../types';
import { apiRequest } from './http';

const send = <T>(path: string, method: string, value?: unknown) => apiRequest<T>(path, { method, body: value === undefined ? undefined : JSON.stringify(value) });
export const getReviews = (campusId: string) => apiRequest<Review[]>('/api/reviews?campusId=' + encodeURIComponent(campusId));
export const getReview = (id: string) => apiRequest<Review>('/api/reviews/' + encodeURIComponent(id));
export const createReview = (input: unknown) => send<Review>('/api/reviews', 'POST', input);
export const createReply = (id: string, content: string) => send<ReviewReply>('/api/reviews/' + encodeURIComponent(id) + '/replies', 'POST', { content });
export const setVote = (id: string, vote: 'up' | 'down' | null) => send<Review>('/api/reviews/' + encodeURIComponent(id) + '/vote', 'PUT', { vote });
export const createReport = (reviewId: string, reason: ReportItem['reason'], description: string) => send<ReportItem>('/api/reports', 'POST', { reviewId, reason, description });
export const getReports = () => apiRequest<ReportItem[]>('/api/admin/reports');
export const decideReport = (id: string, action: 'delete_review' | 'dismiss', notes: string) => send<ReportItem>('/api/admin/reports/' + encodeURIComponent(id) + '/resolve', 'POST', { action, notes });
export const createSubmission = (input: unknown) => send<DishSubmission>('/api/submissions', 'POST', input);
export const getSubmissions = () => apiRequest<DishSubmission[]>('/api/admin/submissions');
export const decideSubmission = (id: string, status: 'approved' | 'rejected') => send<DishSubmission>('/api/admin/submissions/' + encodeURIComponent(id) + '/resolve', 'POST', { status });
