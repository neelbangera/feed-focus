(() => {
  'use strict';

  // Most blocking is plain CSS in content.css, gated on these attributes. This script
  // handles what CSS can't: redirecting Shorts, blocking pages, finding sections by
  // their (English) title, and switching off autoplay.
  const root = document.documentElement;
  const HIDDEN = 'data-yf-hidden';
  const ROOT_ATTRS = {
    hideShorts: 'data-yf-hide-shorts',
    endFeed: 'data-yf-end-feed',
    hideFeed: 'data-yf-hide-feed',
    hideShelves: 'data-yf-hide-shelves',
    hideRelated: 'data-yf-hide-related',
    hideExplore: 'data-yf-hide-explore',
    hideEndScreen: 'data-yf-hide-end-screen',
    hideAds: 'data-yf-hide-ads',
    hideComments: 'data-yf-hide-comments',
    hidePreviews: 'data-yf-hide-previews',
  };

  // /shorts/<id> opens as a normal video page, which has no swipe-to-next.
  const SHORT = /^\/shorts\/([\w-]+)/;
  // A channel's Shorts tab: /@name/shorts, /channel/<id>/shorts, /c/name/shorts ...
  const CHANNEL_SHORTS = /^\/(@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)\/shorts\/?$/i;
  const EXPLORE_PAGES = /^\/(feed\/(trending|explore)|gaming)(\/|$)/i;
  // Left menu sections that are just more things to browse.
  const EXPLORE_SECTIONS = ['explore', 'more from youtube'];

  let on = {};
  let timer = null;
  let overlay = null;
  let autoplayHandledFor = null;

  function hide(el) {
    if (el && !el.hasAttribute(HIDDEN)) el.setAttribute(HIDDEN, '');
  }

  function text(el) {
    return (el?.textContent || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  // ---------- Shorts ----------

  function watchUrl(href) {
    try {
      const url = new URL(href, location.origin);
      const match = url.hostname.endsWith('youtube.com') && url.pathname.match(SHORT);
      return match ? `/watch?v=${match[1]}` : null;
    } catch {
      return null;
    }
  }

  function redirectShort() {
    if (!on.hideShorts) return false;
    const target = watchUrl(location.href);
    if (target) location.replace(target);
    return Boolean(target);
  }

  // Shorts links that are still on the page (in descriptions, comments, messages) open
  // as normal videos instead of in the Shorts player.
  document.addEventListener(
    'click',
    (event) => {
      if (!on.hideShorts || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = event.target instanceof Element && event.target.closest('a[href*="/shorts/"]');
      const target = link && watchUrl(link.href);
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      location.assign(target);
    },
    true,
  );

  // ---------- page blocking ----------

  function blockedSection() {
    const path = location.pathname;
    if (on.hideShorts && CHANNEL_SHORTS.test(path)) return 'Shorts';
    if (on.hideExplore && EXPLORE_PAGES.test(path)) return 'Explore';
    return null;
  }

  function renderOverlay(section) {
    root.toggleAttribute('data-yf-blocked', Boolean(section));
    if (!section) {
      overlay?.remove();
      overlay = null;
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'yf-overlay';
      const card = document.createElement('div');
      card.className = 'yf-card';
      const title = document.createElement('h1');
      title.className = 'yf-title';
      const body = document.createElement('p');
      body.className = 'yf-text';
      body.textContent = 'Feed Focus is keeping this out of your way. You can change this from the extension menu.';
      const button = document.createElement('button');
      button.className = 'yf-button';
      button.type = 'button';
      button.textContent = 'Go back';
      button.addEventListener('click', () => (history.length > 1 ? history.back() : location.assign('/')));
      card.append(title, body, button);
      overlay.append(card);
    }
    overlay.querySelector('.yf-title').textContent = `${section} is blocked`;
    if (!overlay.isConnected) root.appendChild(overlay);
  }

  // ---------- sections found by title ----------

  function hideByTitle() {
    if (on.hideExplore) {
      for (const section of document.querySelectorAll('ytd-guide-section-renderer')) {
        if (EXPLORE_SECTIONS.includes(text(section.querySelector('#guide-section-title')))) hide(section);
      }
    }
    if (on.hideShorts) {
      // The "Shorts" filter above search results.
      for (const chip of document.querySelectorAll('yt-chip-cloud-chip-renderer, chip-shape')) {
        if (text(chip) === 'shorts') hide(chip.closest('yt-chip-cloud-chip-renderer') || chip);
      }
    }
  }

  // ---------- autoplay ----------

  // Switch off "Autoplay next video" once per video. YouTube remembers the choice, so
  // this usually only clicks once; turning it back on for a video is left alone.
  function disableAutoplay() {
    if (!on.noAutoplayNext || location.pathname !== '/watch') return;
    const video = new URLSearchParams(location.search).get('v');
    if (!video || autoplayHandledFor === video) return;
    const toggle = document.querySelector('.ytp-autonav-toggle-button[aria-checked]');
    if (!toggle) return;
    if (toggle.getAttribute('aria-checked') === 'true') (toggle.closest('button') || toggle).click();
    autoplayHandledFor = video;
  }

  // ---------- main loop ----------

  function run() {
    timer = null;
    if (redirectShort()) return;
    renderOverlay(blockedSection());
    if (!document.body) return;
    hideByTitle();
    disableAutoplay();
  }

  function schedule() {
    if (timer === null) timer = setTimeout(run, 100);
  }

  function applySettings(settings) {
    root.removeAttribute('data-yf-pending');
    on = yfEffective(settings);
    for (const [flag, attr] of Object.entries(ROOT_ATTRS)) root.toggleAttribute(attr, on[flag]);
    document.querySelectorAll(`[${HIDDEN}]`).forEach((el) => el.removeAttribute(HIDDEN));
    autoplayHandledFor = null;
    clearTimeout(timer);
    run();
  }

  // Settings load asynchronously; until they do, CSS keeps anything we might hide
  // invisible so it can't flash in. The timeout is a safety net if storage fails.
  root.setAttribute('data-yf-pending', '');
  setTimeout(() => root.removeAttribute('data-yf-pending'), 1000);
  yfLoad().then(applySettings);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.youtube) yfLoad().then(applySettings);
  });

  new MutationObserver(schedule).observe(root, { childList: true, subtree: true });

  // YouTube navigates without full page loads.
  document.addEventListener('yt-navigate-start', schedule);
  document.addEventListener('yt-navigate-finish', schedule);
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      run();
    }
  }, 250);
})();
