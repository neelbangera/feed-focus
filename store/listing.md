# Chrome Web Store listing

Text to paste into the developer dashboard. The name and summary come from `manifest.json`.

## Store listing

**Category:** Productivity > Workflow & Planning
**Language:** English (United States)

**Description:**

Feed Focus hides the distracting parts of Instagram, Reddit, ESPN and YouTube, so you can use them for what you came for and leave.

Each site has its own settings. Turn on only what you want, or use "Block everything" on Instagram, Reddit and YouTube. Changes apply right away, with no reload.

INSTAGRAM
• End the feed after posts from people you follow
• Block Reels and Explore. Reels friends send you still open
• Hide stories, suggested posts and ads
• Stop videos autoplaying

REDDIT
• Stop infinite scroll after 10, 25, 50 or 100 posts
• Block Popular, All and Explore
• Hide recommendations, ads and recent posts
• Hide the whole left sidebar, or just parts of it

YOUTUBE
• Block Shorts. Shorts links open as normal videos
• Stop infinite scroll on home, search and suggested videos
• Hide the home feed, suggested videos, end screens or comments
• Turn off "Autoplay next video"
• Hide ads in feeds and search (ads inside the video player still play)

ESPN
• Hide any section by typing its title
• Stop videos autoplaying in the sections you choose

PRIVATE
Feed Focus has no account, no analytics and no server. It works inside your browser and saves only your settings.

GOOD TO KNOW
• Made for the desktop sites, set to English
• These sites change often. If something stops working, report it at https://github.com/neelbangera/feed-focus/issues

Feed Focus is an independent project and is not affiliated with Instagram, Reddit, ESPN or YouTube.

**Images:** `icons/icon128.png`, `store/screenshot-*.jpg` (1280x800), `store/promo-small.jpg` (440x280)
**Homepage URL:** https://github.com/neelbangera/feed-focus
**Support URL:** https://github.com/neelbangera/feed-focus/issues

## Privacy

**Single purpose:**
Feed Focus hides distracting content, such as endless feeds, short videos, recommendations and ads, on Instagram, Reddit, ESPN and YouTube, based on the options the user picks.

**storage justification:**
Saves the user's choices for each site (which options are on, the Reddit post limit and the ESPN section titles they typed) so they persist and sync between their browsers.

**activeTab justification:**
When the user opens the menu, reads the current tab's address so the menu opens on the settings for the site they are on. The address is not stored or sent.

**Host permission justification:**
Content scripts run only on instagram.com, reddit.com, espn.com and youtube.com, the four sites the extension supports. They need page access to find and hide feeds, recommendations, ads and other sections the user turned off, and to stop videos autoplaying. Page content is processed in the browser and is never stored or sent.

**Remote code:** No, I am not using remote code.

**Data collected:** none of the categories. Tick all three certifications.

**Privacy policy URL:** https://github.com/neelbangera/feed-focus/blob/main/PRIVACY.md

## Distribution

Free, public, all regions.
