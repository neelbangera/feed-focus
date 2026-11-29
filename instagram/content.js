(() => {
  'use strict';

  const root = document.documentElement;
  const HIDDEN = 'data-if-hidden';
  const MARKS = [HIDDEN, 'data-if-feed-hidden', 'data-if-ended'];
  const ROOT_ATTRS = {
    hideFeed: 'data-if-hide-feed',
    endFeed: 'data-if-end-feed',
    hideStories: 'data-if-hide-stories',
    hideSuggested: 'data-if-hide-suggested',
    hideReels: 'data-if-hide-reels',
    hideExplore: 'data-if-hide-explore',
  };

  // Instagram class names are obfuscated and change constantly, so we match on
  // links, ARIA labels and visible (English) text instead.
  const SUGGESTED_LABEL =
    'text()[normalize-space()="Suggested for you" or normalize-space()="Sponsored" or normalize-space()="Suggested posts"]';
  // Posts from accounts you don't follow show a "Follow" button next to the name.
  const FOLLOW_BUTTON = '(self::button or @role="button") and normalize-space()="Follow"';
  const SUGGESTED_IN_ARTICLE = `.//*[${SUGGESTED_LABEL} or (${FOLLOW_BUTTON})]`;
  // The Reels button in the side or bottom bar, found by its label, since its link
  // changes. Reel posts in the feed are inside an <article> and stay clickable.
  const REELS_NAV = '//a[not(ancestor::article)][.//text()[normalize-space()="Reels"] or .//*[@aria-label="Reels"]]';
  const SIDEBAR_SUGGESTIONS = `.//*[text()[normalize-space()="Suggested for you"]][not(ancestor::article)]`;
  const END_OF_FOLLOWING =
    './/*[text()[contains(., "all caught up") or contains(., "completely caught up") or normalize-space()="Suggested Posts" or normalize-space()="Suggested posts"]][not(ancestor::article)]';
  // When Instagram skips the "caught up" banner, this many suggested posts in a row ends the feed.
  const SUGGESTED_STREAK_END = 3;

  let on = {};
  let lastBase = null;
  let timer = null;
  let overlay = null;
  const suggestedCache = new WeakMap();
  // The last thing in the feed worth seeing; scrolling stops at its bottom edge.
  let feedEnd = null;
  let feedMain = null;
  // Found once and reused while still on the page, so each pass doesn't rescan the feed.
  let banner = null;
  let sidebarBox = null;
  let storyTray = null;
  const END_PADDING = 32;

  // ---------- helpers ----------

  function xFirst(expr, context) {
    return document.evaluate(expr, context, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
  }

  function hide(el, why) {
    if (el && !el.hasAttribute(HIDDEN)) el.setAttribute(HIDDEN, why);
  }

  function resetMarks() {
    root.removeAttribute('data-if-feed-ended');
    feedEnd = null;
    banner = null;
    sidebarBox = null;
    storyTray = null;
    for (const attr of MARKS) {
      document.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr));
    }
  }

  function lowestCommonAncestor(nodes) {
    let node = nodes[0];
    while (node && !nodes.every((n) => node.contains(n))) node = node.parentElement;
    return node;
  }

  // Climb from `node` to the largest ancestor that still doesn't contain a post,
  // i.e. the whole "section" the node belongs to (story tray, sidebar, feed item).
  function sectionOf(node, main) {
    let n = node;
    while (n.parentElement && n.parentElement !== main && !n.parentElement.querySelector('article')) {
      n = n.parentElement;
    }
    return n;
  }

  // The element whose children are the individual feed posts.
  function feedRoot(main, articles) {
    if (articles.length === 0) return null;
    if (articles.length > 1) return lowestCommonAncestor(articles);
    let n = articles[0];
    while (n.parentElement && n.parentElement !== main && n.parentElement.childElementCount === 1) {
      n = n.parentElement;
    }
    return n.parentElement;
  }

  // Hide everything after `node` in document order, up to `stop`. This also
  // hides the invisible "load more" sentinel, which is what stops infinite scroll.
  function hideFollowing(node, stop, why) {
    for (let n = node; n && n !== stop; n = n.parentElement) {
      for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
        if (s.hasAttribute(HIDDEN) || s.id === 'if-overlay') continue;
        // Leave the right-hand sidebar alone unless suggestions are blocked too.
        if (!on.hideSuggested && s.querySelector('a[href^="/explore/people"]')) continue;
        hide(s, why);
      }
    }
  }

  function isSuggested(article) {
    if (suggestedCache.has(article)) return suggestedCache.get(article);
    const result = Boolean(xFirst(SUGGESTED_IN_ARTICLE, article));
    // Only cache once the post header has rendered.
    if (result || article.querySelector('header, a[href^="/"]')) suggestedCache.set(article, result);
    return result;
  }

  function firstOfSuggestedStreak(articles) {
    let streak = 0;
    let first = null;
    for (const article of articles) {
      if (isSuggested(article)) {
        if (streak === 0) first = article;
        if (++streak >= SUGGESTED_STREAK_END) return first;
      } else {
        streak = 0;
      }
    }
    return null;
  }

  // ---------- page blocking ----------

  function blockedSection() {
    const path = location.pathname;
    // Only the Reels feed itself. A specific reel (/reel/<id>/ from a friend, or
    // /reels/<id>/ from a post in your feed) stays viewable, with scrolling locked.
    if (on.hideReels && /^\/reels\/?$/.test(path)) return 'Reels';
    // The search page lives under /explore/ too, and stays open.
    if (on.hideExplore && /^\/explore(\/|$)/.test(path) && !/^\/explore\/search(\/|$)/.test(path)) return 'Explore';
    return null;
  }

  function silenceVideos() {
    document.querySelectorAll('video').forEach((video) => {
      video.muted = true;
      if (!video.paused) video.pause();
    });
  }

  function renderOverlay(section) {
    root.toggleAttribute('data-if-blocked', Boolean(section));
    if (!section) {
      overlay?.remove();
      overlay = null;
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'if-overlay';
      const card = document.createElement('div');
      card.className = 'if-card';
      const title = document.createElement('h1');
      title.className = 'if-title';
      const text = document.createElement('p');
      text.className = 'if-text';
      text.textContent = 'Insta Focus is keeping this out of your way. You can change this from the extension menu.';
      const button = document.createElement('button');
      button.className = 'if-button';
      button.type = 'button';
      button.textContent = 'Back to home';
      button.addEventListener('click', () => location.assign('/'));
      card.append(title, text, button);
      overlay.append(card);
    }
    overlay.querySelector('.if-title').textContent = `${section} is blocked`;
    if (!overlay.isConnected) {
      root.appendChild(overlay);
      // Stop downloading the page behind the block screen; network.js holds anything later.
      window.stop();
    }
    silenceVideos();
  }

  // ---------- home page ----------

  function applyStories(main) {
    if (storyTray?.isConnected) return;
    const items = [...main.querySelectorAll('a[href^="/stories/"], [aria-label*="story" i]')].filter(
      (el) => !el.closest('article'),
    );
    if (items.length === 0) return;
    const tray = lowestCommonAncestor(items);
    // Before posts exist we can't tell where the tray ends, so only hide the tray itself
    // and look again on the next pass.
    if (main.querySelector('article')) {
      storyTray = sectionOf(tray, main);
      hide(storyTray, 'stories');
    } else {
      hide(tray, 'stories');
    }
  }

  function applySidebarSuggestions(main) {
    if (sidebarBox?.isConnected || !main.querySelector('article')) return;
    const label = xFirst(SIDEBAR_SUGGESTIONS, main);
    if (label) {
      sidebarBox = sectionOf(label, main);
      hide(sidebarBox, 'suggested');
    }
  }

  function applyFeed(main) {
    const articles = [...main.querySelectorAll('article')];
    const feed = feedRoot(main, articles);

    if (on.hideFeed) {
      // Tells network.js to stop fetching feed pages nobody will see.
      root.setAttribute('data-if-feed-ended', '');
      if (feed) {
        feed.setAttribute('data-if-feed-hidden', '');
        hideFollowing(feed, main, 'feed');
      }
      return;
    }

    if (on.hideSuggested) {
      for (const article of articles) {
        if (isSuggested(article)) hide(sectionOf(article, main), 'suggested');
      }
    }

    if (on.endFeed) {
      if (!banner?.isConnected || !main.contains(banner)) banner = xFirst(END_OF_FOLLOWING, main);
      if (banner) {
        // Keep Instagram's own "You're all caught up" box, drop everything after it.
        feedEnd = sectionOf(banner, main);
        hideFollowing(feedEnd, main, 'end');
        root.setAttribute('data-if-feed-ended', '');
        return;
      }
      const streakStart = firstOfSuggestedStreak(articles);
      if (streakStart) {
        const item = sectionOf(streakStart, main);
        hide(item, 'end');
        hideFollowing(item, main, 'end');
        root.setAttribute('data-if-feed-ended', '');
        if (feed) {
          feed.setAttribute('data-if-ended', '');
          feedEnd = feed;
        }
      }
    }
  }

  // ---------- main loop ----------

  function run() {
    timer = null;
    const path = location.pathname;

    // Post modals (/p/...) open on top of the current page, so they keep its marks.
    const base = /^\/p\//.test(path) ? lastBase : path;
    if (base !== lastBase) {
      lastBase = base;
      resetMarks();
    }

    const isHome = syncHome();

    if (on.noAutoplay) holdVideos();
    if (on.hideReels) hideReelsNav();

    const section = blockedSection();
    renderOverlay(section);
    if (section || !isHome) return;

    const main = document.querySelector('main, [role="main"]');
    if (!main) return;
    feedMain = main;
    if (on.hideStories) applyStories(main);
    if (on.hideSuggested) applySidebarSuggestions(main);
    applyFeed(main);
  }

  function hideReelsNav() {
    const result = document.evaluate(REELS_NAV, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    for (let i = 0; i < result.snapshotLength; i++) hide(result.snapshotItem(i), 'reels');
  }

  // Set without waiting for run() so home-only CSS applies from the first paint.
  function syncHome() {
    const isHome = location.pathname === '/';
    root.toggleAttribute('data-if-home', isHome);
    // A single reel (/reel/<id>/ or /reels/<id>/): it plays, but scrolling on to more
    // reels is locked.
    root.toggleAttribute('data-if-reel', Boolean(on.hideReels) && /^\/reels?\/[^/]+/.test(location.pathname));
    return isHome;
  }

  function schedule() {
    if (timer === null) timer = setTimeout(run, 100);
  }

  function applySettings(settings) {
    on = ifEffective(settings);
    for (const [flag, attr] of Object.entries(ROOT_ATTRS)) root.toggleAttribute(attr, on[flag]);
    // Re-hide in the same task as the reset, so the page never paints in between.
    resetMarks();
    clearTimeout(timer);
    run();
  }

  syncHome();
  ifLoad().then(applySettings);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.instagram) ifLoad().then(applySettings);
  });

  // Posts are checked the moment they're added or fill in (before the page paints), so
  // suggested ones never flash in while scrolling. Everything else waits for the batched pass.
  function touchesPost(record) {
    if (record.target.closest?.('article')) return true;
    for (const node of record.addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE && (node.matches('article') || node.querySelector('article'))) return true;
    }
    return false;
  }

  new MutationObserver((records) => {
    checkRoute();
    if (root.hasAttribute('data-if-home') && lastBase === '/' && records.some(touchesPost)) {
      const main = feedMain?.isConnected ? feedMain : document.querySelector('main, [role="main"]');
      if (main) {
        feedMain = main;
        applyFeed(main);
      }
    }
    schedule();
  }).observe(root, { childList: true, subtree: true });

  // Instagram is a single-page app; catch route changes that don't touch the DOM much.
  let lastHref = location.href;
  let lastHistory = history.length;
  function checkRoute() {
    if (location.href === lastHref) return;
    if (undoReelJump()) return;
    const fromPath = new URL(lastHref).pathname;
    lastHref = location.href;
    lastHistory = history.length;
    syncHome();
    rememberFeedPosition(fromPath, location.pathname);
    schedule();
  }
  setInterval(checkRoute, 400);

  // ---------- keep your place in the feed ----------
  // A video in the feed opens as a reel page. While it's open the feed is swapped out
  // (and the page is locked from scrolling), so coming back used to land at the top.
  // Remember where the feed was and scroll back there on return.

  let homeY = 0;
  let clickY = null;
  let clickTime = 0;
  let savedHomeY = null;
  let restoring = null;

  window.addEventListener(
    'scroll',
    () => {
      if (location.pathname === '/' && !restoring) homeY = window.scrollY;
    },
    true,
  );

  // The position at the click that opens the reel, taken before anything can reset it.
  window.addEventListener(
    'pointerdown',
    () => {
      if (location.pathname !== '/') return;
      clickY = window.scrollY;
      clickTime = Date.now();
    },
    true,
  );

  function rememberFeedPosition(from, to) {
    if (from === '/' && to !== '/') {
      savedHomeY = Date.now() - clickTime < 3000 && clickY !== null ? clickY : homeY;
      return;
    }
    // Only coming back from a reel restores, and not when the Home button was clicked
    // on purpose.
    if (to === '/' && reelId(from) && savedHomeY > 0 && clickedPath !== '/') restoreFeedPosition(savedHomeY);
  }

  // The feed fills in over a moment, so keep trying until the page is tall enough,
  // and give up as soon as the user scrolls themselves.
  function restoreFeedPosition(y) {
    stopRestoring();
    const started = Date.now();
    const tick = () => {
      if (location.pathname !== '/' || Date.now() - started > 4000) return stopRestoring();
      if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) <= 2 && Date.now() - started > 600) {
        homeY = y;
        return stopRestoring();
      }
      restoring.frame = requestAnimationFrame(tick);
    };
    restoring = { frame: requestAnimationFrame(tick) };
    for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) {
      window.addEventListener(type, stopRestoring, { capture: true, once: true });
    }
  }

  function stopRestoring() {
    if (!restoring) return;
    cancelAnimationFrame(restoring.frame);
    restoring = null;
    homeY = window.scrollY;
  }

  // ---------- stop scrolling at the end of the feed ----------
  // Instagram's feed is virtualized and loads more based on scroll position, so
  // hiding the posts after the end isn't enough: the scroll itself has to stop.

  // How many pixels the user has scrolled past the end of the feed (<= 0 means not past it,
  // -Infinity means there's no end on this page).
  // An end that isn't on screen (display: none, or part of a page kept in the background)
  // measures as 0 and would block scrolling everywhere, so it never counts.
  function overscroll() {
    if (!on.endFeed || on.hideFeed || !feedEnd?.isConnected || location.pathname !== '/') return -Infinity;
    if (feedEnd.getClientRects().length === 0) return -Infinity;
    return window.innerHeight - END_PADDING - feedEnd.getBoundingClientRect().bottom;
  }

  // Where each scroller was at its last scroll event. A correction only ever undoes the
  // latest downward movement, so a wrong measurement can't trap the page.
  const lastTop = new WeakMap();

  window.addEventListener(
    'scroll',
    (event) => {
      const scroller = event.target === document ? document.scrollingElement : event.target;
      if (!(scroller instanceof Element)) return;
      const top = scroller.scrollTop;
      const moved = top - (lastTop.get(scroller) ?? top);
      lastTop.set(scroller, top);
      if (moved <= 0 || !scroller.contains(feedEnd)) return;
      const over = overscroll();
      // If the end was already off the top of the screen before this scroll, the page
      // changed under us (not the user scrolling past it), so leave it alone.
      if (over <= 0 || over - moved > window.innerHeight - END_PADDING) return;
      scroller.scrollTop = top - Math.min(over, moved);
      lastTop.set(scroller, scroller.scrollTop);
    },
    true,
  );

  // Whether a scrollable box inside the page (a popup, a comment list) would take this
  // scroll instead of the feed.
  function inInnerScroller(target) {
    for (let n = target; n instanceof Element && !n.contains(feedEnd); n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
    }
    return false;
  }

  // Block wheel and key scrolling past the end up front so the page doesn't bounce back.
  // Only while the end is actually on screen.
  function atEnd(target) {
    if (!(target instanceof Node) || !feedMain?.contains(target)) return false;
    const over = overscroll();
    return over > -1 && over < window.innerHeight - END_PADDING && !inInnerScroller(target);
  }

  window.addEventListener(
    'wheel',
    (event) => {
      if (event.deltaY > 0 && atEnd(event.target)) event.preventDefault();
    },
    { capture: true, passive: false },
  );

  window.addEventListener(
    'keydown',
    (event) => {
      const keys = ['ArrowDown', 'PageDown', 'End', ' ', 'Spacebar'];
      if (!keys.includes(event.key) || event.target.isContentEditable) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      const target = event.target === document.body ? feedMain : event.target;
      if (atEnd(target)) event.preventDefault();
    },
    true,
  );

  // ---------- search ----------
  // In narrower windows Instagram's Search button is a link to Explore. Send it to the
  // plain search page instead, so search still works while Explore is blocked.
  window.addEventListener(
    'click',
    (event) => {
      if (!on.hideExplore || !(event.target instanceof Element)) return;
      const link = event.target.closest('a[href="/explore/"]');
      if (!link?.querySelector('svg[aria-label="Search" i]')) return;
      event.preventDefault();
      event.stopPropagation();
      location.assign('/explore/search/');
    },
    true,
  );

  // ---------- no scrolling on a single reel ----------
  // Instagram lets you scroll from a reel a friend sent straight into endless reels.
  // On a reel page, scrolling only works inside boxes without a video (the comments).

  function inCommentsScroller(target) {
    for (let n = target instanceof Element ? target : null; n && n !== document.body; n = n.parentElement) {
      if (n.querySelector('video')) return false;
      if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true;
    }
    return false;
  }

  // Links the user clicked recently, so a move to another reel they chose isn't undone.
  let clickedPath = null;
  window.addEventListener(
    'click',
    (event) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      clickedPath = link ? new URL(link.href, location.href).pathname : null;
    },
    true,
  );

  function reelId(path) {
    return path.match(/^\/reels?\/([^/]+)/)?.[1] ?? null;
  }

  // Instagram's up/down buttons (and auto-advance) move to another reel without a link.
  // If that happens, go straight back to the reel that was open.
  function undoReelJump() {
    if (!on.hideReels) return false;
    const from = reelId(new URL(lastHref).pathname);
    const to = reelId(location.pathname);
    if (!from || !to || from === to || clickedPath === location.pathname) return false;
    // A new history entry can be undone in place; a replaced one needs reloading.
    if (history.length > lastHistory) history.back();
    else location.replace(lastHref);
    return true;
  }

  function lockReelScroll(event) {
    if (!root.hasAttribute('data-if-reel') || inCommentsScroller(event.target)) return;
    if (event.type === 'keydown') {
      const keys = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'End', 'Home', ' ', 'Spacebar'];
      if (!keys.includes(event.key) || event.target.isContentEditable) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    }
    // Instagram moves to the next reel from its own handlers too, so keep them from seeing it.
    event.preventDefault();
    event.stopPropagation();
  }

  for (const type of ['wheel', 'touchmove', 'keydown']) {
    window.addEventListener(type, lockReelScroll, { capture: true, passive: false });
  }

  // ---------- videos ----------
  // Reels autoplay with sound, so anything that starts on a blocked page is stopped.
  // With "Don't autoplay videos", feed videos only play after you click them, so they
  // don't download while you scroll past. Pages you open to watch something (a reel, a
  // post, stories) play as normal.

  const ALLOWED = 'data-if-allowed';

  function watchPage() {
    return /^\/(reels?|p|stories|tv)\//.test(location.pathname);
  }

  // A click lets that video play from then on, however long it takes to load.
  window.addEventListener('pointerdown', (event) => {
    const post = event.target instanceof Element ? event.target.closest('article, [role="dialog"]') : null;
    for (const video of document.querySelectorAll('video')) {
      if (nearVideo(video, event.target) || post?.contains(video)) video.setAttribute(ALLOWED, '');
    }
  }, true);

  // Whether `target` is part of the same post or player as `video`: climb from the video
  // until something contains the target, but stop once we reach another video's area.
  function nearVideo(video, target) {
    if (!(target instanceof Node)) return false;
    let n = video;
    for (let depth = 0; n && depth < 8; depth++, n = n.parentElement) {
      if (n.contains(target)) return true;
      if (n.parentElement?.querySelectorAll('video').length > 1) return false;
    }
    return false;
  }

  document.addEventListener(
    'play',
    (event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement)) return;
      if (blockedSection()) {
        video.muted = true;
        video.pause();
      } else if (on.noAutoplay && !watchPage() && !video.hasAttribute(ALLOWED)) {
        video.pause();
        video.setAttribute('data-if-held', '');
      } else {
        video.removeAttribute('data-if-held');
      }
    },
    true,
  );

  // Instagram still thinks a held video is playing, so its own click handler may pause
  // it instead. If the video is still paused just after the click, start it.
  window.addEventListener(
    'click',
    (event) => {
      if (!on.noAutoplay) return;
      const held = [...document.querySelectorAll(`video[data-if-held][${ALLOWED}]`)].find((v) => nearVideo(v, event.target) || v.closest('article, [role="dialog"]')?.contains(event.target));
      if (!held) return;
      setTimeout(() => {
        if (held.paused) held.play().catch(() => {});
      }, 60);
    },
    true,
  );

  // Don't let new videos buffer before they're played.
  function holdVideos() {
    if (watchPage()) return;
    document.querySelectorAll('video:not([data-if-preload])').forEach((video) => {
      video.setAttribute('data-if-preload', '');
      video.preload = 'none';
      video.autoplay = false;
    });
  }
})();
