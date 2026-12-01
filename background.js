'use strict';

/* ─── Helpers ──────────────────────────────────────────────── */

/**
 * Extract hostname from a tab's URL (http/https only).
 * Returns null for non-web pages (chrome://, about:, etc.).
 */
function getHostname(tab) {
  try {
    if (!tab?.url) return null;
    const url = new URL(tab.url);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.hostname;
    }
  } catch { /* invalid URL */ }
  return null;
}

/**
 * Read the saved sites map from chrome.storage.local.
 * Returns an object keyed by hostname.
 */
async function getSites() {
  const result = await chrome.storage.local.get('sites');
  return result.sites || {};
}

/**
 * Update the action badge for a given tab based on stored config.
 *   ✓  (green)  — site has a saved & enabled customization
 *   ⏸  (gray)   — site has a saved but disabled customization
 *   "" (clear)  — no customization for this site
 */
async function updateBadge(tabId, hostname) {
  if (!hostname) {
    await chrome.action.setBadgeText({ text: '', tabId });
    return;
  }

  const sites = await getSites();
  const config = sites[hostname];

  if (!config) {
    await chrome.action.setBadgeText({ text: '', tabId });
  } else if (config.enabled === false) {
    await chrome.action.setBadgeText({ text: '⏸', tabId });
    await chrome.action.setBadgeBackgroundColor({ color: '#6b6d5e', tabId });
  } else {
    // enabled (true or undefined — treat missing as enabled)
    await chrome.action.setBadgeText({ text: '✓', tabId });
    await chrome.action.setBadgeBackgroundColor({ color: '#5a6e2a', tabId });
  }
}

/* ─── Badge listeners ──────────────────────────────────────── */

// When the user switches tabs, refresh the badge for the new tab.
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    const hostname = getHostname(tab);
    await updateBadge(tabId, hostname);
  } catch (err) {
    console.error('coral.type: badge update on tab activate failed', err);
  }
});

// When a tab finishes loading (or its URL changes), refresh the badge.
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' || changeInfo.url) {
    try {
      const hostname = getHostname(tab);
      await updateBadge(tabId, hostname);
    } catch (err) {
      console.error('coral.type: badge update on tab update failed', err);
    }
  }
});

// When stored settings change, re-evaluate the badge for the active tab.
chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName !== 'local' || !changes.sites) return;
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab) {
      const hostname = getHostname(activeTab);
      await updateBadge(activeTab.id, hostname);
    }
  } catch (err) {
    console.error('coral.type: badge update on storage change failed', err);
  }
});

/* ─── Context menu ─────────────────────────────────────────── */

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'coral.type-customize',
      title: "Customize this site's font with coral.type",
      contexts: ['page'],
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, _tab) => {
  if (info.menuItemId !== 'coral.type-customize') return;
  try {
    if (typeof chrome.action.openPopup === 'function') {
      await chrome.action.openPopup();
    } else {
      console.log('coral.type: chrome.action.openPopup() not available in this build');
    }
  } catch (err) {
    console.error('coral.type: failed to open popup from context menu', err);
  }
});

/* ─── Keyboard command handler ─────────────────────────────── */

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-font') return;
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab) return;

    const hostname = getHostname(activeTab);
    if (!hostname) return;

    const sites = await getSites();
    const config = sites[hostname];

    // No config → user needs to set up the font first; do nothing.
    if (!config) return;

    // Toggle enabled state
    config.enabled = config.enabled === false; // false → true, true/undefined → false
    sites[hostname] = config;
    await chrome.storage.local.set({ sites });

    await updateBadge(activeTab.id, hostname);
  } catch (err) {
    console.error('coral.type: toggle-font command failed', err);
  }
});
