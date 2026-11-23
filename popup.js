/* PearType — per-website typography. Local storage schema compatible with Cra Font Changer v1.3. */
'use strict';

const extensionApi = globalThis.browser ?? globalThis.chrome;
const chromiumFontSettings = globalThis.chrome?.fontSettings;
const $ = id => document.getElementById(id);
const DEFAULTS = Object.freeze({enabled: true, font: 'Arial', size: 100, sizeMode: 'safe-v3', weight: 'default', spacing: 0});
const FALLBACK_FONTS = ['Arial', 'Helvetica Neue', 'Inter', 'Roboto', 'Georgia', 'Times New Roman', 'Verdana', 'Menlo', 'SF Pro Display', 'Open Sans', 'Atkinson Hyperlegible', 'Fira Sans', 'JetBrains Mono'];
const LOCAL_FONT_CANDIDATES = [
  ...FALLBACK_FONTS,
  'Aptos', 'Arial Black', 'Arial Narrow', 'Avenir', 'Avenir Next', 'Baskerville',
  'Calibri', 'Cambria', 'Candara', 'Cascadia Code', 'Century Gothic', 'Charter',
  'Comic Sans MS', 'Consolas', 'Courier New', 'DejaVu Sans', 'DejaVu Serif',
  'DIN Alternate', 'Fira Code', 'Franklin Gothic Medium', 'Garamond', 'Geneva',
  'Gill Sans', 'Helvetica', 'Hoefler Text', 'IBM Plex Mono', 'IBM Plex Sans',
  'Impact', 'Intern', 'Liberation Mono', 'Liberation Sans', 'Liberation Serif',
  'Lucida Console', 'Lucida Grande', 'Luminari', 'Monaco', 'Montserrat',
  'New York', 'Noto Sans', 'Noto Sans Mono', 'Noto Serif', 'Palatino', 'Poppins',
  'SF Pro Text', 'Segoe UI', 'Source Sans 3', 'Source Serif 4', 'Tahoma',
  'Trebuchet MS', 'Ubuntu', 'Ubuntu Mono'
];
const VALID_HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i;
const COMPARABLE = ['enabled', 'font', 'size', 'weight', 'spacing'];
let activeHost = '';
let activeTabId;
let editingHost = '';
let sites = {};
let catalog = [];
let page = 'editor';
let draft = {...DEFAULTS};
let baseline = {...DEFAULTS};
let initialized = false;
let applying = false;
let reloading = false;
let lastWrite = Promise.resolve();

const safeFont = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120) : '';
const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback;
function normalizedSite(value, legacy = false) {
  const v = value && typeof value === 'object' ? value : {};
  return {
    enabled: v.enabled !== false,
    font: safeFont(v.font) || DEFAULTS.font,
    // Old versions could mutate html font size. Never restore a legacy oversize value.
    size: legacy || v.sizeMode !== 'safe-v3' ? 100 : clamp(v.size, 90, 115, 100),
    sizeMode: 'safe-v3',
    weight: ['400', '500', '600', '700'].includes(String(v.weight)) ? String(v.weight) : 'default',
    spacing: Math.round(clamp(v.spacing, -0.5, 2, 0) * 4) / 4,
    updatedAt: Number.isFinite(Number(v.updatedAt)) ? Number(v.updatedAt) : 0
  };
}
function validateHost(host) { return typeof host === 'string' && VALID_HOST.test(host) && !host.includes('..'); }
function valuesChanged() { return COMPARABLE.some(key => baseline[key] !== draft[key]); }
function isDirty() { return !!editingHost && (!Object.prototype.hasOwnProperty.call(sites, editingHost) || valuesChanged()); }
function cloneConfig(host) { return normalizedSite(sites[host] || DEFAULTS); }
function queueSave() {
  const snapshot = structuredClone(sites);
  lastWrite = lastWrite.catch(() => {}).then(() => extensionApi.storage.local.set({sites: snapshot}));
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
  if (next === 'saved') renderSaved();
  else updateButtonState();
}
function fontOptions(selected, search = '') {
  const merged = new Map();
  if (chromiumFontSettings || !catalog.length) {
    for (const name of FALLBACK_FONTS) merged.set(name.toLowerCase(), {value: name, label: name});
  }
  if (!chromiumFontSettings) {
    for (const site of Object.values(sites)) {
      if (site.font) merged.set(site.font.toLowerCase(), {value: site.font, label: site.font});
    }
  }
  for (const font of catalog) merged.set(font.fontId.toLowerCase(), {value: font.fontId, label: font.displayName || font.fontId});
  if (selected && !merged.has(selected.toLowerCase())) merged.set(selected.toLowerCase(), {value: selected, label: selected});
  const needle = search.toLocaleLowerCase().trim();
  const options = [...merged.values()].filter(x => !needle || x.label.toLocaleLowerCase().includes(needle) || x.value.toLocaleLowerCase().includes(needle) || x.value === selected);
  options.sort((a, b) => (a.value === selected ? -1 : b.value === selected ? 1 : a.label.localeCompare(b.label)));
  $('font').replaceChildren(...options.map(({value, label}) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    return option;
  }));
  $('font').value = selected;
}
function updatePreview() {
  const font = safeFont(draft.font) || DEFAULTS.font;
  $('previewFamily').textContent = font;
  $('previewFamily').title = font;
  $('preview').style.fontFamily = `${JSON.stringify(font)}, Arial, sans-serif`;
  $('preview').style.letterSpacing = `${draft.spacing}px`;
  $('preview').style.fontWeight = draft.weight === 'default' ? 'normal' : String(draft.weight);
  $('preview').style.setProperty('--preview-scale', draft.size / 100);
  $('sizeValue').textContent = `${draft.size}%`;
  $('spacingValue').textContent = `${draft.spacing} px`;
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
  $('reloadPage').disabled = !initialized || activeTabId === undefined || editingHost !== activeHost || applying || reloading;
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
  $('enableSwitch').hidden = !hasHost;
  renderStateBadge();
  if (hasHost) {
    baseline = cloneConfig(editingHost);
    draft = {...baseline};
    $('enabled').checked = draft.enabled;
    $('weight').value = draft.weight;
    $('size').value = draft.size;
    $('spacing').value = draft.spacing;
    $('custom').value = '';
    $('fontSearch').value = '';
    fontOptions(draft.font);
    updatePreview();
  }
  updateButtonState();
}
function updateDraft(patch) {
  draft = normalizedSite({...draft, ...patch, sizeMode: 'safe-v3'});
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
async function applyChanges() {
  if (!editingHost || !isDirty() || applying) return;
  const host = editingHost;
  const previous = sites[host];
  const next = normalizedSite({...draft, updatedAt: Date.now(), sizeMode: 'safe-v3'});
  applying = true;
  let errorMessage = '';
  updateButtonState();
  sites[host] = next;
  try {
    await queueSave();
    // The popup is single-instance; tabs may still change while writing.
    if (host === editingHost) {
      baseline = {...next};
      draft = {...next};
      renderStateBadge();
      updateNavCount();
    }
  } catch (error) {
    if (previous) sites[host] = previous;
    else delete sites[host];
    console.error('[PearType] Could not save site settings', error);
    errorMessage = 'Could not save. Please try again.';
  } finally {
    applying = false;
    updateButtonState();
    if (errorMessage) setStatus(errorMessage, 'error');
  }
}
function el(tag, cls = '', value) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}
function renderSaved() {
  updateNavCount();
  const search = $('siteSearch').value.trim().toLowerCase();
  const entries = Object.entries(sites)
    .filter(([host]) => host.toLowerCase().includes(search))
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt || a[0].localeCompare(b[0]));
  $('savedList').replaceChildren();
  $('emptyState').hidden = entries.length > 0;
  $('emptyState').querySelector('strong').textContent = Object.keys(sites).length ? 'No matching websites' : 'No saved websites';
  $('emptyState').querySelector('p').textContent = Object.keys(sites).length ? 'Try another search.' : 'Apply a font on a site to save it here.';
  for (const [host, config] of entries) {
    const row = el('article', 'saved-row');
    const content = el('div', 'site-content');
    const domain = el('div', 'site-domain', host);
    const font = el('div', 'site-font', `${config.font} · ${config.size}%${config.enabled ? '' : ' · Paused'}`);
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
      const old = sites[host];
      delete sites[host];
      try { await queueSave(); } catch (error) { sites[host] = old; alert('Could not delete these settings.'); }
      renderSaved();
      if (page === 'saved') $('siteSearch').focus();
    });
    actions.append(edit, remove);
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
      sites[host] = {...old, enabled: checkbox.checked, updatedAt: Date.now()};
      try { await queueSave(); } catch (error) { sites[host] = old; alert('Could not save these settings.'); }
      const restoreFocus = document.activeElement === checkbox;
      renderSaved();
      if (restoreFocus) $('savedList').querySelector(`input[data-host="${CSS.escape(host)}"]`)?.focus({preventScroll: true});
    });
    wrapper.append(checkbox, track);
    row.append(content, wrapper, actions);
    $('savedList').append(row);
  }
}
async function listAccessibleFonts() {
  const probes = LOCAL_FONT_CANDIDATES.map(async name => {
    // local() resolves font face names, so check the usual names for a family's regular face.
    const names = [name, `${name} Regular`, `${name.replaceAll(' ', '')}-Regular`];
    const sources = names.map(face => `local(${JSON.stringify(face)})`).join(', ');
    await new FontFace('PearTypeFontProbe', sources).load();
    return {fontId: name, displayName: name};
  });
  const results = await Promise.allSettled(probes);
  catalog = results.filter(result => result.status === 'fulfilled').map(result => result.value);
  $('fontStatus').textContent = catalog.length
    ? `${catalog.length} common fonts found`
    : 'Suggested fonts';
  fontOptions(draft.font, $('fontSearch').value);
}

async function listInstalledFonts() {
  const api = chromiumFontSettings?.getFontList;
  if (typeof api !== 'function') {
    await listAccessibleFonts();
    return;
  }
  try {
    const result = await new Promise((resolve, reject) => {
      let settled = false;
      const done = value => { if (!settled) { settled = true; resolve(value); } };
      try {
        const response = api.call(chromiumFontSettings, items => {
          if (chrome.runtime.lastError) {
            if (!settled) { settled = true; reject(new Error(chrome.runtime.lastError.message)); }
            return;
          }
          done(items);
        });
        if (response && typeof response.then === 'function') response.then(done, reject);
      } catch (error) { reject(error); }
    });
    catalog = Array.isArray(result) ? result.filter(x => typeof x.fontId === 'string' && x.fontId.trim()) : [];
    $('fontStatus').textContent = catalog.length ? `${catalog.length} installed font families` : 'Use manual entry for installed fonts.';
    // Never reset the draft when the asynchronous font list arrives.
    fontOptions(draft.font, $('fontSearch').value);
  } catch (error) {
    $('fontStatus').textContent = 'Use manual entry for installed fonts.';
  }
}
function tabHostname(tab) {
  try {
    const url = new URL(tab?.url || tab?.pendingUrl || '');
    return ['http:', 'https:'].includes(url.protocol) ? url.hostname.toLowerCase() : '';
  } catch { return ''; }
}
async function findActiveTab() {
  try {
    let tabs = await extensionApi.tabs.query({active: true, currentWindow: true});
    if (!tabs.length) tabs = await extensionApi.tabs.query({active: true, lastFocusedWindow: true});
    return tabs[0];
  } catch { return undefined; }
}
async function reloadCurrentPage() {
  if ($('reloadPage').disabled) return;
  reloading = true;
  updateButtonState();
  let errorMessage = '';
  try {
    const tab = await extensionApi.tabs.get(activeTabId);
    if (!tab.active || tabHostname(tab) !== activeHost) {
      errorMessage = 'The current tab changed. Reopen PearType to reload it.';
    } else {
      await extensionApi.tabs.reload(activeTabId);
    }
  } catch (error) {
    console.warn('[PearType] Could not reload the current tab', error);
    errorMessage = 'Could not reload the page. Please try again.';
  } finally {
    reloading = false;
    updateButtonState();
    if (errorMessage) setStatus(errorMessage, 'error');
  }
}
function downloadSettings() {
  const payload = JSON.stringify({app: 'PearType', version: 4, exportedAt: new Date().toISOString(), sites}, null, 2);
  const url = URL.createObjectURL(new Blob([payload], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'peartype-settings.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function importSettings(file) {
  if (!file || file.size > 1024 * 1024) { alert('Choose a JSON file smaller than 1 MB.'); return; }
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== 'object' || !parsed.sites || typeof parsed.sites !== 'object' || Array.isArray(parsed.sites)) throw new Error('Invalid backup');
    let count = 0;
    for (const [host, config] of Object.entries(parsed.sites)) {
      if (!validateHost(host) || !config || typeof config !== 'object' || Array.isArray(config)) continue;
      sites[host.toLowerCase()] = normalizedSite(config);
      count++;
    }
    await queueSave();
    renderSaved();
    alert(`Imported ${count} saved websites.`);
  } catch (error) { alert('Cannot import this file. Check that it is a PearType or Cra Font Changer JSON backup.'); }
}

const tabList = $('tabEditor').parentElement;
tabList.addEventListener('keydown', event => {
  const targets = {
    ArrowLeft: page === 'editor' ? 'saved' : 'editor',
    ArrowRight: page === 'editor' ? 'saved' : 'editor',
    Home: 'editor',
    End: 'saved'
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
$('siteSearch').addEventListener('input', renderSaved);
$('enabled').addEventListener('change', () => updateDraft({enabled: $('enabled').checked}));
$('fontSearch').addEventListener('input', () => fontOptions(draft.font, $('fontSearch').value));
$('font').addEventListener('change', () => updateDraft({font: $('font').value}));
$('weight').addEventListener('change', () => updateDraft({weight: $('weight').value}));
for (const id of ['size', 'spacing']) {
  $(id).addEventListener('input', () => updateDraft({[id]: Number($(id).value)}));
}
function useManualFont() {
  const font = safeFont($('custom').value);
  if (!font) { $('custom').focus(); return; }
  $('fontSearch').value = '';
  updateDraft({font});
  fontOptions(draft.font);
  $('custom').value = '';
}
$('applyCustom').addEventListener('click', useManualFont);
$('custom').addEventListener('keydown', event => { if (event.key === 'Enter') useManualFont(); });
$('applyChanges').addEventListener('click', applyChanges);
$('reloadPage').addEventListener('click', reloadCurrentPage);
$('reset').addEventListener('click', async () => {
  if (!editingHost || applying) return;
  if (!sites[editingHost]) { renderEditor(); return; }
  if (!confirm(`Restore ${editingHost} to its original font and remove its saved settings?`)) return;
  const host = editingHost, old = sites[host];
  delete sites[host];
  try {
    await queueSave();
    updateNavCount();
    if (editingHost === host) renderEditor();
  } catch (error) {
    sites[host] = old;
    setStatus('Could not reset. Please try again.', 'error');
  }
});
$('exportSettings').addEventListener('click', downloadSettings);
$('importSettings').addEventListener('click', () => $('importFile').click());
$('importFile').addEventListener('change', async () => { await importSettings($('importFile').files?.[0]); $('importFile').value = ''; });

if (location.protocol === 'moz-extension:') {
  const manualFont = $('manualFont');
  $('fontFields').before(manualFont);
  $('fontSearchField').hidden = true;
  manualFont.open = true;
  manualFont.classList.add('manual-font-first');
  manualFont.querySelector('summary').hidden = true;
  $('manualFontLabel').hidden = false;
  $('custom').placeholder = 'e.g. Intern';
}

(async () => {
  const {version} = extensionApi.runtime.getManifest();
  $('extensionVersion').textContent = `v${version.replace(/^(\d+\.\d+)\.0$/, '$1')}`;
  const tab = await findActiveTab();
  activeHost = tabHostname(tab);
  if (activeHost && Number.isInteger(tab?.id)) activeTabId = tab.id;
  editingHost = activeHost;
  const stored = await extensionApi.storage.local.get(['sites', 'craFontChangerMigratedV13']);
  const legacy = !stored.craFontChangerMigratedV13;
  const raw = stored.sites && typeof stored.sites === 'object' && !Array.isArray(stored.sites) ? stored.sites : {};
  for (const [host, config] of Object.entries(raw)) {
    if (validateHost(host) && config && typeof config === 'object' && !Array.isArray(config)) sites[host.toLowerCase()] = normalizedSite(config, legacy);
  }
  if (legacy) await extensionApi.storage.local.set({sites, craFontChangerMigratedV13: true});
  initialized = true;
  updateNavCount();
  renderEditor();
  listInstalledFonts();
})().catch(error => {
  console.error('[PearType] Could not initialize', error);
  $('editingHost').textContent = 'Unable to read settings';
  setStatus('Could not initialize PearType', 'error');
});
