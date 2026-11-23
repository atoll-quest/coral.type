/* Cra Font Changer — content script. No remote connections or tracking. */
(() => {
  'use strict';
  if (globalThis.__craFontChangerV13) return;
  globalThis.__craFontChangerV13 = true;

  const extensionApi = globalThis.browser ?? globalThis.chrome;
  const STYLE_ID = 'cra-font-changer-v13-style';
  const HOST = location.hostname.toLowerCase();
  // Dialogs can mark a whole visible background aria-hidden. Only exclude the marked element itself.
  const EXCLUDED = ':is(svg, svg *, pre, pre *, code, code *, kbd, kbd *, samp, samp *, [class*="icon" i], [class*="icon" i] *, [class*="emoji" i], [class*="emoji" i] *, [class*="symbol" i], [class*="symbol" i] *, [class*="lucide" i], [class*="lucide" i] *, [data-icon], [data-icon] *, [aria-hidden="true"], [role="img"], [role="img"] *)';

  let running = false;
  let mainStyle = null;
  let documentObserver = null;
  let scanTimer = null;
  let cssDocument = '';
  let cssShadow = '';
  let requestId = 0;
  const shadowRoots = new Map();

  function normalizedSite(raw) {
    if (!raw || typeof raw !== 'object' || raw.enabled === false) return null;
    const font = typeof raw.font === 'string'
      ? raw.font.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120)
      : '';
    if (!font) return null;
    const spacing = Number(raw.spacing);
    const weight = ['400', '500', '600', '700'].includes(String(raw.weight))
      ? String(raw.weight)
      : '';
    // Deliberate migration guard: v1.2 changed html font-size, which altered rem layouts.
    // Ignore the previous size value unless it was deliberately set with the new v1.3 mode.
    const size = raw.sizeMode === 'safe-v3' && Number.isFinite(Number(raw.size))
      ? Math.max(90, Math.min(115, Number(raw.size)))
      : 100;
    return {
      font,
      weight,
      spacing: Number.isFinite(spacing) ? Math.max(-0.5, Math.min(2, spacing)) : 0,
      size
    };
  }

  function makeCss(config) {
    const family = `${JSON.stringify(config.font)}, sans-serif`;
    const rules = [
      `font-family: ${family} !important`,
      ...(config.spacing === 0 ? [] : [`letter-spacing: ${config.spacing}px !important`]),
      ...(config.weight ? [`font-weight: ${config.weight} !important`] : [])
    ];
    const declarations = rules.join('; ') + ';';
    // Never alter html font-size: it governs rem-based dimensions across an entire site.
    // At non-default sizes, change the base BODY font only. Explicitly sized components
    // keep their own sizing, preventing nested multiplication and zoom-driven blow-ups.
    const bodySize = config.size === 100 ? '' : `\nbody { font-size: ${config.size}% !important; }`;
    return {
      documentCss: `body, body *:not(${EXCLUDED}) { ${declarations} }${bodySize}`,
      shadowCss: `:host, :host *:not(${EXCLUDED}), *:not(${EXCLUDED}) { ${declarations} }`
    };
  }

  function ensureDocumentStyle() {
    const root = document.documentElement;
    if (!running || !root) return;
    if (!mainStyle) {
      mainStyle = document.createElement('style');
      mainStyle.id = STYLE_ID;
      mainStyle.setAttribute('data-cra-font-changer', '');
    }
    if (mainStyle.textContent !== cssDocument) mainStyle.textContent = cssDocument;
    if (!root.contains(mainStyle)) root.appendChild(mainStyle);
  }

  function ensureShadowRoot(root) {
    if (!running || !root || shadowRoots.has(root)) return;
    const style = document.createElement('style');
    style.setAttribute('data-cra-font-changer', 'shadow');
    style.textContent = cssShadow;
    root.appendChild(style);

    const observer = new MutationObserver(mutations => {
      if (!running) return;
      if (!root.contains(style)) root.appendChild(style);
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) scanSubtree(node);
        }
      }
    });
    observer.observe(root, {childList: true, subtree: true});
    shadowRoots.set(root, {style, observer});
    scanSubtree(root);
  }

  function scanSubtree(parent) {
    if (!running || !parent) return;
    if (parent.nodeType === Node.ELEMENT_NODE && parent.shadowRoot) {
      ensureShadowRoot(parent.shadowRoot);
    }
    if (typeof parent.querySelectorAll !== 'function') return;
    // This also reaches hosts created after an SPA navigation (including YouTube).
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
    documentObserver = new MutationObserver(mutations => {
      if (!running) return;
      ensureDocumentStyle();
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) scanSubtree(node);
        }
      }
    });
    documentObserver.observe(document, {childList: true, subtree: true});
    scanSubtree(document);
    // A few custom elements attach their open shadow roots after insertion.
    // A light periodic scan catches these without modifying the site's JS APIs.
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
    for (const {style, observer} of shadowRoots.values()) {
      observer.disconnect();
      style.remove();
    }
    shadowRoots.clear();
  }

  function apply(raw) {
    const config = normalizedSite(raw);
    if (!config) { stop(); return; }
    const styles = makeCss(config);
    cssDocument = styles.documentCss;
    cssShadow = styles.shadowCss;
    begin();
    ensureDocumentStyle();
    for (const {style} of shadowRoots.values()) {
      if (style.textContent !== cssShadow) style.textContent = cssShadow;
    }
  }

  async function refresh() {
    const request = ++requestId;
    try {
      const saved = await extensionApi.storage.local.get('sites');
      if (request !== requestId) return;
      const sites = saved.sites && typeof saved.sites === 'object' ? saved.sites : {};
      apply(Object.prototype.hasOwnProperty.call(sites, HOST) ? sites[HOST] : null);
    } catch (error) {
      console.warn('[Cra Font Changer] Unable to read settings', error);
      stop();
    }
  }

  extensionApi.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.sites) refresh();
  });
  refresh();
})();
