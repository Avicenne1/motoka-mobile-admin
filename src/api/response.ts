import type { PaginatedResponse } from '../types/models';

export class InvalidPageError extends Error {}

export function pageOf<T>(body: PaginatedResponse<T>): PaginatedResponse<T> {
  let raw: unknown = body;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw.replace(/^\uFEFF/, '').trim()); }
    catch { throw new InvalidPageError('Réponse incomplète du serveur. Actualisez la liste.'); }
  }
  if (Array.isArray(raw)) return pageOf<T>({data: raw} as PaginatedResponse<T>);
  if (!raw || typeof raw !== 'object' || !('data' in raw)) throw new InvalidPageError('Liste API absente.');
  if (!Array.isArray(raw.data)) {
    if (raw.data && typeof raw.data === 'object' && 'data' in raw.data && Array.isArray(raw.data.data)) {
      return pageOf(raw.data as PaginatedResponse<T>);
    }
    throw new InvalidPageError('Format de liste API invalide.');
  }
  const source = raw as PaginatedResponse<T>;
  const meta = 'meta' in raw && raw.meta ? raw.meta as Partial<PaginatedResponse<T>> : source;
  return {
    data: raw.data, current_page: meta.current_page ?? 1, last_page: meta.last_page ?? 1,
    per_page: meta.per_page ?? raw.data.length, total: meta.total ?? raw.data.length,
    next_page_url: source.next_page_url,
  };
}

export function resource<T>(body: T | { data: T }): T {
  return body && typeof body === 'object' && 'data' in body ? body.data : body as T;
}
