/* coral.type — content script. No remote connections or tracking. */
(() => {
  'use strict';
  if (globalThis['__coral.type']) return;
  globalThis['__coral.type'] = true;

  const STYLE_ID = 'coral.type-style';
  const HOST = location.hostname.toLowerCase();
  // Dialogs can mark a whole visible background aria-hidden. Only exclude the marked element itself.
  const EXCLUDED =
    ':is(svg, svg *, pre, pre *, code, code *, kbd, kbd *, samp, samp *, [class*="icon" i], [class*="icon" i] *, [class*="emoji" i], [class*="emoji" i] *, [class*="symbol" i], [class*="symbol" i] *, [class*="lucide" i], [class*="lucide" i] *, [data-icon], [data-icon] *, [aria-hidden="true"], [role="img"], [role="img"] *)';

  let running = false;
  let previewMode = false;
  let mainStyle = null;
  let documentObserver = null;
  let scanTimer = null;
  let cssDocument = '';
  let cssShadow = '';
  let requestId = 0;
  const shadowRoots = new Map();

  function contentNormalize(raw) {
    if (!raw || typeof raw !== 'object' || raw.enabled === false) return null;
    const font = typeof CT !== 'undefined' && CT.safeFont ? CT.safeFont(raw.font) : String(raw.font || '').trim();
    if (!font) return null;

    const weights = typeof CT !== 'undefined' && CT.WEIGHTS ? CT.WEIGHTS : ['400', '500', '600', '700'];
    const weight = weights.includes(String(raw.weight)) ? String(raw.weight) : '';

    const clamp = typeof CT !== 'undefined' && CT.clamp ? CT.clamp : (v, min, max, d) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : d);
    const spacing = clamp(Number(raw.spacing), -0.5, 2, 0);

    const sizeMode = typeof CT !== 'undefined' && CT.SIZE_MODE ? CT.SIZE_MODE : 'safe-v3';
    const size =
      raw.sizeMode === sizeMode && Number.isFinite(Number(raw.size))
        ? Math.max(90, Math.min(115, Number(raw.size)))
        : 100;

    const selector = typeof raw.selector === 'string' ? raw.selector.trim().slice(0, 500) : '';

    return {
      font,
      weight,
      spacing,
      size,
      selector,
    };
  }

  function makeCss(config) {
    const family = `${JSON.stringify(config.font)}, sans-serif`;
    const rules = [
      `font-family: ${family} !important`,
      ...(config.spacing === 0 ? [] : [`letter-spacing: ${config.spacing}px !important`]),
      ...(config.weight ? [`font-weight: ${config.weight} !important`] : []),
    ];
    const declarations = rules.join('; ') + ';';
    const bodySize = config.size === 100 ? '' : `\nbody { font-size: ${config.size}% !important; }`;

    let baseSelector = `body, body *:not(${EXCLUDED})`;
    if (config.selector) {
      try {
        const parts = config.selector
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => `${s}:not(${EXCLUDED}), ${s} *:not(${EXCLUDED})`);
        if (parts.length > 0) {
          baseSelector = parts.join(', ');
        }
      } catch {
        baseSelector = `body, body *:not(${EXCLUDED})`;
      }
    }

    return {
      documentCss: `${baseSelector} { ${declarations} }${bodySize}`,
      shadowCss: `:host, :host *:not(${EXCLUDED}), *:not(${EXCLUDED}) { ${declarations} }`,
    };
  }

  function ensureDocumentStyle() {
    const root = document.documentElement;
    if (!running || !root) return;
    if (!mainStyle) {
      mainStyle = document.createElement('style');
      mainStyle.id = STYLE_ID;
      mainStyle.setAttribute('data-coral.type', '');
    }
    if (mainStyle.textContent !== cssDocument) mainStyle.textContent = cssDocument;
    if (!root.contains(mainStyle)) root.appendChild(mainStyle);
  }

  function ensureShadowRoot(root) {
    if (!running || !root || shadowRoots.has(root)) return;
    const style = document.createElement('style');
    style.setAttribute('data-coral.type', 'shadow');
    style.textContent = cssShadow;
    root.appendChild(style);

    const observer = new MutationObserver((mutations) => {
      if (!running) return;
      if (!root.contains(style)) root.appendChild(style);
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) scanSubtree(node);
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    shadowRoots.set(root, { style, observer });
    scanSubtree(root);
  }

  function scanSubtree(parent) {
    if (!running || !parent) return;
    if (parent.nodeType === Node.ELEMENT_NODE && parent.shadowRoot) {
      ensureShadowRoot(parent.shadowRoot);
    }
    if (typeof parent.querySelectorAll !== 'function') return;
    for (const element of parent.querySelectorAll('*')) {
      if (element.shadowRoot) ensureShadowRoot(element.shadowRoot);
    }
  }

  function pruneDetachedShadowRoots() {
    for (const [root, entry] of shadowRoots) {
      if (root.host && !root.host.isConnected) {
        entry.observer.disconnect();
        shadowRoots.delete(root);
      }
    }
  }

  function begin() {
    if (running) return;
    running = true;
    ensureDocumentStyle();
    documentObserver = new MutationObserver((mutations) => {
      if (!running) return;
      ensureDocumentStyle();
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) scanSubtree(node);
        }
      }
    });
    documentObserver.observe(document, { childList: true, subtree: true });
    scanSubtree(document);

    scanTimer = setInterval(() => {
      if (!running) return;
      ensureDocumentStyle();
      pruneDetachedShadowRoots();
      scanSubtree(document);
    }, 4000);
  }

  function stop() {
    running = false;
    if (documentObserver) documentObserver.disconnect();
    documentObserver = null;
    if (scanTimer !== null) clearInterval(scanTimer);
    scanTimer = null;
    if (mainStyle) mainStyle.remove();
    for (const { style, observer } of shadowRoots.values()) {
      observer.disconnect();
      style.remove();
    }
    shadowRoots.clear();
  }

  function apply(raw) {
    const config = contentNormalize(raw);
    if (!config) {
      stop();
      return;
    }
    const styles = makeCss(config);
    cssDocument = styles.documentCss;
    cssShadow = styles.shadowCss;
    begin();
    ensureDocumentStyle();
    for (const { style } of shadowRoots.values()) {
      if (style.textContent !== cssShadow) style.textContent = cssShadow;
    }
  }

  async function refresh() {
    if (previewMode) return;
    const request = ++requestId;
    try {
      const saved = await chrome.storage.local.get('sites');
      if (request !== requestId) return;
      const sites = saved.sites && typeof saved.sites === 'object' ? saved.sites : {};
      apply(Object.prototype.hasOwnProperty.call(sites, HOST) ? sites[HOST] : null);
    } catch (error) {
      console.warn('[coral.type] Unable to read settings', error);
      stop();
    }
  }

  // Handle live preview from popup
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'coral.type-preview') {
      if (message.config) {
        previewMode = true;
        apply(message.config);
      } else {
        previewMode = false;
        refresh();
      }
      sendResponse({ ok: true });
      return true;
    }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.sites && !previewMode) refresh();
  });

  refresh();
})();
