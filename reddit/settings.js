// Shared by the content script and the popup.
const RF_DEFAULTS = {
  enabled: true,
  blockAll: false,
  hideFeed: false,
  endFeed: true,
  feedLimit: 25,
  hideRecommended: true,
  hideAds: true,
  hidePopular: true,
};

// Individual blocks that "Block everything" switches on.
const RF_FLAGS = ['hideFeed', 'endFeed', 'hideRecommended', 'hideAds', 'hidePopular'];

function rfEffective(settings) {
  const on = { feedLimit: Math.max(1, Number(settings.feedLimit) || RF_DEFAULTS.feedLimit) };
  for (const flag of RF_FLAGS) {
    on[flag] = Boolean(settings.enabled && (settings.blockAll || settings[flag]));
  }
  return on;
}
