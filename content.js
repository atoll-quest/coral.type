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
  const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEMPLATE',
    'HEAD',
    'META',
    'LINK',
    'TITLE',
    'BASE',
    'SVG',
    'PATH',
    'IMG',
    'VIDEO',
    'AUDIO',
    'CANVAS',
    'IFRAME',
    'OBJECT',
    'EMBED',
    'BR',
    'HR',
    'WBR',
  ]);
  const FORM_TEXT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'BUTTON']);

  let running = false;
  let previewMode = false;
  let mainStyle = null;
  let documentObserver = null;
  let scanTimer = null;
  let cssDocument = '';
  let cssShadow = '';
  let currentScale = 1;
  let currentSelector = '';
  let requestId = 0;
  let scaleFrame = null;
  const shadowRoots = new Map();
  const scaledElements = new WeakMap();
  const scaledSet = new Set();
  const pendingRoots = new Set();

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
    const scale = config.size / 100;
    const rootScale = scale === 1 ? '' : `\n:root { --ct-scale: ${scale}; }`;
    const hostScale = scale === 1 ? '' : `\n:host { --ct-scale: ${scale}; }`;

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
      documentCss: `${baseSelector} { ${declarations} }${rootScale}`,
      shadowCss: `:host, :host *:not(${EXCLUDED}), *:not(${EXCLUDED}) { ${declarations} }${hostScale}`,
    };
  }

  function isScalableElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (SKIP_TAGS.has(el.tagName)) return false;
    try {
      if (el.matches(EXCLUDED)) return false;
    } catch {
      return false;
    }
    if (FORM_TEXT_TAGS.has(el.tagName)) return true;
    for (let node = el.firstChild; node; node = node.nextSibling) {
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue && node.nodeValue.trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  function findScaledAncestor(el) {
    let cur = el.parentElement;
    while (cur) {
      if (scaledElements.has(cur)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function matchesTargetSelector(el) {
    if (!currentSelector) return true;
    try {
      return Boolean(el.closest(currentSelector));
    } catch {
      return true;
    }
  }

  function collectScalableFrom(root, out) {
    if (!root) return;
    if (root === document) {
      if (!document.body) return;
      if (currentSelector) {
        try {
          for (const match of document.body.querySelectorAll(currentSelector)) {
            if (isScalableElement(match)) out.push(match);
            for (const desc of match.querySelectorAll('*')) {
              if (isScalableElement(desc)) out.push(desc);
            }
          }
          return;
        } catch {
          /* fall through to full body scan */
        }
      }
      root = document.body;
    }

    if (root.nodeType === Node.ELEMENT_NODE) {
      if (!matchesTargetSelector(root)) {
        if (currentSelector && typeof root.querySelectorAll === 'function') {
          try {
            for (const match of root.querySelectorAll(currentSelector)) {
              if (isScalableElement(match)) out.push(match);
              for (const desc of match.querySelectorAll('*')) {
                if (isScalableElement(desc)) out.push(desc);
              }
            }
          } catch { /* ignore invalid selector */ }
        }
        return;
      }
      if (isScalableElement(root)) out.push(root);
    }

    if (typeof root.querySelectorAll === 'function') {
      for (const el of root.querySelectorAll('*')) {
        if (isScalableElement(el)) out.push(el);
      }
    }
  }

  function scaleElements(elements) {
    if (!running || currentScale === 1 || !elements.length) return;
    const seen = new Set();
    const toMeasure = [];
    for (const el of elements) {
      if (!el.isConnected || scaledElements.has(el) || seen.has(el)) continue;
      seen.add(el);
      toMeasure.push(el);
    }
    if (!toMeasure.length) return;

    // Read phase: capture unscaled computed font-size before mutating styles
    const batch = [];
    for (const el of toMeasure) {
      const ancestor = findScaledAncestor(el);
      let origPx;
      if (ancestor) {
        const withScale = parseFloat(getComputedStyle(el).fontSize);
        const prevVar = ancestor.style.getPropertyValue('--ct-scale');
        const prevVarPrio = ancestor.style.getPropertyPriority('--ct-scale');
        ancestor.style.setProperty('--ct-scale', '1', 'important');
        const withoutScale = parseFloat(getComputedStyle(el).fontSize);
        if (prevVar) {
          ancestor.style.setProperty('--ct-scale', prevVar, prevVarPrio);
        } else {
          ancestor.style.removeProperty('--ct-scale');
        }
        if (!Number.isFinite(withoutScale) || withoutScale <= 0 || Math.abs(withScale - withoutScale) > 0.05) {
          continue;
        }
        origPx = withoutScale;
      } else {
        origPx = parseFloat(getComputedStyle(el).fontSize);
        if (!Number.isFinite(origPx) || origPx <= 0) continue;
      }
      batch.push({ el, origPx });
    }

    // Write phase: bind each element to its original px size multiplied by --ct-scale
    for (const { el, origPx } of batch) {
      const prevValue = el.style.getPropertyValue('font-size');
      const prevPriority = el.style.getPropertyPriority('font-size');
      scaledElements.set(el, { origPx, prevValue, prevPriority });
      scaledSet.add(el);
      el.style.setProperty('font-size', `calc(${origPx}px * var(--ct-scale, 1))`, 'important');
    }
  }

  function flushPendingScale() {
    scaleFrame = null;
    if (!running || currentScale === 1 || pendingRoots.size === 0) {
      pendingRoots.clear();
      return;
    }
    const elements = [];
    for (const root of pendingRoots) {
      collectScalableFrom(root, elements);
    }
    pendingRoots.clear();
    scaleElements(elements);
  }

  function queueScale(root) {
    if (!running || currentScale === 1 || !root) return;
    pendingRoots.add(root);
    if (scaleFrame === null) {
      scaleFrame = setTimeout(flushPendingScale, 0);
    }
  }

  function clearScaledElements() {
    if (scaleFrame !== null) {
      clearTimeout(scaleFrame);
      scaleFrame = null;
    }
    pendingRoots.clear();
    for (const el of scaledSet) {
      const saved = scaledElements.get(el);
      if (saved) {
        if (saved.prevValue) {
          el.style.setProperty('font-size', saved.prevValue, saved.prevPriority);
        } else {
          el.style.removeProperty('font-size');
        }
        scaledElements.delete(el);
      }
    }
    scaledSet.clear();
  }

  function pruneDetachedScaled() {
    for (const el of scaledSet) {
      if (!el.isConnected) {
        scaledSet.delete(el);
        scaledElements.delete(el);
      }
    }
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
          if (node.nodeType === Node.ELEMENT_NODE) {
            scanSubtree(node);
            queueScale(node);
          } else if (node.nodeType === Node.TEXT_NODE && mutation.target?.nodeType === Node.ELEMENT_NODE) {
            queueScale(mutation.target);
          }
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    shadowRoots.set(root, { style, observer });
    scanSubtree(root);
    queueScale(root);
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

  function onDomReady() {
    if (!running || currentScale === 1) return;
    queueScale(document);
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
          if (node.nodeType === Node.ELEMENT_NODE) {
            scanSubtree(node);
            queueScale(node);
          } else if (node.nodeType === Node.TEXT_NODE && mutation.target?.nodeType === Node.ELEMENT_NODE) {
            queueScale(mutation.target);
          }
        }
      }
    });
    documentObserver.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', onDomReady);
    scanSubtree(document);

    scanTimer = setInterval(() => {
      if (!running) return;
      ensureDocumentStyle();
      pruneDetachedShadowRoots();
      pruneDetachedScaled();
      scanSubtree(document);
      if (currentScale !== 1) {
        queueScale(document);
        for (const root of shadowRoots.keys()) queueScale(root);
      }
    }, 4000);
  }

  function stop() {
    running = false;
    currentScale = 1;
    currentSelector = '';
    clearScaledElements();
    document.removeEventListener('DOMContentLoaded', onDomReady);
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
    const nextScale = config.size / 100;
    const selectorChanged = config.selector !== currentSelector;
    const styles = makeCss(config);
    cssDocument = styles.documentCss;
    cssShadow = styles.shadowCss;
    currentScale = nextScale;
    currentSelector = config.selector;

    begin();
    ensureDocumentStyle();
    for (const { style } of shadowRoots.values()) {
      if (style.textContent !== cssShadow) style.textContent = cssShadow;
    }

    if (nextScale === 1 || selectorChanged) {
      clearScaledElements();
    }
    if (nextScale !== 1) {
      queueScale(document);
      for (const root of shadowRoots.keys()) queueScale(root);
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
