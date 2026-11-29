const SITES = {
  instagram: { name: 'Instagram', defaults: IF_DEFAULTS, load: ifLoad, host: /(^|\.)instagram\.com$/ },
  reddit: { name: 'Reddit', defaults: RF_DEFAULTS, load: rfLoad, host: /(^|\.)reddit\.com$/ },
  espn: { name: 'ESPN', defaults: EF_DEFAULTS, load: efLoad, host: /(^|\.)espn\.com$/ },
  youtube: { name: 'YouTube', defaults: YF_DEFAULTS, load: yfLoad, host: /(^|\.)youtube\.com$/ },
};
const TAB_KEY = 'feedFocusTab';

const status = document.getElementById('status');
const settings = {};
let current = 'instagram';

function render(site) {
  const panel = document.querySelector(`.panel[data-site="${site}"]`);
  const s = settings[site];
  for (const input of panel.querySelectorAll('input[data-key]')) {
    // A toggle is locked on while its parent ("Block everything", "Hide entire sidebar") is on.
    const parent = input.dataset.parent;
    const locked = Boolean(parent && s[parent]);
    input.checked = locked || Boolean(s[input.dataset.key]);
    input.disabled = locked;
    input.closest('.row')?.classList.toggle('locked', locked);
  }
  for (const field of panel.querySelectorAll('textarea[data-key]')) {
    // Don't overwrite what's being typed.
    if (document.activeElement !== field) field.value = s[field.dataset.key];
  }
  const limit = panel.querySelector('select[data-key="feedLimit"]');
  if (limit) {
    const limitOff = !(s.blockAll || s.endFeed);
    limit.value = String(s.feedLimit);
    limit.disabled = limitOff;
    limit.closest('.limit').classList.toggle('locked', limitOff);
  }
  panel.querySelector('.options').classList.toggle('paused', !s.enabled);
  if (site === current) {
    status.textContent = s.enabled ? 'Changes apply instantly.' : `Paused. ${SITES[site].name} is shown as normal.`;
  }
}

function save(site, key, value) {
  settings[site][key] = value;
  render(site);
  chrome.storage.sync.set({ [site]: settings[site] });
}

function selectTab(site) {
  current = site;
  for (const tab of document.querySelectorAll('[role="tab"]')) {
    const selected = tab.dataset.tab === site;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  for (const panel of document.querySelectorAll('.panel')) panel.hidden = panel.dataset.site !== site;
  if (settings[site]) render(site);
  try {
    localStorage.setItem(TAB_KEY, site);
  } catch {}
}

for (const panel of document.querySelectorAll('.panel')) {
  const site = panel.dataset.site;
  for (const input of panel.querySelectorAll('input[data-key]')) {
    input.addEventListener('change', () => save(site, input.dataset.key, input.checked));
  }
  panel.querySelector('select[data-key]')?.addEventListener('change', (event) => {
    save(site, event.target.dataset.key, Number(event.target.value));
  });
  // Save typed lists shortly after typing stops.
  for (const field of panel.querySelectorAll('textarea[data-key]')) {
    let timer;
    field.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => save(site, field.dataset.key, field.value), 400);
    });
  }
}

const tabs = [...document.querySelectorAll('[role="tab"]')];
for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab.dataset.tab));
  tab.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    selectTab(next.dataset.tab);
    next.focus();
  });
}

// Open on the site in the current tab, otherwise wherever the menu was left.
async function initialTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const host = new URL(tab.url).hostname;
    const match = Object.keys(SITES).find((site) => SITES[site].host.test(host));
    if (match) return match;
  } catch {}
  try {
    const saved = localStorage.getItem(TAB_KEY);
    if (saved in SITES) return saved;
  } catch {}
  return 'instagram';
}

(async () => {
  selectTab(await initialTab());
  await Promise.all(
    Object.entries(SITES).map(async ([site, { load }]) => {
      settings[site] = await load();
      render(site);
    }),
  );
})();
