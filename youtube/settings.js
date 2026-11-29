// Shared by the YouTube content script and the popup.
const YF_DEFAULTS = {
  enabled: true,
  blockAll: false,
  hideShorts: true,
  endFeed: true,
  hideFeed: false,
  hideShelves: true,
  hideRelated: false,
  hideExplore: true,
  hideEndScreen: true,
  noAutoplayNext: true,
  hideAds: true,
  hideComments: false,
  hidePreviews: true,
};

// Individual blocks that "Block everything" switches on.
const YF_FLAGS = [
  'hideShorts',
  'endFeed',
  'hideFeed',
  'hideShelves',
  'hideRelated',
  'hideExplore',
  'hideEndScreen',
  'noAutoplayNext',
  'hideAds',
];

// Choices that "Block everything" leaves alone.
const YF_EXTRA_FLAGS = ['hideComments', 'hidePreviews'];

function yfEffective(settings) {
  const on = {};
  for (const flag of YF_FLAGS) {
    on[flag] = Boolean(settings.enabled && (settings.blockAll || settings[flag]));
  }
  for (const flag of YF_EXTRA_FLAGS) on[flag] = Boolean(settings.enabled && settings[flag]);
  return on;
}

// Settings live under one storage key per site so the sites don't collide.
async function yfLoad() {
  const stored = await chrome.storage.sync.get('youtube');
  return { ...YF_DEFAULTS, ...stored.youtube };
}
