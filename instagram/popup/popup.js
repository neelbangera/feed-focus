const inputs = [...document.querySelectorAll('input[data-key]')];
const options = document.getElementById('options');
const status = document.getElementById('status');

let settings = { ...IF_DEFAULTS };

function render() {
  for (const input of inputs) {
    const key = input.dataset.key;
    const locked = input.hasAttribute('data-sub') && settings.blockAll;
    input.checked = locked || Boolean(settings[key]);
    input.disabled = locked;
    input.closest('.row')?.classList.toggle('locked', locked);
  }
  options.classList.toggle('paused', !settings.enabled);
  status.textContent = settings.enabled ? 'Changes apply instantly.' : 'Paused. Instagram is shown as normal.';
}

for (const input of inputs) {
  input.addEventListener('change', () => {
    settings[input.dataset.key] = input.checked;
    render();
    chrome.storage.sync.set({ [input.dataset.key]: input.checked });
  });
}

chrome.storage.sync.get(IF_DEFAULTS).then((stored) => {
  settings = stored;
  render();
});
