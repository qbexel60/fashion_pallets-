// Small helpers for the admin panel's calls to its own API routes.
// Every admin route answers errors with JSON { error }: 400 for bad input (the message is written for the owner),
// 401 when not logged in, 404 when the product doesn't exist, 500 otherwise.

export const LOGGED_OUT = 'You are logged out. Please log in again.';
export const NO_CONNECTION = 'Could not reach the server. Please check the connection and try again.';

export type ApiReply = { success?: unknown; data?: unknown; url?: unknown; error?: unknown };

/** The JSON reply of an admin API route, or null when the body isn't JSON (e.g. a Vercel error page). */
export async function readJson(response: Response): Promise<ApiReply | null> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === 'object' ? (data as ApiReply) : null;
  } catch {
    return null;
  }
}

/** The route's own error message, which is written for the owner, or `fallback`. */
export function errorMessage(reply: ApiReply | null, fallback: string) {
  return typeof reply?.error === 'string' && reply.error ? reply.error : fallback;
}
