export async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      credentials: 'include',
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error('KaamBoli API is unreachable. Start the server and check MongoDB configuration in server/.env.');
  }
  if (response.status === 401 && !path.includes('/api/auth/login') && !path.includes('/api/auth/register') && !path.includes('/api/auth/me')) {
    window.dispatchEvent(new Event('kaamboli-session-expired'));
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (response.status >= 500) {
      throw new Error('KaamBoli API is not responding. Start the server and check that MongoDB is configured in server/.env.');
    }
    throw new Error(`The API returned an unexpected response (${response.status}).`);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

export const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
