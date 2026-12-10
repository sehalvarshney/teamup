import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const SESSION_KEY = 'teamup_session_token';

function readSessionToken() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(SESSION_KEY) : null;
  } catch {
    return null;
  }
}

// In-memory + tab-scoped sessionStorage token fallback for cross-site deployments (e.g. Render)
let memoryToken = readSessionToken();

export function setAuthToken(token) {
  memoryToken = token || null;
  try {
    if (typeof window !== 'undefined') {
      if (memoryToken) {
        window.sessionStorage.setItem(SESSION_KEY, memoryToken);
      } else {
        window.sessionStorage.removeItem(SESSION_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken() {
  return memoryToken;
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use((config) => {
  if (memoryToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${memoryToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    return Promise.reject(error);
  }
);
