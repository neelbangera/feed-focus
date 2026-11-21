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

  let on = {};
  let lastPath = null;
  let timer = null;
  let overlay = null;
  const recommendedCache = new WeakMap();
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

  function hide(el, why) {
    if (el && !el.hasAttribute(HIDDEN)) el.setAttribute(HIDDEN, why);
  }

  function isHidden(el) {
    return Boolean(el.closest(`[${HIDDEN}]`));
  }

  function resetMarks() {
    feedEnd = null;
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
    const result = Boolean(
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
  // The left sidebar has its own options, so headings there are skipped.
  function hideWidgets(headings, why) {
    const expr = `//*[text()[${headings.map((h) => `${LOWER}="${h}"`).join(' or ')}]]`;
    for (const heading of xAll(expr, document.body)) {
      if (isHidden(heading) || heading.closest(LEFT_SIDEBAR)) continue;
      const box = heading.closest('aside, section, faceplate-partial');
      // Only take the box if it's this one widget, not a whole column of them.
      const singleWidget = box && box.querySelectorAll('h1, h2, h3, h4').length <= 1;
      if (singleWidget && !box.querySelector(MAIN_CONTENT) && !box.matches(SIDEBAR_COLUMNS)) {
        hide(box, why);
        continue;
      }
      // No obvious container: climb to the largest ancestor that holds no posts or
      // comments, a few levels at most so a stray match can't take out the page.
      let n = heading;
      for (
        let depth = 0;
        depth < MAX_CLIMB &&
        n.parentElement &&
        n.parentElement !== document.body &&
        !n.parentElement.matches('main, aside, ' + SIDEBAR_COLUMNS) &&
        !n.parentElement.querySelector(MAIN_CONTENT);
        depth++
      ) {
        n = n.parentElement;
      }
      hide(n, why);
    }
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
    const feed = document.querySelector('shreddit-feed');
    if (feed) applyFeed(feed, isHome, main);
  }

  // Set without waiting for run() so home-only CSS applies from the first paint.
  function syncHome() {
    const isHome = HOME_PATHS.test(location.pathname);
    root.toggleAttribute('data-rf-home', isHome);
    return isHome;
  }

  function schedule() {
    if (timer === null) timer = setTimeout(run, 100);
  }

  function applySettings(settings) {
    on = rfEffective(settings);
    for (const [flag, attr] of Object.entries(ROOT_ATTRS)) root.toggleAttribute(attr, on[flag]);
    resetMarks();
    schedule();
  }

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

  // How many pixels the user has scrolled past the end of the feed (<= 0 means not past it).
  function overscroll() {
    if (!on.endFeed || !feedEnd?.isConnected || isHidden(feedEnd)) return 0;
    return window.innerHeight - END_PADDING - feedEnd.getBoundingClientRect().bottom;
  }

  window.addEventListener(
    'scroll',
    (event) => {
      const over = overscroll();
      if (over <= 0) return;
      const scroller = event.target === document ? document.scrollingElement : event.target;
      if (!(scroller instanceof Element) || !scroller.contains(feedEnd)) return;
      scroller.scrollTop -= Math.min(over, scroller.scrollTop);
    },
    true,
  );

  // Block wheel and key scrolling past the end up front so the page doesn't bounce back.
  function atEnd(target) {
    return overscroll() > -1 && target instanceof Node && feedMain?.contains(target);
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
