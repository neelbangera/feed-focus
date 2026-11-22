(() => {
  'use strict';

  const root = document.documentElement;
  const HIDDEN = 'data-rf-hidden';
  const MARKS = [HIDDEN, 'data-rf-feed-hidden', 'data-rf-ended'];
  const ROOT_ATTRS = {
    hideFeed: 'data-rf-hide-feed',
    endFeed: 'data-rf-end-feed',
    hideRecommended: 'data-rf-hide-recommended',
    hideAds: 'data-rf-hide-ads',
    hidePopular: 'data-rf-hide-popular',
    hideRecentPosts: 'data-rf-hide-recent-posts',
    hideCommunityFeeds: 'data-rf-hide-community-feeds',
    hideLeftSidebar: 'data-rf-hide-left-sidebar',
    hideLeftRecent: 'data-rf-hide-left-recent',
  };

  // Reddit's page is built from custom elements (shreddit-*), which are far
  // more stable than its class names, so we match on those plus visible (English) text.
  const POST = 'shreddit-post';
  const AD = 'shreddit-ad-post, shreddit-post[promoted]';
  const MAIN_CONTENT = 'shreddit-post, shreddit-feed, shreddit-comment-tree';
  const SIDEBAR_COLUMNS = '#right-sidebar-container, #left-sidebar-container, reddit-sidebar-nav';
  const SIDEBARS = `aside, ${SIDEBAR_COLUMNS}`;
  const HOME_PATHS = /^\/((best|hot|new|top|rising)\/?)?$/;
  // A community's own feed (/r/name/, /r/name/new/ ...), not its posts or wiki.
  const COMMUNITY_FEED = /^\/r\/[^/]+\/?((best|hot|new|top|rising|controversial)\/?)?$/i;
  const LEFT_SIDEBAR = '#left-sidebar-container, reddit-sidebar-nav, #left-sidebar';

  // Labels Reddit puts above posts from communities you haven't joined.
  const RECOMMENDED_LABEL = /Because you('ve| visited| joined| showed)|Popular on Reddit|Popular near you|Similar to r\/|Suggested for you|Recommended for you/i;
  const RECOMMENDED_IN_POST =
    './/*[not(ancestor-or-self::*[@slot="title" or @slot="text-body" or @slot="post-media-container"])]' +
    '[text()[starts-with(normalize-space(), "Because you") or normalize-space()="Popular on Reddit" or starts-with(normalize-space(), "Popular near you") or starts-with(normalize-space(), "Similar to r/") or normalize-space()="Suggested for you" or normalize-space()="Recommended for you"]]';
  const RELATED_HEADINGS = ['more posts you may like', 'related posts', 'similar posts', 'popular communities', 'related answers'];
  const LOWER = 'translate(normalize-space(), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")';
  const MAX_CLIMB = 6;
  const RECENT_POSTS_HEADINGS = ['recent posts'];
  const HEADINGS = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
  // Shadow roots never worth searching for widgets (there are a lot of these).
  const SKIP_SHADOW = 'shreddit-post, shreddit-ad-post, shreddit-comment, shreddit-comment-tree';

  let on = {};
  let lastPath = null;
  let timer = null;
  let overlay = null;
  const recommendedCache = new WeakMap();
  const shadowHidden = new Set();
  // The last post allowed in the feed; scrolling stops at its bottom edge.
  let feedEnd = null;
  let feedMain = null;
  const END_PADDING = 32;

  // ---------- helpers ----------

  function xFirst(expr, context) {
    return document.evaluate(expr, context, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
  }

  function xAll(expr, context) {
    const result = document.evaluate(expr, context, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    const nodes = [];
    for (let i = 0; i < result.snapshotLength; i++) nodes.push(result.snapshotItem(i));
    return nodes;
  }

  // Like closest(), but continues from a shadow root out to its host element.
  function composedClosest(el, selector) {
    for (let n = el; n; n = n.parentElement || n.getRootNode().host) {
      if (n.matches(selector)) return n;
    }
    return null;
  }

  function hide(el, why) {
    if (!el || el.hasAttribute(HIDDEN)) return;
    el.setAttribute(HIDDEN, why);
    // Our stylesheet doesn't reach inside shadow roots, so hide those inline.
    if (el.getRootNode() !== document) {
      el.style.setProperty('display', 'none', 'important');
      shadowHidden.add(el);
    }
  }

  function isHidden(el) {
    return Boolean(composedClosest(el, `[${HIDDEN}]`));
  }

  function resetMarks() {
    feedEnd = null;
    for (const el of shadowHidden) {
      el.style.removeProperty('display');
      el.removeAttribute(HIDDEN);
    }
    shadowHidden.clear();
    for (const attr of MARKS) {
      document.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr));
    }
  }

  // The element that represents one post in a feed (Reddit wraps each in an <article>).
  function itemOf(post, feed) {
    const article = post.closest('article');
    return article && feed.contains(article) ? article : post;
  }

  // Hide everything after `node` in document order, up to `stop`. This includes the
  // lazy "load more" partials, which is what stops the next page from loading.
  function hideFollowing(node, stop, why) {
    for (let n = node; n && n !== stop && n !== document.body; n = n.parentElement) {
      for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
        if (s.hasAttribute(HIDDEN) || s.id === 'rf-overlay' || s.matches(SIDEBARS)) continue;
        if (s.querySelector('#right-sidebar-container')) continue;
        hide(s, why);
      }
    }
  }

  function isRecommended(post) {
    if (recommendedCache.has(post)) return recommendedCache.get(post);
    const source = post.getAttribute('recommendation-source');
    const result = Boolean(
      // Reddit tags each post with why it's in your feed; "subscribed_..." means a community you joined.
      (source && !source.startsWith('subscribed')) ||
        // Home feed posts from communities you haven't joined carry a Join button.
        post.querySelector('shreddit-join-button:not([subscribed]), shreddit-join-button[subscribed="false"]') ||
        xFirst(RECOMMENDED_IN_POST, post) ||
        (post.shadowRoot && RECOMMENDED_LABEL.test(post.shadowRoot.textContent)),
    );
    // Only cache once the post has rendered its content.
    if (result || post.childElementCount > 0) recommendedCache.set(post, result);
    return result;
  }

  // ---------- page blocking ----------

  function blockedSection() {
    if (!on.hidePopular) return null;
    const path = location.pathname.toLowerCase();
    if (/^\/r\/popular(\/|$)/.test(path)) return 'r/popular';
    if (/^\/r\/all(\/|$)/.test(path)) return 'r/all';
    if (/^\/explore(\/|$)/.test(path)) return 'Explore';
    return null;
  }

  function renderOverlay(section) {
    root.toggleAttribute('data-rf-blocked', Boolean(section));
    if (!section) {
      overlay?.remove();
      overlay = null;
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'rf-overlay';
      const card = document.createElement('div');
      card.className = 'rf-card';
      const title = document.createElement('h1');
      title.className = 'rf-title';
      const text = document.createElement('p');
      text.className = 'rf-text';
      text.textContent = 'Reddit Focus is keeping this out of your way. You can change this from the extension menu.';
      const button = document.createElement('button');
      button.className = 'rf-button';
      button.type = 'button';
      button.textContent = 'Back to home';
      button.addEventListener('click', () => location.assign('/'));
      card.append(title, text, button);
      overlay.append(card);
    }
    overlay.querySelector('.rf-title').textContent = `${section} is blocked`;
    if (!overlay.isConnected) root.appendChild(overlay);
  }

  // ---------- feeds ----------

  function applyFeed(feed, isHome, main) {
    const isCommunity = !isHome && COMMUNITY_FEED.test(location.pathname);
    if ((isHome && on.hideFeed) || (isCommunity && on.hideCommunityFeeds)) {
      hide(feed, 'feed');
      hideFollowing(feed, main, 'feed');
      feed.parentElement?.setAttribute('data-rf-feed-hidden', isHome ? 'home' : 'community');
      return;
    }

    const posts = [...feed.querySelectorAll(POST)];

    if (isHome && on.hideRecommended) {
      for (const post of posts) {
        if (isRecommended(post)) hide(itemOf(post, feed), 'recommended');
      }
    }

    if (on.endFeed) {
      const shown = posts.filter((post) => !post.matches(AD) && !isHidden(post));
      if (shown.length < on.feedLimit) return;
      const last = itemOf(shown[on.feedLimit - 1], feed);
      hideFollowing(last, main, 'end');
      feed.querySelectorAll('faceplate-partial').forEach((partial) => {
        if (last.compareDocumentPosition(partial) & Node.DOCUMENT_POSITION_FOLLOWING) hide(partial, 'end');
      });
      last.setAttribute('data-rf-ended', String(on.feedLimit));
      feedEnd = last;
    }
  }

  // Widgets like "More posts you may like" or "Recent posts", found by their heading.
  // Reddit draws some of these inside shadow roots, so those are searched too. The
  // left sidebar has its own options, so headings there are skipped.
  function hideWidgets(headings, why) {
    const expr = `descendant-or-self::*[text()[${headings.map((h) => `${LOWER}="${h}"`).join(' or ')}]]`;
    const scopes = [document.body, ...shadowRoots(document.body).flatMap((r) => [...r.children])];
    for (const scope of scopes) {
      for (const heading of xAll(expr, scope)) {
        if (isHidden(heading) || composedClosest(heading, LEFT_SIDEBAR)) continue;
        hide(widgetBox(heading), why);
      }
    }
  }

  function headingCount(node) {
    return node.querySelectorAll(HEADINGS).length;
  }

  // The widget around a heading: its aside/section if that holds only this widget,
  // otherwise the largest ancestor (a few levels at most) with no other heading and no
  // posts. Climbs out of a shadow root when the root holds only this widget.
  function widgetBox(heading) {
    const box = heading.closest('aside, section, faceplate-partial');
    if (box && headingCount(box) <= 1 && !box.querySelector(MAIN_CONTENT) && !box.matches(SIDEBAR_COLUMNS)) {
      return box;
    }
    let n = heading;
    for (let depth = 0; depth < MAX_CLIMB; depth++) {
      let parent = n.parentElement;
      if (!parent) {
        const shadow = n.getRootNode();
        if (!shadow.host || headingCount(shadow) > 1) break;
        parent = shadow.host;
      }
      if (
        parent === document.body ||
        parent.matches('main, aside, ' + SIDEBAR_COLUMNS) ||
        parent.querySelector(MAIN_CONTENT) ||
        headingCount(parent) > 1
      ) {
        break;
      }
      n = parent;
    }
    return n;
  }

  // Open shadow roots (and the ones nested in them), skipping posts and comments.
  function shadowRoots(scope, roots = []) {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.shadowRoot && !n.matches(SKIP_SHADOW)) {
        roots.push(n.shadowRoot);
        shadowRoots(n.shadowRoot, roots);
      }
    }
    return roots;
  }

  // ---------- left sidebar ----------

  // Hide individual sections ("Recent", "Communities" ...) by their heading. Headings
  // that are links are skipped, so the "Communities" link under Resources doesn't count.
  function applyLeftSidebar() {
    const nav = document.querySelector(LEFT_SIDEBAR);
    if (!nav) return;
    for (const [flag, labels] of Object.entries(RF_LEFT_SECTIONS)) {
      if (!on[flag]) continue;
      const expr = `.//*[not(ancestor-or-self::a)][text()[${labels.map((l) => `${LOWER}="${l}"`).join(' or ')}]]`;
      for (const heading of xAll(expr, nav)) {
        // Prefer the outer section wrapper so no empty spacing is left behind.
        const box =
          heading.closest('faceplate-expandable-section-helper') ||
          heading.closest('details, section') ||
          heading.closest('summary')?.parentElement;
        if (box && box !== nav && nav.contains(box)) hide(box, 'left-sidebar');
      }
    }
  }

  // ---------- main loop ----------

  function run() {
    timer = null;
    const path = location.pathname;
    if (path !== lastPath) {
      lastPath = path;
      resetMarks();
    }

    const isHome = syncHome();
    const section = blockedSection();
    renderOverlay(section);
    if (section || !document.body) return;

    const main = document.querySelector('main, #main-content, [role="main"]') || document.body;
    feedMain = main;
    if (on.hideRecommended) hideWidgets(RELATED_HEADINGS, 'recommended');
    if (on.hideRecentPosts) hideWidgets(RECENT_POSTS_HEADINGS, 'recent-posts');
    if (!on.hideLeftSidebar) applyLeftSidebar();
    // Reddit can keep the previous page's feed in the background after navigating, so
    // prefer the feed that's actually on screen.
    const feeds = [...document.querySelectorAll('shreddit-feed')];
    const feed = feeds.find((f) => f.getClientRects().length > 0) || feeds[0];
    if (feed) applyFeed(feed, isHome, main);
  }

  // Set without waiting for run() so home-only CSS applies from the first paint.
  function syncHome() {
    const isHome = HOME_PATHS.test(location.pathname);
    root.toggleAttribute('data-rf-home', isHome);
    root.toggleAttribute('data-rf-community', !isHome && COMMUNITY_FEED.test(location.pathname));
    return isHome;
  }

  function schedule() {
    if (timer === null) timer = setTimeout(run, 100);
  }

  function applySettings(settings) {
    root.removeAttribute('data-rf-pending');
    on = rfEffective(settings);
    for (const [flag, attr] of Object.entries(ROOT_ATTRS)) root.toggleAttribute(attr, on[flag]);
    // Re-hide in the same task as the reset, so the page never paints in between.
    resetMarks();
    clearTimeout(timer);
    run();
  }

  // Settings load asynchronously; until they do, CSS keeps anything we might hide
  // invisible so it can't flash in. The timeout is a safety net if storage fails.
  root.setAttribute('data-rf-pending', '');
  setTimeout(() => root.removeAttribute('data-rf-pending'), 1000);
  syncHome();
  rfLoad().then(applySettings);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.reddit) rfLoad().then(applySettings);
  });

  new MutationObserver(schedule).observe(root, { childList: true, subtree: true });

  // Reddit navigates without full page loads; catch route changes that don't touch the DOM much.
  let lastHref = location.href;
  setInterval(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      syncHome();
      schedule();
    }
  }, 400);

  // ---------- stop scrolling at the end of the feed ----------
  // Hiding the extra posts leaves an empty page below; stopping the scroll keeps the
  // end of the feed on screen and keeps Reddit from fetching more.

  // How many pixels the user has scrolled past the end of the feed (<= 0 means not past it,
  // -Infinity means there's no end on this page).
  // An end that isn't on screen (display: none, or part of a page kept in the background)
  // measures as 0 and would block scrolling everywhere, so it never counts.
  function overscroll() {
    if (!on.endFeed || !feedEnd?.isConnected || isHidden(feedEnd)) return -Infinity;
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
      const target = event.composedPath()[0];
      if (!keys.includes(event.key) || !(target instanceof Element) || target.isContentEditable) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (atEnd(target === document.body ? feedMain : target)) event.preventDefault();
    },
    true,
  );
})();
