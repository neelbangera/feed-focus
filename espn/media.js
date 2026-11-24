// Runs inside ESPN's own page (not the extension's isolated world) so it can intercept
// the page's video player directly. content.js marks sections and sets data-ef-active
// on <html> while either list in the menu has titles.
//   - A video inside a hidden section never starts (and so never downloads or plays sound).
//   - A video in a "don't autoplay" section (or one that was, before ESPN moved it) only
//     starts within a few seconds of a click on its player.
//   - A video that isn't on the page at all (players sometimes start one before inserting
//     it, or while moving it) plays muted, since nobody can see it.
(() => {
  'use strict';

  const root = document.documentElement;
  const nativePlay = HTMLMediaElement.prototype.play;
  const CLICK_WINDOW = 10000;

  function clicked(video) {
    const box = video.closest('[data-ef-clicked]');
    return Boolean(box && Date.now() - Number(box.getAttribute('data-ef-clicked')) < CLICK_WINDOW);
  }

  HTMLMediaElement.prototype.play = function () {
    if (root.hasAttribute('data-ef-active') && this instanceof HTMLVideoElement) {
      if (this.closest('[data-ef-hidden]')) {
        this.muted = true;
        // Resolve like a successful play so the player doesn't retry or show an error.
        return Promise.resolve();
      }
      if (this.hasAttribute('data-ef-held') || this.closest('[data-ef-noautoplay]')) {
        this.setAttribute('data-ef-held', '');
        // Refuse the way a browser refuses autoplay, so the player shows its play button.
        if (!clicked(this)) return Promise.reject(new DOMException('Autoplay blocked by Feed Focus', 'NotAllowedError'));
      }
      if (!this.isConnected) this.muted = true;
    }
    return nativePlay.apply(this, arguments);
  };
})();
