# Feed Focus

A Chrome extension (Manifest V3) that hides the distracting parts of Instagram, Reddit, ESPN and YouTube. One extension, one menu, with separate settings for each site.

## Install

1. Open `chrome://extensions` (or `brave://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Pin the extension. Its menu opens on the tab for the site you're on, and changes apply right away with no reload.

## Layout

| Path | What it is |
| --- | --- |
| `manifest.json` | Runs each site's script only on that site |
| `popup/` | The menu, with a tab for each site |
| `instagram/` | Instagram content script, styles and default settings |
| `reddit/` | Reddit content script, styles and default settings |
| `espn/` | ESPN content script, styles and default settings |
| `youtube/` | YouTube content script, styles and default settings |

Each site's settings are stored under their own key (`instagram`, `reddit`, `espn`, `youtube`), so they never collide.

## Instagram options

| Option | Default | What it does |
| --- | --- | --- |
| On for Instagram | on | Pauses everything on Instagram |
| Block everything | off | Turns on every block below. Messages, search and profiles still work |
| End feed after people you follow | on | Stops infinite scroll at "You're all caught up" |
| Hide feed entirely | off | Replaces the home feed with a note |
| Hide stories | off | Removes the story tray |
| Hide suggestions & ads | on | Suggested and sponsored posts, and the "Suggested for you" sidebar |
| Block Reels | on | Hides the Reels button and profile Reels tabs and blocks the Reels feed (`/reels/`). A specific reel still opens, whether a friend sent it (`/reel/…`) or it's in your feed (`/reels/<id>/`), but its up/down buttons are hidden and you can't scroll or skip from one into more reels (comments still scroll) |
| Block Explore | on | Hides the Explore link and blocks `/explore/`. Search keeps working: in narrow windows, where Instagram's Search button links to Explore, it opens the search page (`/explore/search/`) instead |
| Don't autoplay videos | on | Feed videos only play (and download) when you click them. Reels, posts and stories you open play as normal. Not affected by "Block everything" |

Instagram puts a "You're all caught up" box between posts from people you follow and its endless suggested posts. The extension keeps that box, hides everything after it, and stops scrolling at its bottom edge. If the box is missing, three suggested posts in a row count as the end.

To save data, `instagram/network.js` runs inside Instagram's page and holds back requests that would only fetch hidden content: more feed pages once the feed has ended (or while it's hidden), and everything on a blocked Reels or Explore page, which also stops loading as soon as the block screen appears. Held requests never complete, so Instagram waits instead of retrying.

## Reddit options

| Option | Default | What it does |
| --- | --- | --- |
| On for Reddit | on | Pauses everything on Reddit |
| Block everything | off | Turns on every block below. Communities you open, search and messages still work |
| Stop infinite scroll | on, 25 posts | Every feed ends after 10, 25, 50 or 100 posts. Ads and hidden posts don't count |
| Hide home feed | off | Replaces the home feed with a note. Community feeds still show |
| Hide community feeds | off | Removes the post list on subreddit pages (`/r/name/` and its sort tabs). The header, info, search and individual posts still work |
| Hide recommendations | on | Home feed posts from communities you haven't joined, "More posts you may like", "Popular communities", the home page's right column, and trending searches |
| Block Popular, All & Explore | on | Hides the links and blocks `/r/popular`, `/r/all` and `/explore` |
| Hide ads | on | Promoted posts in feeds, comment pages and sidebars |
| Hide recent posts | off | The "Recent posts" list of posts you've viewed, in the right sidebar on any page |
| Hide entire left sidebar | off | Removes the left sidebar |
| Hide Recent / Custom feeds / Communities / Resources / Games | off | Removes just that section of the left sidebar, found by its heading |

"Block everything" doesn't touch the community feed and left sidebar options, since those are layout choices rather than distractions.

Once a feed reaches the post limit, the extension hides everything after the last allowed post, including the hidden "load more" elements, and stops scrolling there. On old.reddit.com only ad hiding and the Popular/All block apply, since old Reddit already uses pages instead of infinite scroll.

## ESPN options

| Option | Default | What it does |
| --- | --- | --- |
| On for ESPN | on | Pauses everything on ESPN |
| Hide sections | empty | Section titles to hide, such as "College Football Videos", one per line. Matching ignores case and extra spaces, and ESPN's top menu is never touched |
| Don't autoplay | empty | Section titles, such as "Latest Videos", whose videos stay visible but only play when you click them, one per line. This holds even after ESPN moves the video into its floating mini player, and when it tries to start the next clip on its own |

Each title is matched against the page's headings, and the extension hides the block around it, stopping before it reaches the next titled section. It runs the moment new content arrives, so hidden sections don't flash in.

## YouTube options

| Option | Default | What it does |
| --- | --- | --- |
| On for YouTube | on | Pauses everything on YouTube |
| Block everything | off | Turns on every block below except comments and hover previews. Search, subscriptions and channels still work |
| Block Shorts | on | Hides Shorts shelves and single Shorts on home, subscriptions, search and watch pages, the Shorts menu entry, the channel Shorts tab (`/@name/shorts` is blocked) and the Shorts search filter. A `/shorts/<id>` link opens as a normal video (`/watch?v=<id>`), so there's no swiping into more |
| Stop infinite scroll | on | Home, search results and the suggested videos next to a video stop after the first page. Subscriptions, channels and comments still load more |
| Hide home feed | off | Replaces the home feed with a note |
| Hide extra shelves | on | Breaking news, playables, posts and "Explore more topics" on home; "People also watched", "For you" and similar shelves in search |
| Hide Explore & Trending | on | The Explore and "More from YouTube" menu sections, found by their title, and blocks `/feed/trending`, `/feed/explore` and `/gaming` |
| Hide suggested videos | off | The list beside (or, in narrow windows, under) the video. Playlists and live chat stay |
| Turn off autoplay | on | Switches off "Autoplay next video" once per video. YouTube remembers it, and turning it back on for a video is left alone |
| Hide end screens & cards | on | The suggested-video grid at the end, on pause and in fullscreen, creator end cards, info cards and the next-video countdown |
| Hide comments | off | The comment section under videos |
| Hide ads & promos | on | Feed and search ads, the home masthead ad, banners, merch shelves and ads beside the player. Ads that play inside the player aren't touched |
| Hide hover previews | on | The video that plays when you point at a thumbnail, and animated thumbnails |

YouTube loads the next page of a feed when its loading spinner scrolls into view, so the extension hides that spinner and leaves a note where the feed ends. Only the desktop site (`www.youtube.com`) is covered, not `m.youtube.com`.

## Releasing

1. Raise `version` in `manifest.json` and commit.
2. Tag it with the same number and push both: `git tag v1.0.1 && git push origin main v1.0.1`.

The [Release workflow](.github/workflows/release.yml) then zips the extension, uploads it to the Chrome Web Store and submits it for review. It goes live on its own once Google approves it.

The store listing must already exist, because the API can't create one. The workflow reads these from the repository's Actions settings:

| Name | Kind | Value |
| --- | --- | --- |
| `CWS_PUBLISHER_ID` | variable | Developer dashboard, Publisher > Settings |
| `CWS_ITEM_ID` | variable | The extension's 32-letter ID |
| `CWS_SERVICE_ACCOUNT_KEY` | secret | JSON key of a Google Cloud service account that has been added under Account in the developer dashboard |

`scripts/package.sh` builds the zip by hand, into `dist/`. The listing text and images are in `store/`.

## Notes

- These sites change their markup often. The extension matches stable things (links, ARIA labels, Reddit's `shreddit-*` and YouTube's `ytd-*` elements) plus some English text. If something stops working after a site update, the selectors are at the top of that site's `content.js` and `content.css`.
- Text matching assumes the site is set to English.
