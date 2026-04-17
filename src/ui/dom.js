/**
 * Vanilla JS DOM utility — replaces the jQuery $$(selector) cache from Cache.js
 * Queries are scoped to document (no hook needed in the new architecture).
 */

const _cache = new Map();

export function clearDomCache() {
  _cache.clear();
}

/** Query a single element, with optional caching (nulls are never cached) */
export function qs(selector, useCache = true) {
  if (useCache && _cache.has(selector)) return _cache.get(selector);
  const el = document.querySelector(selector);
  if (useCache && el) _cache.set(selector, el);   // only cache hits, not misses
  return el;
}

/** Query all elements (no cache) */
export function qsa(selector) {
  return Array.from(document.querySelectorAll(selector));
}

/** Create an element with optional className and innerHTML */
export function el(tag, className, innerHTML) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (innerHTML !== undefined) element.innerHTML = innerHTML;
  return element;
}
