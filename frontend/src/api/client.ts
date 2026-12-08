import { routes } from '@campusfind/contracts';
import { demoMyPostsRoute } from './demoRoutes';

export const demoMode = import.meta.env.DEV && import.meta.env.MODE === 'demo';
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly requestId?: string,
    public readonly code?: string,
    public readonly details?: { path: (string | number)[]; message: string }[],
  ) {
    super(message);
  }
}
export const sessionPageId = crypto.randomUUID();
export function announceSessionChange() {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel('campusfind-session');
  channel.postMessage(sessionPageId);
  channel.close();
}
// All feature modules call this adapter; cookie is HttpOnly, never in localStorage.
export async function api<T>(
  id: string,
  options: {
    body?: unknown;
    params?: Record<string, string>;
    query?: Record<string, string | number>;
    signal?: AbortSignal;
    uploadKey?: string;
  } = {},
): Promise<T> {
  const route =
    demoMode && id === demoMyPostsRoute.id ? demoMyPostsRoute : routes.find((r) => r.id === id);
  if (!route) throw new Error('API гэрээ олдсонгүй: ' + id);
  let path = route.path;
  for (const [key, value] of Object.entries(options.params ?? {}))
    path = path.replace('{' + key + '}', encodeURIComponent(value));
  if (path.includes('{')) throw new Error('API path parameter дутуу');
  const query = new URLSearchParams(
    Object.entries(options.query ?? {}).map(([k, v]) => [k, String(v)]),
  );
  let response: Response;
  try {
    response = await fetch('/api/v1' + path + (query.size ? '?' + query : ''), {
      method: route.method.toUpperCase(),
      credentials: 'include',
      cache: 'no-store',
      signal: options.signal,
      headers: {
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        'X-CampusFind': 'web',
        ...(id === 'uploadPhoto' && options.uploadKey
          ? { 'Idempotency-Key': options.uploadKey }
          : {}),
      },
      ...(options.body === undefined
        ? {}
        : { body: options.body instanceof FormData ? options.body : JSON.stringify(options.body) }),
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, 'API сервертэй холбогдож чадсангүй');
  }
  if (response.status === 401 && id !== 'login' && id !== 'me')
    window.dispatchEvent(new Event('campusfind:session-expired'));
  if (response.ok && route.output === 'binaryImage') {
    const blob = await response.blob();
    if (!['image/jpeg', 'image/png'].includes(blob.type))
      throw new ApiError(response.status, 'Зургийн хариу тохирохгүй байна.');
    return blob as T;
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new ApiError(response.status, 'Серверийн хариуг уншиж чадсангүй. Дахин оролдоно уу.');
  }
  if (!response.ok) {
    if (
      response.status === 403 &&
      result?.error?.code === 'ACCOUNT_UNAVAILABLE' &&
      id !== 'me' &&
      id !== 'login'
    )
      window.dispatchEvent(new Event('campusfind:session-expired'));
    throw new ApiError(
      response.status,
      typeof result?.error?.message === 'string' ? result.error.message : 'Хүсэлт амжилтгүй',
      typeof result?.error?.requestId === 'string' ? result.error.requestId : undefined,
      typeof result?.error?.code === 'string' ? result.error.code : undefined,
      Array.isArray(result?.error?.details)
        ? result.error.details.filter(
            (d: { path?: unknown; message?: unknown }) =>
              d && Array.isArray(d.path) && typeof d?.message === 'string',
          )
        : undefined,
    );
  }
  if (route.output === 'binaryImage')
    throw new ApiError(response.status, 'Зургийн хариу буруу байна.');
  const parsed = route.output.safeParse(result?.data);
  if (!parsed.success)
    throw new ApiError(response.status, 'Серверийн хариу тохирохгүй байна. Дахин оролдоно уу.');
  return parsed.data as T;
}
