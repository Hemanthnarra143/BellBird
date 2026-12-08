import { auth } from './firebase';
import { useAuthStore } from '../store/useStore';

export async function getActiveAuthToken(): Promise<string | null> {
  // Prefer fresh Firebase ID token when signed in with Google
  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      if (idToken) return idToken;
    } catch {
      // fallback to in-memory token
    }
  }
  return useAuthStore.getState().token;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await getActiveAuthToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
