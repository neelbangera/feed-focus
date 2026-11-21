// Runs inside ESPN's own page (not the extension's isolated world) so it can intercept
// the page's video player directly. content.js marks hidden sections with
// data-ef-hidden and sets data-ef-active on <html> while any sections are hidden.
//   - A video inside a hidden section never starts (and so never downloads or plays sound).
//   - A video that isn't on the page at all (players sometimes start one before inserting
//     it, or while moving it) plays muted, since nobody can see it.
(() => {
  'use strict';

  const root = document.documentElement;
  const nativePlay = HTMLMediaElement.prototype.play;

  HTMLMediaElement.prototype.play = function () {
    if (root.hasAttribute('data-ef-active') && this instanceof HTMLVideoElement) {
      if (this.closest('[data-ef-hidden]')) {
        this.muted = true;
        // Resolve like a successful play so the player doesn't retry or show an error.
        return Promise.resolve();
      }
      if (!this.isConnected) this.muted = true;
    }
    return nativePlay.apply(this, arguments);
  };
})();
