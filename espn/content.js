(() => {
  'use strict';

  // Hides ESPN page sections (like "College Football Videos") by their title, and stops
  // videos in other sections (like "Latest Videos") from playing until you click them.
  // Sections are listed by title in the menu, so any section can be added without code changes.

  const HIDDEN = 'data-ef-hidden';
  const NO_AUTOPLAY = 'data-ef-noautoplay';
  // Marks a video that has been in a no-autoplay section, so it stays held after ESPN
  // moves it (for example into its floating mini player).
  const HELD_VIDEO = 'data-ef-held';
  // Time of the last click on a player, shared with media.js (in the page) through the DOM.
  const CLICKED = 'data-ef-clicked';
  const CLICK_WINDOW = 10000;
  const LOWER = 'translate(normalize-space(), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")';
  const HEADINGS = 'h1, h2, h3, h4, [role="heading"]';
  const STOP = 'body, main, [role="main"], #main-container, nav';
  const MAX_CLIMB = 6;

  // One entry per list in the menu: which sections it matches and how they're marked.
  const lists = [
    { key: 'hideSections', attr: HIDDEN, expr: null, selector: null },
    { key: 'noAutoplaySections', attr: NO_AUTOPLAY, expr: null, selector: null },
  ];
  const [hiddenList, noAutoplayList] = lists;
  let style = null;
  const silenced = new Set();

  function quote(text) {
    // XPath 1.0 has no escapes; concat() handles titles containing double quotes.
    return text.includes('"') ? `concat("${text.split('"').join('", \'"\', "')}")` : `"${text}"`;
  }

  // A section's own title is a heading that isn't a story or video link inside it.
  function isTitleHeading(el) {
    return Boolean(el?.matches(HEADINGS) && !el.closest('a'));
  }

  function titleCount(node) {
    return [...node.querySelectorAll(HEADINGS)].filter(isTitleHeading).length;
  }

  // The section a title belongs to: its <section>/<aside> if that holds only this one
  // titled block, otherwise the largest ancestor (a few levels up) with no other title.
  function sectionOf(title) {
    // ESPN sections are a <section class="Card"> starting with a <header> title bar,
    // so a title in a header bar names the block that header belongs to.
    const bar = title.closest('header, .Card__Header');
    if (bar?.parentElement && !bar.parentElement.matches(STOP)) return bar.parentElement;
    // A title that isn't a heading (or is a link) isn't in titleCount, so count it here.
    const own = isTitleHeading(title.closest(HEADINGS)) ? 0 : 1;
    const box = title.closest('section, aside');
    if (box && !box.matches(STOP) && titleCount(box) + own <= 1) return box;
    let n = title;
    for (let depth = 0; depth < MAX_CLIMB; depth++) {
      const parent = n.parentElement;
      if (!parent || parent.matches(STOP) || titleCount(parent) + own > 1) break;
      n = parent;
    }
    return n;
  }

  // ESPN's top menu lists sections by name too; leave it alone. A <header> inside a
  // section is that section's title bar, so only site-level headers count.
  function inSiteMenu(el) {
    if (el.closest('nav')) return true;
    const header = el.closest('header');
    return Boolean(header && !header.parentElement?.closest('main, section, article, aside'));
  }

  function markSections(list) {
    if (list.expr) {
      const result = document.evaluate(list.expr, document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      for (let i = 0; i < result.snapshotLength; i++) {
        const title = result.snapshotItem(i);
        if (title.closest(`[${list.attr}]`) || inSiteMenu(title)) continue;
        sectionOf(title).setAttribute(list.attr, '');
      }
    }
    // Sections found by their header bar's label too (for the hidden list, these are
    // the ones the style rules hide, marked so media.js in the page can see them).
    if (list.selector) {
      document.querySelectorAll(list.selector).forEach((el) => el.hasAttribute(list.attr) || el.setAttribute(list.attr, ''));
    }
  }

  function run() {
    if (!document.body) return;
    for (const list of lists) markSections(list);
    document.querySelectorAll('video, audio').forEach((media) => {
      if (inHiddenSection(media)) silence(media);
      else if (media.closest(`[${NO_AUTOPLAY}]`)) hold(media);
    });
  }

  // ---------- media in hidden sections ----------
  // Hiding a section doesn't stop its player: ESPN starts videos from script whenever it
  // likes, so they'd play unseen with sound. Pause and mute them every time they start.

  function inHiddenSection(el) {
    return Boolean(el.closest(`[${HIDDEN}]`) || (hiddenList.selector && el.closest(hiddenList.selector)));
  }

  function silence(media) {
    if (!media.muted) {
      media.muted = true;
      silenced.add(media);
    }
    if (!media.paused) media.pause();
  }

  // Give sound back to anything that's no longer in a hidden section (after a title is
  // removed from the list).
  function restoreSound() {
    for (const media of silenced) {
      if (!media.isConnected || !inHiddenSection(media)) {
        if (media.isConnected) media.muted = false;
        silenced.delete(media);
      }
    }
  }

  // ---------- no autoplay ----------
  // Videos in these sections only play within a few seconds of a click on their player.
  // media.js refuses the player's own play() calls; this catches the rest (the autoplay
  // attribute, or a video that started before it was marked).

  function clickedFor(media) {
    const box = media.closest(`[${CLICKED}]`);
    return Boolean(box && Date.now() - Number(box.getAttribute(CLICKED)) < CLICK_WINDOW);
  }

  function isHeld(media) {
    return media.hasAttribute(HELD_VIDEO) || Boolean(media.closest(`[${NO_AUTOPLAY}]`));
  }

  function hold(media) {
    media.setAttribute(HELD_VIDEO, '');
    media.autoplay = false;
    if (!media.paused && !clickedFor(media)) media.pause();
  }

  window.addEventListener(
    'pointerdown',
    (event) => {
      if (!(event.target instanceof Element)) return;
      const now = String(Date.now());
      // The section itself (a thumbnail loads into its player), and the box holding a
      // held video wherever ESPN has put it (the floating mini player).
      event.target.closest(`[${NO_AUTOPLAY}]`)?.setAttribute(CLICKED, now);
      for (let n = event.target, depth = 0; n && depth < 8; n = n.parentElement, depth++) {
        if (n.querySelector(`[${HELD_VIDEO}]`)) {
          n.setAttribute(CLICKED, now);
          break;
        }
      }
    },
    true,
  );

  for (const type of ['play', 'playing']) {
    // Media events don't bubble, but capturing listeners still see them.
    document.addEventListener(
      type,
      (event) => {
        const media = event.target;
        if (!(media instanceof HTMLMediaElement)) return;
        if (inHiddenSection(media)) silence(media);
        else if (isHeld(media)) hold(media);
      },
      true,
    );
  }

  // ESPN labels each section's header bar with its title (aria-label), so CSS can hide
  // matching sections the moment they're added, before any script runs.
  function cssString(text) {
    return `"${text.replace(/["\\]/g, '\\$&')}"`;
  }

  function headerSelector(titles) {
    const selectors = titles.map(
      (t) => `:is(section, aside, div):has(> :is(header, .Card__Header)[aria-label=${cssString(t)} i])`,
    );
    return selectors.length ? selectors.join(', ') : null;
  }

  function updateStyle() {
    if (!style) {
      style = document.createElement('style');
      style.id = 'ef-sections';
      document.documentElement.appendChild(style);
    }
    style.textContent = hiddenList.selector ? `${hiddenList.selector} { display: none !important; }` : '';
  }

  function applySettings(settings) {
    let active = false;
    for (const list of lists) {
      const titles = efTitles(settings, list.key);
      active ||= titles.length > 0;
      list.selector = headerSelector(titles);
      list.expr = titles.length ? `//*[text()[${titles.map((t) => `${LOWER}=${quote(t)}`).join(' or ')}]]` : null;
    }
    // Tells media.js (in the page) to check play() calls.
    document.documentElement.toggleAttribute('data-ef-active', active);
    updateStyle();
    // Unmark and re-mark in the same task, so nothing flashes in between.
    for (const attr of [HIDDEN, NO_AUTOPLAY, HELD_VIDEO]) {
      document.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr));
    }
    run();
    restoreSound();
  }

  efLoad().then(applySettings);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.espn) efLoad().then(applySettings);
  });

  // Run as soon as new content lands (no delay), so sections are hidden before they paint.
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
})();
