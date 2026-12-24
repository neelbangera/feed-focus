<div align="center">

<img src="icons/icon128.png" width="112" alt="Feed Focus icon">

# Feed Focus

**Keep the site. Lose the scroll.**<br>
A browser extension for Instagram, YouTube, Reddit and ESPN.

[![Download](https://img.shields.io/badge/Download-4F46E5?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/neelbangera/feed-focus/archive/refs/heads/main.zip)

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4F46E5)
![Chrome, Brave, Edge and Arc](https://img.shields.io/badge/Chrome_·_Brave_·_Edge_·_Arc-555)
![No tracking](https://img.shields.io/badge/tracking-none-2E9E5B)

[Install](#install) · [What it hides](#what-it-hides) · [Privacy](#privacy) · [All settings](#all-settings) · [Development](#development)

</div>

| | |
| --- | --- |
| ![Instagram without the endless scroll](store/screenshot-1-instagram.jpg) | ![YouTube without Shorts](store/screenshot-2-youtube.jpg) |
| ![Feed Focus settings for Reddit](store/screenshot-3-reddit.jpg) | ![Feed Focus settings for ESPN](store/screenshot-4-espn.jpg) |

You open Instagram to answer a message and look up twenty minutes later. Feed Focus removes the parts built to keep you there and leaves the rest alone. Messages, search, profiles, subscriptions and communities still work.

## What it hides

| Site | Out of the box | If you want more |
| --- | --- | --- |
| **Instagram** | The feed ends after people you follow. No Reels feed, Explore, suggested posts or autoplay. | Hide stories, or the whole feed |
| **YouTube** | No Shorts, endless home page, autoplay, end screens or feed ads. | Hide the home feed, suggested videos or comments |
| **Reddit** | Feeds end after 25 posts. No Popular, All, recommendations or ads. | Hide the home feed, community feeds or sidebar |
| **ESPN** | Nothing until you choose. | Hide any section by its title, or stop its videos autoplaying |

- **Links from friends still work.** A reel someone sends you opens, but you can't swipe to the next one. Shorts open as normal videos.
- **One switch for bad days.** "Block everything" on Instagram, YouTube and Reddit turns on every block at once.
- **Changes apply right away.** You don't need to reload the page.

## Install

1. [Download the ZIP](https://github.com/neelbangera/feed-focus/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions` (or `brave://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder. Keep the folder, because the browser runs the extension from it.
4. Pin Feed Focus. Its menu opens on the settings for the site you're on.

It covers the desktop sites, set to English.

## Privacy

Feed Focus has no account, analytics or server. It runs only on these four sites, never stores or sends what's on the page, and saves only your settings. Your browser may sync those between your own devices. Read the [privacy policy](PRIVACY.md).

## All settings

<details>
<summary><b>Instagram</b></summary>
<br>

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

</details>

<details>
<summary><b>YouTube</b></summary>
<br>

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

</details>

<details>
<summary><b>Reddit</b></summary>
<br>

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

</details>

<details>
<summary><b>ESPN</b></summary>
<br>

| Option | Default | What it does |
| --- | --- | --- |
| On for ESPN | on | Pauses everything on ESPN |
| Hide sections | empty | Section titles to hide, such as "College Football Videos", one per line. Matching ignores case and extra spaces, and ESPN's top menu is never touched |
| Don't autoplay | empty | Section titles, such as "Latest Videos", whose videos stay visible but only play when you click them, one per line. This holds even after ESPN moves the video into its floating mini player, and when it tries to start the next clip on its own |

Each title is matched against the page's headings, and the extension hides the block around it, stopping before it reaches the next titled section. It runs the moment new content arrives, so hidden sections don't flash in.

</details>

## Development

Plain JavaScript, CSS and HTML, with no build step or dependencies. Edit a file, reload the extension, then refresh the site.

<details>
<summary><b>Project layout</b></summary>
<br>

| Path | What it is |
| --- | --- |
| `manifest.json` | Runs each site's script only on that site |
| `popup/` | The menu, with a tab for each site |
| `instagram/` | Instagram content script, styles and default settings |
| `reddit/` | Reddit content script, styles and default settings |
| `espn/` | ESPN content script, styles and default settings |
| `youtube/` | YouTube content script, styles and default settings |

Each site's settings are stored under their own key (`instagram`, `reddit`, `espn`, `youtube`), so they never collide.

</details>

<details>
<summary><b>Releasing</b></summary>
<br>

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

</details>

### When a site changes

- These sites change their markup often. The extension matches stable things (links, ARIA labels, Reddit's `shreddit-*` and YouTube's `ytd-*` elements) plus some English text. If something stops working after a site update, the selectors are at the top of that site's `content.js` and `content.css`.
- Text matching assumes the site is set to English.

Something broken? [Open an issue](https://github.com/neelbangera/feed-focus/issues).

<div align="center">
<br>
<sub>Feed Focus is an independent project, not affiliated with Instagram, YouTube, Reddit or ESPN.</sub>
</div>
