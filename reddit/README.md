# Reddit Focus

A Chrome extension (Manifest V3) that hides the distracting parts of reddit.com. It's the Reddit companion to Insta Focus.

## Install

1. Open `chrome://extensions` (or `brave://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and pick this `reddit` folder.
3. Pin the extension and open its menu to change settings. Changes apply right away, with no reload.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| On/off switch | on | Pauses everything |
| Block everything | off | Turns on every block below. Communities you open, search and messages still work |
| Stop infinite scroll | on, 25 posts | Every feed (home and communities) ends after 10, 25, 50 or 100 posts. Ads and hidden posts don't count |
| Hide home feed | off | Replaces the home feed with a note. Community feeds still show |
| Hide recommendations | on | Home feed posts from communities you haven't joined, "More posts you may like", "Popular communities", the home page's right column, and trending searches |
| Block Popular, All & Explore | on | Hides the links and blocks `/r/popular`, `/r/all` and `/explore` |
| Hide ads | on | Promoted posts in feeds, comment pages and sidebars |

## How the feed ending works

Once a feed reaches the post limit, the extension hides everything after the last allowed post, including the hidden "load more" elements Reddit uses to fetch the next page. It also stops scrolling at the bottom of that post, with a note saying the feed has ended.

## Notes

- Reddit's new interface is built from custom elements like `shreddit-post` and `shreddit-feed`. The extension matches those, plus some English text for recommendation labels. If something stops working after a Reddit update, the selectors are at the top of `content.js` and `content.css`.
- On old.reddit.com, only ad hiding and the Popular/All block apply. Old Reddit already uses pages instead of infinite scroll.
