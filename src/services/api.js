const STORAGE_API_URL_KEY = 'velora_api_url';
const STORAGE_AUTH_TOKEN_KEY = 'velora_auth_token';
const STORAGE_AUTH_USER_KEY = 'velora_auth_user';
const inflightGets = new Map();

let onUnauthorizedCallback = null;

export function setOnUnauthorized(cb) {
  onUnauthorizedCallback = cb;
}

export function getApiUrl() {
  const override = localStorage.getItem(STORAGE_API_URL_KEY);
  const envUrl = import.meta.env.VITE_APPS_SCRIPT_URL;
  const url = (override || envUrl || '').trim();
  if (!url || url.includes('YOUR_DEPLOYMENT_ID')) {
    return '';
  }
  return url;
}

export function setApiUrlOverride(url) {
  const cleaned = (url || '').trim();
  if (cleaned) {
    localStorage.setItem(STORAGE_API_URL_KEY, cleaned);
  } else {
    localStorage.removeItem(STORAGE_API_URL_KEY);
  }
}

export function isApiConfigured() {
  return Boolean(getApiUrl());
}

export function getStoredToken() {
  return localStorage.getItem(STORAGE_AUTH_TOKEN_KEY) || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(token, user) {
  if (token) localStorage.setItem(STORAGE_AUTH_TOKEN_KEY, token);
  if (user) localStorage.setItem(STORAGE_AUTH_USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(STORAGE_AUTH_TOKEN_KEY);
  localStorage.removeItem(STORAGE_AUTH_USER_KEY);
}

async function requestGet(action, params = {}) {
  const baseUrl = getApiUrl();
  if (!baseUrl) {
    throw new Error('Google Apps Script Web App URL is not configured. Add it in Settings or .env.');
  }

  const url = new URL(baseUrl);
  url.searchParams.set('action', action);
  const token = getStoredToken();
  if (token) {
    url.searchParams.set('token', token);
  }
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const cacheKey = url.toString();
  if (inflightGets.has(cacheKey)) {
    return inflightGets.get(cacheKey);
  }

  const promise = (async () => {
    try {
      const response = await fetch(cacheKey, {
        method: 'GET',
        redirect: 'follow',
      });
      if (!response.ok) {
        throw new Error(`Network error (${response.status}): ${response.statusText}`);
      }
      const json = await response.json();
      if (!json.success) {
        if (json.error === 'UNAUTHORIZED' && onUnauthorizedCallback) {
          onUnauthorizedCallback();
        }
        throw new Error(json.error === 'UNAUTHORIZED' ? json.message : json.error || json.message || 'API request failed');
      }
      return json.data;
    } finally {
      inflightGets.delete(cacheKey);
    }
  })();

  inflightGets.set(cacheKey, promise);
  return promise;
}

async function requestPost(action, payload = {}) {
  const baseUrl = getApiUrl();
  if (!baseUrl) {
    throw new Error('Google Apps Script Web App URL is not configured. Add it in Settings or .env.');
  }

  const token = getStoredToken();
  const bodyPayload = { action, ...payload };
  if (token && !bodyPayload.token) {
    bodyPayload.token = token;
  }

  // Google Apps Script does not handle CORS preflight OPTIONS requests.
  // Sending text/plain avoids preflight while Apps Script parses e.postData.contents as JSON.
  const response = await fetch(baseUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!response.ok) {
    throw new Error(`Network error (${response.status}): ${response.statusText}`);
  }

  const json = await response.json();
  if (!json.success) {
    if (json.error === 'UNAUTHORIZED' && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    throw new Error(json.error === 'UNAUTHORIZED' ? json.message : json.error || json.message || 'API request failed');
  }
  return json.data;
}

export const api = {
  ping: () => requestGet('ping'),
  register: (payload) => requestPost('register', payload),
  login: (payload) => requestPost('login', payload),
  logout: () => requestPost('logout', {}),
  getMe: () => requestGet('getMe'),

  getDashboardSummary: (months = 6) => requestGet('getDashboardSummary', { months }),
  getTransactions: (params = {}) => requestGet('getTransactions', params),
  getTransactionById: (transactionId) => requestGet('getTransactionById', { transactionId }),
  getCategories: (type) => requestGet('getCategories', type ? { type } : {}),
  getBudgets: (month, year) => requestGet('getBudgets', { month, year }),
  getAnalytics: (params = {}) => requestGet('getAnalytics', params),
  getSettings: () => requestGet('getSettings'),

  addTransaction: (payload) => requestPost('addTransaction', payload),
  updateTransaction: (payload) => requestPost('updateTransaction', payload),
  deleteTransaction: (transactionId) => requestPost('deleteTransaction', { transactionId }),
  addCategory: (payload) => requestPost('addCategory', payload),
  updateCategory: (payload) => requestPost('updateCategory', payload),
  deleteCategory: (categoryId) => requestPost('deleteCategory', { categoryId }),
  saveBudget: (payload) => requestPost('saveBudget', payload),
  updateSettings: (settings) => requestPost('updateSettings', { settings }),
};
