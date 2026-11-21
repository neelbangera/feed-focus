// Runs inside Instagram's own page (not the extension's isolated world) so it can see
// the page's requests. content.js marks <html> when loading more is pointless:
//   data-if-feed-ended  the home feed has ended or is hidden: no more feed pages
//   data-if-blocked     a blocked page (Reels, Explore) is showing: load nothing
// Held requests never resolve, so Instagram just waits instead of retrying.
(() => {
  'use strict';

  const root = document.documentElement;
  const API = /\/(graphql\/query|api\/graphql|api\/v1\/)/;
  const FEED_REST = /\/api\/v1\/feed\/timeline/;

  // GraphQL requests name themselves in the form body (fb_api_req_friendly_name).
  function queryName(body) {
    try {
      if (typeof body === 'string') return new URLSearchParams(body).get('fb_api_req_friendly_name') || '';
      if (body instanceof URLSearchParams || body instanceof FormData) return String(body.get('fb_api_req_friendly_name') || '');
    } catch {}
    return '';
  }

  function shouldHold(url, body) {
    if (root.hasAttribute('data-if-blocked')) return true;
    if (!root.hasAttribute('data-if-feed-ended') || location.pathname !== '/') return false;
    if (FEED_REST.test(url)) return true;
    if (!API.test(url)) return false;
    const name = queryName(body);
    return /timeline/i.test(name) || (/feed/i.test(name) && /pagination/i.test(name));
  }

  const nativeFetch = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    if (shouldHold(url, init?.body)) return new Promise(() => {});
    return nativeFetch.apply(this, arguments);
  };

  const urls = new WeakMap();
  const nativeOpen = XMLHttpRequest.prototype.open;
  const nativeSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    urls.set(this, String(url));
    return nativeOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    // Not sent at all, so it never completes, errors or times out.
    if (shouldHold(urls.get(this) || '', body)) return;
    return nativeSend.apply(this, arguments);
  };
})();
