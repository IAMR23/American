export const GALLERY_STORAGE_KEY = 'bookstore-gallery-others-v1';
export const GALLERY_UPDATED_EVENT = 'bookstore:gallery-updated';

export function readGalleryItems() {
  try {
    const items = JSON.parse(window.localStorage.getItem(GALLERY_STORAGE_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export function writeGalleryItems(items) {
  window.localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(GALLERY_UPDATED_EVENT, { detail: items }));
}

export function createGalleryId() {
  return window.crypto?.randomUUID?.() || `gallery-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
