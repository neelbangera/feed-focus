// Shared by the Instagram content script and the popup.
const IF_DEFAULTS = {
  enabled: true,
  blockAll: false,
  hideFeed: false,
  endFeed: true,
  hideStories: false,
  hideSuggested: true,
  hideReels: true,
  hideExplore: true,
};

// Individual blocks that "Block everything" switches on.
const IF_FLAGS = ['hideFeed', 'endFeed', 'hideStories', 'hideSuggested', 'hideReels', 'hideExplore'];

function ifEffective(settings) {
  const on = {};
  for (const flag of IF_FLAGS) {
    on[flag] = Boolean(settings.enabled && (settings.blockAll || settings[flag]));
  }
  return on;
}

// Settings live under one storage key per site so the sites don't collide.
async function ifLoad() {
  const stored = await chrome.storage.sync.get('instagram');
  return { ...IF_DEFAULTS, ...stored.instagram };
}
