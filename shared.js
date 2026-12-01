/* coral.type — shared utilities loaded before popup.js and content.js. */
'use strict';

// eslint-disable-next-line no-unused-vars
var CT = (() => {
  const SIZE_MODE = 'safe-v3';

  const DEFAULTS = Object.freeze({
    enabled: true,
    font: 'Arial',
    size: 100,
    sizeMode: SIZE_MODE,
    weight: 'default',
    spacing: 0,
  });

  const FALLBACK_FONTS = Object.freeze([
    'Arial',
    'Helvetica Neue',
    'Inter',
    'Roboto',
    'Georgia',
    'Times New Roman',
    'Verdana',
    'Menlo',
    'SF Pro Display',
    'Open Sans',
    'Atkinson Hyperlegible',
    'Fira Sans',
    'JetBrains Mono',
  ]);

  const VALID_HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i;

  const COMPARABLE = ['enabled', 'font', 'size', 'weight', 'spacing'];

  const WEIGHTS = ['400', '500', '600', '700'];

  const CATEGORIES = Object.freeze({
    mono: Object.freeze([
      'mono',
      'code',
      'courier',
      'console',
      'menlo',
      'jetbrains',
      'fira code',
      'source code',
    ]),
    serif: Object.freeze([
      'serif',
      'times',
      'georgia',
      'garamond',
      'palatino',
      'baskerville',
      'cambria',
      'bookman',
      'charter',
    ]),
    display: Object.freeze([
      'display',
      'poster',
      'impact',
      'comic',
      'decorative',
      'handwriting',
      'script',
      'cursive',
    ]),
    sans: Object.freeze([]),
  });

  /**
   * Sanitise a font-family string: strip control characters, trim, and cap at
   * 120 characters.  Returns '' for non-string inputs.
   */
  function safeFont(value) {
    return typeof value === 'string'
      ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120)
      : '';
  }

  /**
   * Numeric clamp with an isFinite guard.  Returns `fallback` when `value`
   * cannot be converted to a finite number.
   */
  function clamp(value, min, max, fallback) {
    return Number.isFinite(Number(value))
      ? Math.max(min, Math.min(max, Number(value)))
      : fallback;
  }

  /**
   * Canonical normalisation for a per-site config object.
   *
   * Entries saved before the current size mode reset their size to 100, so an
   * oversized value from an older format is never restored.
   *
   * Includes a `selector` field for per-element CSS targeting.
   */
  function normalizedSite(value) {
    const v = value && typeof value === 'object' ? value : {};
    return {
      enabled: v.enabled !== false,
      font: safeFont(v.font) || DEFAULTS.font,
      size: v.sizeMode !== SIZE_MODE ? 100 : clamp(v.size, 90, 115, 100),
      sizeMode: SIZE_MODE,
      weight: WEIGHTS.includes(String(v.weight)) ? String(v.weight) : 'default',
      spacing: Math.round(clamp(v.spacing, -0.5, 2, 0) * 4) / 4,
      updatedAt: Number.isFinite(Number(v.updatedAt)) ? Number(v.updatedAt) : 0,
      selector: typeof v.selector === 'string' ? v.selector.trim().slice(0, 500) : '',
    };
  }

  /**
   * Validate a hostname string: must match the host pattern and must not
   * contain consecutive dots.
   */
  function validateHost(host) {
    return typeof host === 'string' && VALID_HOST.test(host) && !host.includes('..');
  }

  /**
   * Classify a font name into one of four categories: 'mono', 'serif',
   * 'display', or 'sans' (the default).
   *
   * The 'serif' category is careful not to match 'sans-serif' or 'sans serif'.
   */
  function classifyFont(fontName) {
    if (typeof fontName !== 'string' || !fontName.trim()) return 'sans';
    const lower = fontName.toLowerCase();

    // Check mono first (highest specificity keywords).
    for (const pattern of CATEGORIES.mono) {
      if (lower.includes(pattern)) return 'mono';
    }

    // Check serif, but guard against 'sans-serif' / 'sans serif'.
    for (const pattern of CATEGORIES.serif) {
      if (pattern === 'serif') {
        // Match 'serif' only when it is NOT immediately preceded by 'sans' (with
        // an optional separator).
        if (/(?<!sans[\s-]?)serif/i.test(lower)) return 'serif';
      } else if (lower.includes(pattern)) {
        return 'serif';
      }
    }

    // Check display / decorative.
    for (const pattern of CATEGORIES.display) {
      if (lower.includes(pattern)) return 'display';
    }

    return 'sans';
  }

  return Object.freeze({
    DEFAULTS,
    SIZE_MODE,
    FALLBACK_FONTS,
    VALID_HOST,
    COMPARABLE,
    WEIGHTS,
    CATEGORIES,
    safeFont,
    clamp,
    normalizedSite,
    validateHost,
    classifyFont,
  });
})();
