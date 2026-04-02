import { clearAuth, getAccessToken, getRefreshToken, setTokens } from './auth';

export const API_BASE_URL = 'http://localhost:3000';

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function parseResponse(res) {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return await res.json();
  }
  const text = await res.text();
  return safeJsonParse(text) ?? text;
}

async function requestPublic(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await parseResponse(res);
  if (!res.ok) {
    throw new ApiError(data?.message || 'Request failed', res.status, data);
  }
  return data;
}

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new ApiError('No refresh token', 401, null);

  const data = await requestPublic('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
  });

  setTokens({
    accessToken: data?.accessToken,
    user: data?.user,
    refreshToken,
  });

  return data?.accessToken;
}

export async function authRefresh() {
  const accessToken = await refreshAccessToken();
  return { accessToken };
}

export async function requestWithAuth(path, { method = 'GET', body } = {}) {
  const accessToken = getAccessToken();

  const makeRequest = (token) =>
    fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  const res1 = await makeRequest(accessToken);
  const data1 = await parseResponse(res1);

  if (res1.ok) return data1;

  // If token is expired/invalid, try refresh once.
  if ((res1.status === 401 || res1.status === 403) && accessToken) {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const newAccessToken = await refreshAccessToken();
        const res2 = await makeRequest(newAccessToken);
        const data2 = await parseResponse(res2);
        if (!res2.ok) {
          throw new ApiError(data2?.message || 'Request failed', res2.status, data2);
        }
        return data2;
      } catch (e) {
        clearAuth();
        throw e instanceof ApiError ? e : new ApiError('Unauthorized', 401, null);
      }
    }
  }

  // If still failing, clear tokens for auth errors.
  if (res1.status === 401 || res1.status === 403) {
    clearAuth();
  }

  throw new ApiError(data1?.message || 'Request failed', res1.status, data1);
}

export async function authLogin({ email, password }) {
  const data = await requestPublic('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  setTokens({
    accessToken: data?.accessToken,
    refreshToken: data?.refreshToken,
    user: data?.user,
  });
  return data;
}

export async function authRegister({ name, email, password }) {
  const data = await requestPublic('/auth/register', {
    method: 'POST',
    body: { name, email, password },
  });
  return data;
}

export async function authLogout() {
  const refreshToken = getRefreshToken();
  try {
    await requestPublic('/auth/logout', { method: 'POST', body: { refreshToken } });
  } finally {
    clearAuth();
  }
}

