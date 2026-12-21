// Shared by the ESPN content script and the popup.
const EF_DEFAULTS = {
  enabled: true,
  // Section titles to hide, one per line, matched without regard to case.
  hideSections: '',
  // Section titles whose videos only play when clicked.
  noAutoplaySections: '',
};

// Settings saved before the "Don't autoplay" list existed relied on its old default.
const EF_OLD_NO_AUTOPLAY = 'Latest Videos';

function efMerge(saved) {
  const old = saved && !('noAutoplaySections' in saved) ? { noAutoplaySections: EF_OLD_NO_AUTOPLAY } : {};
  return { ...EF_DEFAULTS, ...old, ...saved };
}

// The titles in one of the lists ('hideSections' or 'noAutoplaySections').
function efTitles(settings, key = 'hideSections') {
  if (!settings.enabled) return [];
  return String(settings[key] || '')
    .split('\n')
    .map((title) => title.trim().replace(/\s+/g, ' ').toLowerCase())
    .filter(Boolean);
}

// Settings live under one storage key per site so the sites don't collide.
async function efLoad() {
  const stored = await chrome.storage.sync.get('espn');
  return efMerge(stored.espn);
}
