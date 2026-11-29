import { isSupervision } from './supervision.js';
const viewerSearch = new Map();
export function readSearchSession(userId) {
  if (isSupervision) return viewerSearch.get(userId) || null;
  try { return JSON.parse(sessionStorage.getItem(`dse-search-return-${userId}`)) || null; } catch { return null; }
}
export function saveSearchSession(userId, value) {
  if (isSupervision) { viewerSearch.set(userId, value); return; }
  try { sessionStorage.setItem(`dse-search-return-${userId}`,JSON.stringify(value)); } catch { /* Search works without storage. */ }
}
