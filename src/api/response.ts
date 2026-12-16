import type { PaginatedResponse } from '../types/models';

export function pageOf<T>(body: PaginatedResponse<T>): PaginatedResponse<T> {
  const raw: unknown = body;
  if (!raw || typeof raw !== 'object' || !('data' in raw)) throw new Error('Liste API absente.');
  if (!Array.isArray(raw.data)) {
    if (raw.data && typeof raw.data === 'object' && 'data' in raw.data && Array.isArray(raw.data.data)) {
      return pageOf(raw.data as PaginatedResponse<T>);
    }
    throw new Error('Format de liste API invalide.');
  }
  const meta = 'meta' in raw ? raw.meta as Partial<PaginatedResponse<T>> : body;
  return {
    data: raw.data, current_page: meta.current_page ?? 1, last_page: meta.last_page ?? 1,
    per_page: meta.per_page ?? raw.data.length, total: meta.total ?? raw.data.length,
    next_page_url: body.next_page_url,
  };
}

export function resource<T>(body: T | { data: T }): T {
  return body && typeof body === 'object' && 'data' in body ? body.data : body as T;
}
