// Shared by the Reddit content script and the popup.
const RF_DEFAULTS = {
  enabled: true,
  blockAll: false,
  hideFeed: false,
  endFeed: true,
  feedLimit: 25,
  hideRecommended: true,
  hideAds: true,
  hidePopular: true,
  hideRecentPosts: false,
  hideCommunityFeeds: false,
  hideLeftSidebar: false,
  hideLeftRecent: false,
  hideLeftCustomFeeds: false,
  hideLeftCommunities: false,
  hideLeftResources: false,
  hideLeftGames: false,
};

// Individual blocks that "Block everything" switches on.
const RF_FLAGS = ['hideFeed', 'endFeed', 'hideRecommended', 'hideAds', 'hidePopular', 'hideRecentPosts'];

// Layout choices that "Block everything" leaves alone.
const RF_EXTRA_FLAGS = ['hideCommunityFeeds', 'hideLeftSidebar'];

// Left sidebar sections, by the heading Reddit shows above each one (lowercase).
const RF_LEFT_SECTIONS = {
  hideLeftRecent: ['recent'],
  hideLeftCustomFeeds: ['custom feeds'],
  hideLeftCommunities: ['communities', 'your communities'],
  hideLeftResources: ['resources'],
  hideLeftGames: ['games', 'games on reddit'],
};

function rfEffective(settings) {
  const on = { feedLimit: Math.max(1, Number(settings.feedLimit) || RF_DEFAULTS.feedLimit) };
  for (const flag of RF_FLAGS) {
    on[flag] = Boolean(settings.enabled && (settings.blockAll || settings[flag]));
  }
  for (const flag of [...RF_EXTRA_FLAGS, ...Object.keys(RF_LEFT_SECTIONS)]) {
    on[flag] = Boolean(settings.enabled && settings[flag]);
  }
  return on;
}

// Settings live under one storage key per site so the sites don't collide.
async function rfLoad() {
  const stored = await chrome.storage.sync.get('reddit');
  return { ...RF_DEFAULTS, ...stored.reddit };
}
