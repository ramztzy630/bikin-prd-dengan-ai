import Constants from 'expo-constants';

export interface Note {
  id: string;
  body: string;
}

// While developing, the API runs on the same computer as Expo.
const devHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
const BASE = process.env.EXPO_PUBLIC_API_URL || `http://${devHost}:3001`;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

async function call<T>(method: string, path: string, token?: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server.', 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? 'Terjadi kesalahan. Coba lagi.', response.status);
  return data as T;
}

export const api = {
  enter: (signUp: boolean, email: string, password: string) =>
    call<{ token: string }>('POST', signUp ? '/register' : '/login', undefined, { email, password }),
  leave: (token: string) => call<void>('POST', '/logout', token),
  list: (token: string) => call<{ notes: Note[] }>('GET', '/notes', token),
  add: (token: string, body: string) => call<{ note: Note }>('POST', '/notes', token, { body }),
  remove: (token: string, id: string) => call<void>('DELETE', `/notes/${id}`, token),
};
