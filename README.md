# Insta Focus

A Chrome extension (Manifest V3) that hides the distracting parts of instagram.com, in the spirit of Social Focus.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Pin the extension and open its menu to change settings. Changes apply right away, with no reload.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| On/off switch | on | Pauses everything |
| Block everything | off | Turns on every block below. Messages, search and profiles still work |
| End feed after people you follow | on | Stops infinite scroll. The feed ends at "You're all caught up" |
| Hide feed entirely | off | Replaces the home feed with a note |
| Hide stories | off | Removes the story tray |
| Hide suggestions & ads | on | Suggested posts, sponsored posts, and the "Suggested for you" sidebar |
| Block Reels | on | Hides the Reels button and profile Reels tabs and blocks the `/reels/` feed. Single reels friends send you (`/reel/…`) still play |
| Block Explore | on | Hides the Explore link and blocks `/explore/` |

## How the feed ending works

Instagram puts a "You're all caught up" box between posts from people you follow and its endless suggested posts. The extension keeps that box, hides everything after it, and stops scrolling at the bottom of the box. Instagram loads more posts based on scroll position, so stopping the scroll is what ends the feed. If Instagram leaves the box out, three suggested posts in a row count as the end.

## Notes

- Instagram's class names are obfuscated and change often, so the extension matches links, ARIA labels and English text instead. If something stops working after an Instagram update, the selectors to adjust are at the top of `content.js`.
- Text matching assumes Instagram is set to English.
