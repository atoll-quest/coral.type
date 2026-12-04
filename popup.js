/* coral.type — per-website typography popup controller. */
'use strict';

const $ = (id) => document.getElementById(id);
const COMPARABLE = [...CT.COMPARABLE, 'selector'];

let activeHost = '';
let activeTabId;
let editingHost = '';
let sites = {};
let catalog = [];
let page = 'editor';
let draft = { ...CT.DEFAULTS, selector: '' };
let baseline = { ...CT.DEFAULTS, selector: '' };
let initialized = false;
let applying = false;
let reloading = false;
let lastWrite = Promise.resolve();

// New features state
let favoriteFonts = [];
let recentFonts = [];
let useSync = false;
let undoState = null;
let fontDropdownOpen = false;
let livePreviewActive = false;
const selectedSites = new Set();

function valuesChanged() {
  return COMPARABLE.some((key) => baseline[key] !== draft[key]);
}

function isDirty() {
  return (
    !!editingHost &&
    (!Object.prototype.hasOwnProperty.call(sites, editingHost) || valuesChanged())
  );
}

function cloneConfig(host) {
  return CT.normalizedSite(sites[host] || CT.DEFAULTS);
}

function queueSave() {
  const snapshot = structuredClone(sites);
  lastWrite = lastWrite
    .catch(() => {})
    .then(async () => {
      await chrome.storage.local.set({
        sites: snapshot,
        favoriteFonts,
        recentFonts,
        useSync,
      });
      if (useSync && chrome.storage.sync) {
        try {
          await chrome.storage.sync.set({ sites: snapshot });
        } catch (syncErr) {
          console.warn('[coral.type] Sync storage write failed (quota?):', syncErr);
        }
      }
    });
  return lastWrite;
}

function setStatus(value, state = '') {
  $('saveStatus').textContent = value;
  $('saveStatus').classList.toggle('error', state === 'error');
}

function setPage(next) {
  page = next;
  const editorSelected = next === 'editor';
  $('tabEditor').setAttribute('aria-selected', String(editorSelected));
  $('tabSaved').setAttribute('aria-selected', String(!editorSelected));
  $('tabEditor').tabIndex = editorSelected ? 0 : -1;
  $('tabSaved').tabIndex = editorSelected ? -1 : 0;
  $('editorPanel').hidden = !editorSelected;
  $('savedPanel').hidden = editorSelected;
  $('actionBar').hidden = !editorSelected;
  $('mainScroll').scrollTop = 0;
  closeFontDropdown();
  if (next === 'saved') {
    renderSaved();
    updateStorageUsage();
  } else {
    updateButtonState();
  }
}

/* ─── Custom Font Dropdown & Filtering ─────────────────────── */

function closeFontDropdown() {
  fontDropdownOpen = false;
  $('fontDropdownList').hidden = true;
  $('fontDropdownTrigger').setAttribute('aria-expanded', 'false');
}

function openFontDropdown() {
  fontDropdownOpen = true;
  renderFontDropdown();
  $('fontDropdownList').hidden = false;
  $('fontDropdownTrigger').setAttribute('aria-expanded', 'true');
}

function toggleFontDropdown() {
  if (fontDropdownOpen) closeFontDropdown();
  else openFontDropdown();
}

function getAvailableFonts() {
  const map = new Map();
  for (const name of CT.FALLBACK_FONTS) {
    map.set(name.toLowerCase(), { value: name, label: name });
  }
  for (const font of catalog) {
    const id = font.fontId;
    const label = font.displayName || id;
    map.set(id.toLowerCase(), { value: id, label });
  }
  if (draft.font && !map.has(draft.font.toLowerCase())) {
    map.set(draft.font.toLowerCase(), { value: draft.font, label: draft.font });
  }
  return [...map.values()];
}

function renderFontDropdown() {
  const list = $('fontDropdownList');
  list.replaceChildren();

  const search = $('fontSearch').value.trim().toLowerCase();
  let filtered = getAvailableFonts();

  // Search filter
  if (search) {
    filtered = filtered.filter(
      (f) =>
        f.label.toLowerCase().includes(search) ||
        f.value.toLowerCase().includes(search)
    );
  }

  // Sort helper: favorites first, then alphabetical
  const isFav = (f) => favoriteFonts.includes(f.value);
  const isRecent = (f) => recentFonts.includes(f.value);

  // If no search: render Favorites, Recents, and All Groups
  if (!search) {
    const favItems = filtered.filter(isFav);
    const recentItems = filtered.filter((f) => !isFav(f) && isRecent(f));
    const otherItems = filtered.filter((f) => !isFav(f) && !isRecent(f));

    otherItems.sort((a, b) => a.label.localeCompare(b.label));

    if (favItems.length > 0) {
      list.appendChild(createGroupHeader('Favorites'));
      favItems.forEach((f) => list.appendChild(createFontItem(f)));
    }
    if (recentItems.length > 0) {
      list.appendChild(createGroupHeader('Recent'));
      recentItems.forEach((f) => list.appendChild(createFontItem(f)));
    }
    if (otherItems.length > 0) {
      list.appendChild(createGroupHeader('All Fonts'));
      otherItems.forEach((f) => list.appendChild(createFontItem(f)));
    }
  } else {
    // Filtered / searching view: favorites at top, then alphabetical
    filtered.sort((a, b) => {
      const aFav = isFav(a);
      const bFav = isFav(b);
      if (aFav && !bFav) return -1;
      if (!aFav && bFav) return 1;
      return a.label.localeCompare(b.label);
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'font-dropdown-item';
      empty.style.color = 'var(--muted)';
      empty.textContent = 'No matching fonts';
      list.appendChild(empty);
      return;
    }

    filtered.forEach((f) => list.appendChild(createFontItem(f)));
  }
}

function createGroupHeader(title) {
  const header = document.createElement('div');
  header.className = 'font-dropdown-group-header';
  header.textContent = title;
  return header;
}

function createFontItem(fontObj) {
  const item = document.createElement('div');
  item.className = 'font-dropdown-item';
  if (fontObj.value.toLowerCase() === draft.font.toLowerCase()) {
    item.classList.add('active');
  }
  item.setAttribute('role', 'option');

  const nameSpan = document.createElement('span');
  nameSpan.className = 'font-dropdown-item-name';
  nameSpan.textContent = fontObj.label;
  nameSpan.style.fontFamily = `${JSON.stringify(fontObj.value)}, Arial, sans-serif`;

  const starBtn = document.createElement('button');
  starBtn.type = 'button';
  starBtn.className = 'fav-star';
  const favorited = favoriteFonts.includes(fontObj.value);
  if (favorited) starBtn.classList.add('favorited');
  starBtn.textContent = favorited ? '★' : '☆';
  starBtn.title = favorited ? 'Remove from favorites' : 'Add to favorites';
  starBtn.setAttribute('aria-label', `${starBtn.title} ${fontObj.label}`);

  starBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(fontObj.value);
  });

  item.appendChild(nameSpan);
  item.appendChild(starBtn);

  item.addEventListener('click', () => {
    selectFont(fontObj.value);
    closeFontDropdown();
  });

  return item;
}

function selectFont(fontName) {
  $('fontDropdownTrigger').textContent = fontName;
  updateDraft({ font: fontName });
}

function toggleFavorite(fontName) {
  const index = favoriteFonts.indexOf(fontName);
  if (index >= 0) {
    favoriteFonts.splice(index, 1);
  } else {
    favoriteFonts.push(fontName);
  }
  renderFontDropdown();
  queueSave();
}

function addRecentFont(fontName) {
  if (!fontName) return;
  recentFonts = [fontName, ...recentFonts.filter((f) => f !== fontName)].slice(0, 10);
}

/* ─── Preview & State Badging ─────────────────────────────── */

function updatePreview() {
  const font = CT.safeFont(draft.font) || CT.DEFAULTS.font;
  $('previewFamily').textContent = font;
  $('previewFamily').title = font;
  $('fontDropdownTrigger').textContent = font;
  $('preview').style.fontFamily = `${JSON.stringify(font)}, Arial, sans-serif`;
  $('preview').style.letterSpacing = `${draft.spacing}px`;
  $('preview').style.fontWeight = draft.weight === 'default' ? 'normal' : String(draft.weight);
  $('preview').style.setProperty('--preview-scale', draft.size / 100);
  $('sizeValue').textContent = `${draft.size}%`;
  $('spacingValue').textContent = `${draft.spacing} px`;

  if (livePreviewActive) {
    sendLivePreview(draft);
  }
}

function sendLivePreview(config) {
  if (!activeTabId || editingHost !== activeHost) return;
  try {
    chrome.tabs.sendMessage(
      activeTabId,
      { type: 'coral.type-preview', config },
      () => {
        if (chrome.runtime.lastError) {
          /* tab may not have content script */
        }
      }
    );
  } catch { /* ignore */ }
}

function renderStateBadge() {
  const entry = sites[editingHost];
  const state = $('siteState');
  state.textContent = !entry ? 'Original typography' : entry.enabled ? 'Active' : 'Paused';
  state.classList.toggle('active', entry?.enabled === true);
}

function updateButtonState() {
  const dirty = isDirty();
  $('applyChanges').disabled = !editingHost || !dirty || applying;
  $('reset').disabled = !editingHost || applying || (!sites[editingHost] && !valuesChanged());
  $('reloadPage').disabled =
    !initialized || activeTabId === undefined || editingHost !== activeHost || applying || reloading;
  $('undo').disabled = !undoState || applying;

  if (!initialized) return;
  if (!editingHost) {
    setStatus('');
    return;
  }
  if (applying) {
    $('applyText').textContent = 'Applying…';
    setStatus('Saving settings…');
  } else {
    $('applyText').textContent = 'Apply changes';
    if (dirty) setStatus(!sites[editingHost] && !valuesChanged() ? 'Ready to apply' : 'Unsaved changes');
    else setStatus(sites[editingHost]?.enabled ? 'Changes applied' : 'Custom typography is paused');
  }
}

function renderEditor() {
  const hasHost = !!editingHost;
  const editingSavedSite = hasHost && editingHost !== activeHost;
  $('siteContext').textContent = editingSavedSite ? 'Saved website' : 'Current website';
  $('siteContext').hidden = !editingSavedSite;
  $('editingHost').textContent = editingHost || 'No website selected';
  $('backToCurrent').hidden = !activeHost || !editingSavedSite;
  $('unsupported').hidden = hasHost;
  $('editorFields').hidden = !hasHost;
  $('siteState').hidden = !hasHost;
  if ($('switchesCard')) $('switchesCard').hidden = !hasHost;
  $('enableSwitch').hidden = !hasHost;
  $('livePreviewRow').hidden = !hasHost || editingSavedSite;
  renderStateBadge();

  if (hasHost) {
    baseline = cloneConfig(editingHost);
    draft = { ...baseline };
    $('enabled').checked = draft.enabled;
    $('weight').value = draft.weight;
    $('size').value = draft.size;
    $('spacing').value = draft.spacing;
    $('selectorInput').value = draft.selector || '';
    $('custom').value = '';
    $('fontSearch').value = '';
    $('fontDropdownTrigger').textContent = draft.font;
    updatePreview();
  }
  updateButtonState();
}

function updateDraft(patch) {
  draft = CT.normalizedSite({ ...draft, ...patch });
  $('enabled').checked = draft.enabled;
  $('size').value = draft.size;
  $('spacing').value = draft.spacing;
  $('weight').value = draft.weight;
  updatePreview();
  updateButtonState();
}

function updateNavCount() {
  $('navCount').textContent = Object.keys(sites).length;
}

/* ─── Apply, Undo & Reset ──────────────────────────────────── */

async function applyChanges() {
  if (!editingHost || !isDirty() || applying) return;
  const host = editingHost;
  const previous = sites[host] ? structuredClone(sites[host]) : null;

  // Save undo snapshot
  undoState = { host, config: previous };

  const next = CT.normalizedSite({
    ...draft,
    updatedAt: Date.now(),
    selector: $('selectorInput').value.trim(),
  });
  applying = true;
  let errorMessage = '';
  updateButtonState();
  sites[host] = next;
  addRecentFont(next.font);

  try {
    await queueSave();
    if (host === editingHost) {
      baseline = { ...next };
      draft = { ...next };
      renderStateBadge();
      updateNavCount();
    }
  } catch (error) {
    if (previous) sites[host] = previous;
    else delete sites[host];
    console.error('[coral.type] Could not save site settings', error);
    errorMessage = 'Could not save. Please try again.';
  } finally {
    applying = false;
    updateButtonState();
    if (errorMessage) setStatus(errorMessage, 'error');
  }
}

async function performUndo() {
  if (!undoState || applying) return;
  const { host, config } = undoState;
  const current = sites[host];

  applying = true;
  updateButtonState();

  if (config) {
    sites[host] = structuredClone(config);
  } else {
    delete sites[host];
  }

  try {
    await queueSave();
    undoState = null; // single-level undo consumed
    updateNavCount();
    if (editingHost === host) {
      renderEditor();
    }
    if (page === 'saved') {
      renderSaved();
    }
    setStatus('Undone last action');
  } catch (error) {
    if (current) sites[host] = current;
    console.error('[coral.type] Undo failed', error);
    setStatus('Could not undo', 'error');
  } finally {
    applying = false;
    updateButtonState();
  }
}

/* ─── Saved Websites & Bulk Actions ────────────────────────── */

function el(tag, cls = '', value) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}

function updateBulkBar() {
  const count = selectedSites.size;
  $('bulkBar').hidden = count === 0;
  $('selectAllRow').hidden = Object.keys(sites).length === 0;
  if (count === 0) {
    $('selectAll').checked = false;
    $('selectAll').indeterminate = false;
  } else if (count === Object.keys(sites).length) {
    $('selectAll').checked = true;
    $('selectAll').indeterminate = false;
  } else {
    $('selectAll').indeterminate = true;
  }
}

function renderSaved() {
  updateNavCount();
  const search = $('siteSearch').value.trim().toLowerCase();
  const entries = Object.entries(sites)
    .filter(([host]) => host.toLowerCase().includes(search))
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt || a[0].localeCompare(b[0]));

  $('savedList').replaceChildren();
  $('emptyState').hidden = entries.length > 0;
  $('emptyState').querySelector('strong').textContent = Object.keys(sites).length
    ? 'No matching websites'
    : 'No saved websites';
  $('emptyState').querySelector('p').textContent = Object.keys(sites).length
    ? 'Try another search.'
    : 'Apply a font on a site to save it here.';

  updateBulkBar();

  for (const [host, config] of entries) {
    const row = el('article', 'saved-row bulk-mode');

    // Bulk selection checkbox
    const bulkCheck = el('input', 'bulk-checkbox');
    bulkCheck.type = 'checkbox';
    bulkCheck.checked = selectedSites.has(host);
    bulkCheck.setAttribute('aria-label', `Select ${host} for bulk actions`);
    bulkCheck.addEventListener('change', () => {
      if (bulkCheck.checked) selectedSites.add(host);
      else selectedSites.delete(host);
      updateBulkBar();
    });

    const content = el('div', 'site-content');
    const domain = el('div', 'site-domain', host);
    const details = `${config.font} · ${config.size}%${config.enabled ? '' : ' · Paused'}${
      config.selector ? ' · [Targeted]' : ''
    }`;
    const font = el('div', 'site-font', details);
    content.append(domain, font);

    const wrapper = el('label', 'switch-container');
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.role = 'switch';
    checkbox.dataset.host = host;
    checkbox.checked = Boolean(config.enabled);
    checkbox.setAttribute('aria-label', `Enable custom typography on ${host}`);
    const track = el('span', 'switch-track');
    track.setAttribute('aria-hidden', 'true');
    checkbox.addEventListener('change', async () => {
      const old = sites[host];
      sites[host] = { ...old, enabled: checkbox.checked, updatedAt: Date.now() };
      try {
        await queueSave();
      } catch (error) {
        sites[host] = old;
        alert('Could not save these settings.');
      }
      renderSaved();
    });
    wrapper.append(checkbox, track);

    const actions = el('div', 'site-actions');
    const edit = el('button', 'link-button', 'Edit');
    edit.type = 'button';
    edit.setAttribute('aria-label', `Edit settings for ${host}`);
    edit.addEventListener('click', () => {
      editingHost = host;
      renderEditor();
      setPage('editor');
      $('tabEditor').focus();
    });

    const remove = el('button', 'link-button remove', 'Remove');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Remove settings for ${host}`);
    remove.addEventListener('click', async () => {
      if (!confirm(`Remove all custom typography for ${host}?`)) return;
      undoState = { host, config: structuredClone(sites[host]) };
      delete sites[host];
      selectedSites.delete(host);
      try {
        await queueSave();
      } catch (error) {
        sites[host] = undoState.config;
        alert('Could not delete these settings.');
      }
      renderSaved();
      updateStorageUsage();
    });
    actions.append(edit, remove);

    row.append(bulkCheck, content, wrapper, actions);
    $('savedList').append(row);
  }
}

/* ─── Bulk Action Handlers ─────────────────────────────────── */

async function bulkToggle(enable) {
  if (selectedSites.size === 0) return;
  for (const host of selectedSites) {
    if (sites[host]) {
      sites[host] = { ...sites[host], enabled: enable, updatedAt: Date.now() };
    }
  }
  await queueSave();
  renderSaved();
}

async function bulkDelete() {
  const count = selectedSites.size;
  if (count === 0) return;
  if (!confirm(`Delete custom typography settings for ${count} selected website${count > 1 ? 's' : ''}?`)) {
    return;
  }
  for (const host of selectedSites) {
    delete sites[host];
  }
  selectedSites.clear();
  await queueSave();
  renderSaved();
  updateStorageUsage();
}

/* ─── Storage Usage Indicator ──────────────────────────────── */

async function updateStorageUsage() {
  if (!chrome.storage?.local?.getBytesInUse) return;
  try {
    const bytes = await chrome.storage.local.getBytesInUse();
    const kb = (bytes / 1024).toFixed(1);
    $('storageUsage').textContent = `Storage: ${kb} KB used`;
  } catch {
    $('storageUsage').textContent = '';
  }
}

/* ─── Font Loading ─────────────────────────────────────────── */

async function listInstalledFonts() {
  const api = chrome.fontSettings?.getFontList;
  if (typeof api !== 'function') {
    $('fontStatus').textContent = 'Use manual entry for installed fonts.';
    return;
  }
  try {
    const result = await new Promise((resolve) => {
      try {
        const p = api.call(chrome.fontSettings, (items) => resolve(items));
        if (p && typeof p.then === 'function') p.then(resolve).catch(() => resolve([]));
      } catch {
        resolve([]);
      }
    });
    catalog = Array.isArray(result)
      ? result.filter((x) => typeof x.fontId === 'string' && x.fontId.trim())
      : [];
    $('fontStatus').textContent = catalog.length
      ? `${catalog.length} installed font families`
      : 'Use manual entry for installed fonts.';
    renderFontDropdown();
  } catch {
    $('fontStatus').textContent = 'Use manual entry for installed fonts.';
  }
}

/* ─── Tab & Navigation Helpers ─────────────────────────────── */

function tabHostname(tab) {
  try {
    const url = new URL(tab?.url || tab?.pendingUrl || '');
    return ['http:', 'https:'].includes(url.protocol) ? url.hostname.toLowerCase() : '';
  } catch {
    return '';
  }
}

async function findActiveTab() {
  try {
    let tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs.length) tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tabs[0];
  } catch {
    return undefined;
  }
}

async function reloadCurrentPage() {
  if ($('reloadPage').disabled) return;
  reloading = true;
  updateButtonState();
  let errorMessage = '';
  try {
    const tab = await chrome.tabs.get(activeTabId);
    if (!tab.active || tabHostname(tab) !== activeHost) {
      errorMessage = 'The current tab changed. Reopen coral.type to reload it.';
    } else {
      await chrome.tabs.reload(activeTabId);
    }
  } catch (error) {
    console.warn('[coral.type] Could not reload the current tab', error);
    errorMessage = 'Could not reload the page. Please try again.';
  } finally {
    reloading = false;
    updateButtonState();
    if (errorMessage) setStatus(errorMessage, 'error');
  }
}

/* ─── Backup & Restore ─────────────────────────────────────── */

function downloadSettings() {
  const payload = JSON.stringify(
    { app: 'coral.type', version: 5, exportedAt: new Date().toISOString(), sites, favoriteFonts, recentFonts },
    null,
    2
  );
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'coral.type-settings.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setImportStatus(message, isError = false) {
  const el = $('importStatus');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('error', isError);
  el.hidden = !message;
}

async function importSettingsFromText(text, byteLength) {
  const size = Number.isFinite(byteLength) ? byteLength : new Blob([text]).size;
  if (!text || !text.trim() || size > 1024 * 1024) {
    setImportStatus('Choose a JSON backup smaller than 1 MB.', true);
    return false;
  }
  // Storage quota check
  if (chrome.storage?.local?.getBytesInUse) {
    try {
      const bytes = await chrome.storage.local.getBytesInUse();
      if (bytes + size > 8 * 1024 * 1024) {
        setImportStatus('Storage is nearly full. Remove some saved websites before importing.', true);
        return false;
      }
    } catch { /* proceed */ }
  }

  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid backup');
    }
    const rawSites =
      parsed.sites && typeof parsed.sites === 'object' && !Array.isArray(parsed.sites)
        ? parsed.sites
        : parsed;
    let count = 0;
    for (const [host, config] of Object.entries(rawSites)) {
      if (!CT.validateHost(host) || !config || typeof config !== 'object' || Array.isArray(config)) continue;
      sites[host.toLowerCase()] = CT.normalizedSite(config);
      count++;
    }
    if (count === 0 && !parsed.sites) {
      throw new Error('Invalid backup');
    }
    if (Array.isArray(parsed.favoriteFonts)) {
      favoriteFonts = [...new Set([...favoriteFonts, ...parsed.favoriteFonts])];
    }
    if (Array.isArray(parsed.recentFonts)) {
      recentFonts = [...new Set([...recentFonts, ...parsed.recentFonts])].slice(0, 10);
    }
    await queueSave();
    updateNavCount();
    renderSaved();
    renderEditor();
    updateStorageUsage();
    setImportStatus(`Imported ${count} saved website${count === 1 ? '' : 's'}.`);
    return true;
  } catch {
    setImportStatus('Cannot import this JSON. Check that it is a valid coral.type backup.', true);
    return false;
  }
}

async function importSettings(file) {
  if (!file) return;
  if (file.size > 1024 * 1024) {
    setImportStatus('Choose a JSON file smaller than 1 MB.', true);
    return;
  }
  try {
    const text = await file.text();
    await importSettingsFromText(text, file.size);
  } catch {
    setImportStatus('Could not read the selected file.', true);
  }
}

/* ─── Event Listeners ──────────────────────────────────────── */

const tabList = $('tabEditor').parentElement;
tabList.addEventListener('keydown', (event) => {
  const targets = {
    ArrowLeft: page === 'editor' ? 'saved' : 'editor',
    ArrowRight: page === 'editor' ? 'saved' : 'editor',
    Home: 'editor',
    End: 'saved',
  };
  const next = targets[event.key];
  if (!Object.hasOwn(targets, event.key)) return;
  event.preventDefault();
  setPage(next);
  $(next === 'editor' ? 'tabEditor' : 'tabSaved').focus();
});

$('tabEditor').addEventListener('click', () => setPage('editor'));
$('tabSaved').addEventListener('click', () => setPage('saved'));
$('backToCurrent').addEventListener('click', () => {
  editingHost = activeHost;
  renderEditor();
  $('tabEditor').focus();
});

// Font Dropdown Trigger
$('fontDropdownTrigger').addEventListener('click', (e) => {
  e.stopPropagation();
  toggleFontDropdown();
});

// Search input
$('fontSearch').addEventListener('input', () => {
  if (!fontDropdownOpen) openFontDropdown();
  renderFontDropdown();
});

$('fontSearch').addEventListener('focus', () => {
  if (!fontDropdownOpen) openFontDropdown();
});

// Click outside to close font dropdown
document.addEventListener('click', (e) => {
  if (fontDropdownOpen && !$('fontDropdown').contains(e.target) && e.target !== $('fontSearch')) {
    closeFontDropdown();
  }
});

// Controls & Sliders
$('siteSearch').addEventListener('input', renderSaved);
$('enabled').addEventListener('change', () => updateDraft({ enabled: $('enabled').checked }));
$('weight').addEventListener('change', () => updateDraft({ weight: $('weight').value }));
$('selectorInput').addEventListener('input', () => updateDraft({ selector: $('selectorInput').value }));

for (const id of ['size', 'spacing']) {
  $(id).addEventListener('input', () => updateDraft({ [id]: Number($(id).value) }));
}

// Live preview on page
$('livePreview').addEventListener('change', () => {
  livePreviewActive = $('livePreview').checked;
  if (livePreviewActive) {
    sendLivePreview(draft);
  } else {
    sendLivePreview(null);
  }
});

// Revert preview on popup close
window.addEventListener('beforeunload', () => {
  if (livePreviewActive) {
    sendLivePreview(null);
  }
});

// Cloud Sync
$('syncToggle').addEventListener('change', async () => {
  useSync = $('syncToggle').checked;
  await queueSave();
  setStatus(useSync ? 'Device sync enabled' : 'Device sync disabled');
});

// Manual Font Entry
function useManualFont() {
  const font = CT.safeFont($('custom').value);
  if (!font) {
    $('custom').focus();
    return;
  }
  $('fontSearch').value = '';
  updateDraft({ font });
  $('custom').value = '';
  closeFontDropdown();
}
$('applyCustom').addEventListener('click', useManualFont);
$('custom').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') useManualFont();
});

// Bulk controls in Saved panel
$('selectAll').addEventListener('change', () => {
  const checked = $('selectAll').checked;
  for (const host of Object.keys(sites)) {
    if (checked) selectedSites.add(host);
    else selectedSites.delete(host);
  }
  renderSaved();
});

$('bulkEnable').addEventListener('click', () => bulkToggle(true));
$('bulkDisable').addEventListener('click', () => bulkToggle(false));
$('bulkDelete').addEventListener('click', bulkDelete);

// Actions
$('undo').addEventListener('click', performUndo);
$('applyChanges').addEventListener('click', applyChanges);
$('reloadPage').addEventListener('click', reloadCurrentPage);

$('reset').addEventListener('click', async () => {
  if (!editingHost || applying) return;
  if (!sites[editingHost]) {
    renderEditor();
    return;
  }
  if (!confirm(`Restore ${editingHost} to its original font and remove its saved settings?`)) return;

  const host = editingHost;
  undoState = { host, config: structuredClone(sites[host]) };
  delete sites[host];

  try {
    await queueSave();
    updateNavCount();
    if (editingHost === host) renderEditor();
    setStatus('Website restored to original font');
  } catch (error) {
    sites[host] = undoState.config;
    setStatus('Could not reset. Please try again.', 'error');
  }
});

const isImportTab = new URLSearchParams(location.search).get('mode') === 'import';
if (isImportTab) {
  document.documentElement.classList.add('tab-view');
}

$('exportSettings').addEventListener('click', downloadSettings);
$('importSettings').addEventListener('click', () => {
  // Opening a native file picker inside a toolbar popup dismisses the popup on macOS and Gecko browsers.
  // Open the extension in a full tab so file picking and drag-and-drop work reliably everywhere.
  if (!isImportTab && chrome.tabs?.create && chrome.runtime?.getURL) {
    chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?mode=import') });
    return;
  }
  $('importPanel').hidden = false;
  $('importFile').click();
});
$('importChooseFile').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async () => {
  const file = $('importFile').files?.[0];
  $('importFile').value = '';
  if (file) await importSettings(file);
});
$('importJsonApply').addEventListener('click', async () => {
  const text = $('importJsonText').value;
  const ok = await importSettingsFromText(text);
  if (ok) $('importJsonText').value = '';
});
$('importDropzone').addEventListener('dragover', (event) => {
  event.preventDefault();
  $('importDropzone').classList.add('drag-over');
});
$('importDropzone').addEventListener('dragleave', () => {
  $('importDropzone').classList.remove('drag-over');
});
$('importDropzone').addEventListener('drop', async (event) => {
  event.preventDefault();
  $('importDropzone').classList.remove('drag-over');
  const file = event.dataTransfer?.files?.[0];
  if (file) await importSettings(file);
});

/* ─── Initialization ───────────────────────────────────────── */

(async () => {
  const { version } = chrome.runtime.getManifest();
  $('extensionVersion').textContent = `v${version.replace(/^(\d+\.\d+)\.0$/, '$1')}`;

  const tab = await findActiveTab();
  activeHost = tabHostname(tab);
  if (activeHost && Number.isInteger(tab?.id)) activeTabId = tab.id;
  editingHost = activeHost;

  const stored = await chrome.storage.local.get([
    'sites',
    'favoriteFonts',
    'recentFonts',
    'useSync',
  ]);

  favoriteFonts = Array.isArray(stored.favoriteFonts) ? stored.favoriteFonts : [];
  recentFonts = Array.isArray(stored.recentFonts) ? stored.recentFonts : [];
  useSync = Boolean(stored.useSync);
  $('syncToggle').checked = useSync;

  const raw =
    stored.sites && typeof stored.sites === 'object' && !Array.isArray(stored.sites)
      ? stored.sites
      : {};

  for (const [host, config] of Object.entries(raw)) {
    if (CT.validateHost(host) && config && typeof config === 'object' && !Array.isArray(config)) {
      sites[host.toLowerCase()] = CT.normalizedSite(config);
    }
  }

  initialized = true;
  updateNavCount();
  renderEditor();
  if (isImportTab) {
    $('importPanel').hidden = false;
    setPage('saved');
  }
  listInstalledFonts();
  updateStorageUsage();
})().catch((error) => {
  console.error('[coral.type] Could not initialize', error);
  $('editingHost').textContent = 'Unable to read settings';
  setStatus('Could not initialize coral.type', 'error');
});
