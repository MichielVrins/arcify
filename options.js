import { Utils } from './utils.js';

const byId = id => document.getElementById(id);
let toastTimeout;
function showToast(success) {
  const toast = byId('saveToast');
  toast.querySelector('.toast-icon').hidden = !success;
  toast.querySelector('.toast-message').textContent = success ? 'Settings saved' : 'Couldn’t save changes';
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2000);
}

function showInterval() {
  const enabled = byId('autoArchiveEnabled').checked;
  byId('autoArchiveIdleMinutesContainer').hidden = !enabled;
  byId('autoArchiveIdleMinutes').disabled = !enabled;
}

function displaySetting(id, value) {
  const control = byId(id);
  if (!control) return;
  if (control.type === 'checkbox') control.checked = value;
  else if (control.type === 'color') control.value = value || control.defaultValue;
  else control.value = String(value);
  if (id === 'autoArchiveEnabled') showInterval();
}

// Only write the changed field. A default swatch in the picker doesn't mean
// the user chose a fixed sidebar color.
async function save(id, value) {
  try {
    if (value === null) await chrome.storage.sync.remove(id);
    else await chrome.storage.sync.set({ [id]: value });
    showToast(true);
  } catch {
    showToast(false);
    const settings = await Utils.getSettings();
    displaySetting(id, settings[id]);
  }
}

async function setupSettings() {
  const settings = await Utils.getSettings();
  for (const [id, value] of Object.entries(settings)) {
    const control = byId(id);
    if (!control) continue;
    displaySetting(id, value);
    control.addEventListener('change', () => {
      if (id === 'autoArchiveEnabled') showInterval();
      if (control.type === 'number') {
        if (!control.reportValidity()) return;
        void save(id, control.valueAsNumber);
      } else {
        void save(id, control.type === 'checkbox' ? control.checked : control.value);
      }
    });
  }
  byId('resetSidebarSurfaceColor').addEventListener('click', () => {
    displaySetting('sidebarSurfaceColor', null);
    void save('sidebarSurfaceColor', null);
  });
}

async function showShortcuts() {
  const shortcuts = await chrome.commands.getAll();
  const list = byId('shortcutList');
  list.replaceChildren();
  for (const command of shortcuts) {
    if (command.name === 'reloadExtension') continue;
    const label = document.createElement('dt');
    label.textContent = command.name === '_execute_action'
      ? 'Toggle side panel' : command.description || command.name;
    const shortcut = document.createElement('dd');
    shortcut.textContent = command.shortcut || 'Unassigned';
    list.append(label, shortcut);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  void setupSettings();
  void showShortcuts();
  window.addEventListener('focus', showShortcuts);
  byId('editShortcuts').addEventListener('click', () => {
    void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });
});
