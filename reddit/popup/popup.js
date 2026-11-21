const inputs = [...document.querySelectorAll('input[data-key]')];
const limit = document.querySelector('select[data-key="feedLimit"]');
const limitRow = document.getElementById('limit-row');
const options = document.getElementById('options');
const status = document.getElementById('status');

let settings = { ...RF_DEFAULTS };

function render() {
  for (const input of inputs) {
    const key = input.dataset.key;
    const locked = input.hasAttribute('data-sub') && settings.blockAll;
    input.checked = locked || Boolean(settings[key]);
    input.disabled = locked;
    input.closest('.row')?.classList.toggle('locked', locked);
  }
  limit.value = String(settings.feedLimit);
  const limitOff = !(settings.blockAll || settings.endFeed);
  limit.disabled = limitOff;
  limitRow.classList.toggle('locked', limitOff);
  options.classList.toggle('paused', !settings.enabled);
  status.textContent = settings.enabled ? 'Changes apply instantly.' : 'Paused. Reddit is shown as normal.';
}

for (const input of inputs) {
  input.addEventListener('change', () => {
    settings[input.dataset.key] = input.checked;
    render();
    chrome.storage.sync.set({ [input.dataset.key]: input.checked });
  });
}

limit.addEventListener('change', () => {
  settings.feedLimit = Number(limit.value);
  chrome.storage.sync.set({ feedLimit: settings.feedLimit });
});

chrome.storage.sync.get(RF_DEFAULTS).then((stored) => {
  settings = stored;
  render();
});
