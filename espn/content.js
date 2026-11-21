(() => {
  'use strict';

  // Hides ESPN page sections (like "College Football Videos") by their title, so any
  // section can be added from the menu without code changes.

  const HIDDEN = 'data-ef-hidden';
  const LOWER = 'translate(normalize-space(), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz")';
  const HEADINGS = 'h1, h2, h3, h4, [role="heading"]';
  const STOP = 'body, main, [role="main"], #main-container, nav';
  const MAX_CLIMB = 6;

  let expr = null;
  let style = null;
  // Matches the sections the style rules hide, for finding media inside them.
  let hiddenSelector = null;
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

  function run() {
    if (!expr || !document.body) return;
    const result = document.evaluate(expr, document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    for (let i = 0; i < result.snapshotLength; i++) {
      const title = result.snapshotItem(i);
      if (title.closest(`[${HIDDEN}]`) || inSiteMenu(title)) continue;
      sectionOf(title).setAttribute(HIDDEN, '');
    }
    // Mark sections the style rules hide too, so media.js (in the page) can see them.
    if (hiddenSelector) {
      document.querySelectorAll(hiddenSelector).forEach((el) => el.hasAttribute(HIDDEN) || el.setAttribute(HIDDEN, ''));
    }
    document.querySelectorAll('video, audio').forEach((media) => {
      if (inHiddenSection(media)) silence(media);
    });
  }

  // ---------- media in hidden sections ----------
  // Hiding a section doesn't stop its player: ESPN starts videos from script whenever it
  // likes, so they'd play unseen with sound. Pause and mute them every time they start.

  function inHiddenSection(el) {
    return Boolean(el.closest(`[${HIDDEN}]`) || (hiddenSelector && el.closest(hiddenSelector)));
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

  for (const type of ['play', 'playing']) {
    // Media events don't bubble, but capturing listeners still see them.
    document.addEventListener(
      type,
      (event) => {
        const media = event.target;
        if (media instanceof HTMLMediaElement && inHiddenSection(media)) silence(media);
      },
      true,
    );
  }

  // ESPN labels each section's header bar with its title (aria-label), so CSS can hide
  // matching sections the moment they're added, before any script runs.
  function cssString(text) {
    return `"${text.replace(/["\\]/g, '\\$&')}"`;
  }

  function updateStyle(titles) {
    if (!style) {
      style = document.createElement('style');
      style.id = 'ef-sections';
      document.documentElement.appendChild(style);
    }
    const selectors = titles.map(
      (t) => `:is(section, aside, div):has(> :is(header, .Card__Header)[aria-label=${cssString(t)} i])`,
    );
    hiddenSelector = selectors.length ? selectors.join(', ') : null;
    style.textContent = selectors.map((sel) => `${sel} { display: none !important; }`).join('\n');
  }

  function applySettings(settings) {
    const titles = efTitles(settings);
    document.documentElement.toggleAttribute('data-ef-active', titles.length > 0);
    updateStyle(titles);
    expr = titles.length ? `//*[text()[${titles.map((t) => `${LOWER}=${quote(t)}`).join(' or ')}]]` : null;
    // Unhide and re-hide in the same task, so nothing flashes in between.
    document.querySelectorAll(`[${HIDDEN}]`).forEach((el) => el.removeAttribute(HIDDEN));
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
