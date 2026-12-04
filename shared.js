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

  // Built-in OS font families (macOS, Windows, Linux) used to distinguish
  // user-installed / added fonts from pre-installed system fonts.
  const SYSTEM_FONT_EXACT = new Set([
    // macOS built-in & supplemental
    'academy engraved let', 'al bayan', 'al nile', 'al tarikh', 'american typewriter',
    'andale mono', 'apple braille', 'apple chancery', 'apple color emoji',
    'apple sd gothic neo', 'apple symbols', 'applegothic', 'applemyungjo',
    'arial', 'arial black', 'arial hebrew', 'arial hebrew scholar', 'arial narrow',
    'arial rounded mt bold', 'arial unicode ms', 'athelas', 'avenir', 'avenir next',
    'avenir next condensed', 'ayuthaya', 'baghdad', 'bangla mn', 'bangla sangam mn',
    'baskerville', 'beirut', 'big caslon', 'bodoni 72', 'bodoni 72 oldstyle',
    'bodoni 72 smallcaps', 'bodoni ornaments', 'bradley hand', 'brush script mt',
    'chalkboard', 'chalkboard se', 'chalkduster', 'charter', 'cochin',
    'comic sans ms', 'copperplate', 'corsiva hebrew', 'courier', 'courier new',
    'damascus', 'decotype naskh', 'devanagari mt', 'devanagari sangam mn', 'didot',
    'din alternate', 'din condensed', 'diwan kufi', 'diwan thuluth', 'euphemia ucas',
    'farah', 'farisi', 'futura', 'galvji', 'gb18030 bitmap', 'geeza pro', 'geneva',
    'georgia', 'gill sans', 'grantha sangam mn', 'gujarati mt', 'gujarati sangam mn',
    'gurmukhi mn', 'gurmukhi mt', 'gurmukhi sangam mn', 'heiti sc', 'heiti tc',
    'helvetica', 'helvetica neue', 'herculanum', 'hiragino maru gothic pron',
    'hiragino mincho pron', 'hiragino sans', 'hiragino sans gb', 'hoefler text',
    'impact', 'inaimathi', 'iowan old style', 'itf devanagari', 'itf devanagari marathi',
    'kailasa', 'kannada mn', 'kannada sangam mn', 'kefa', 'kefa iii', 'khmer mn',
    'khmer sangam mn', 'kohinoor bangla', 'kohinoor devanagari', 'kohinoor gujarati',
    'kohinoor telugu', 'kokonor', 'krungthep', 'kufistandardgk', 'lao mn',
    'lao sangam mn', 'lucida grande', 'luminari', 'malayalam mn', 'malayalam sangam mn',
    'marker felt', 'menlo', 'microsoft sans serif', 'mishafi', 'mishafi gold',
    'monaco', 'mshtakan', 'mukta mahee', 'muna', 'myanmar mn', 'myanmar sangam mn',
    'nadeem', 'new peninim mt', 'new york', 'noteworthy', 'noto nastaliq urdu',
    'optima', 'oriya mn', 'oriya sangam mn', 'palatino', 'papyrus', 'party let',
    'phosphate', 'pingfang hk', 'pingfang sc', 'pingfang tc', 'plantagenet cherokee',
    'pt mono', 'pt sans', 'pt sans caption', 'pt sans narrow', 'pt serif',
    'pt serif caption', 'raanana', 'sana', 'sathu', 'savoye let', 'seravek',
    'sf compact', 'sf mono', 'sf pro', 'sf pro display', 'sf pro rounded',
    'sf pro text', 'shree devanagari 714', 'signpainter', 'silom', 'sinhala mn',
    'sinhala sangam mn', 'skia', 'snell roundhand', 'songti sc', 'songti tc',
    'stix two math', 'stix two text', 'stsong', 'sukhumvit set', 'superclarendon',
    'symbol', 'tahoma', 'tamil mn', 'tamil sangam mn', 'telugu mn', 'telugu sangam mn',
    'thonburi', 'times', 'times new roman', 'trattatello', 'trebuchet ms', 'verdana',
    'waseem', 'webdings', 'wingdings', 'wingdings 2', 'wingdings 3', 'zapf dingbats',
    'zapfino',
    // Windows built-in
    'bahnschrift', 'calibri', 'cambria', 'cambria math', 'candara', 'cascadia code',
    'cascadia mono', 'consolas', 'constantia', 'corbel', 'ebrima', 'franklin gothic medium',
    'gabriola', 'gadugi', 'hololens mdl2 assets', 'ink free', 'javanese text',
    'leelawadee ui', 'lucida console', 'lucida sans unicode', 'malgun gothic',
    'marlett', 'meiryo', 'meiryo ui', 'microsoft himalaya', 'microsoft jhenghei',
    'microsoft jhenghei ui', 'microsoft new tai lue', 'microsoft phagspa',
    'microsoft tai le', 'microsoft uighur', 'microsoft yahei', 'microsoft yahei ui',
    'microsoft yi baiti', 'mingliu', 'mingliu-extb', 'mongolian baiti', 'ms gothic',
    'ms pgothic', 'ms ui gothic', 'mv boli', 'myanmar text', 'nirmala ui', 'nsimsun',
    'palatino linotype', 'pmingliu', 'pmingliu-extb', 'sans serif collection',
    'segoe fluent icons', 'segoe mdl2 assets', 'segoe print', 'segoe script',
    'segoe ui', 'segoe ui emoji', 'segoe ui historic', 'segoe ui symbol',
    'segoe ui variable', 'simhei', 'simsun', 'simsun-extb', 'sitka banner',
    'sitka display', 'sitka heading', 'sitka small', 'sitka subheading', 'sitka text',
    'sylfaen', 'yu gothic', 'yu gothic ui',
    // Linux built-in
    'c059', 'cantarell', 'd050000l', 'dejavu sans', 'dejavu sans condensed',
    'dejavu sans mono', 'dejavu serif', 'dejavu serif condensed', 'droid sans',
    'droid sans fallback', 'droid sans mono', 'droid serif', 'freemono', 'freesans',
    'freeserif', 'liberation mono', 'liberation sans', 'liberation sans narrow',
    'liberation serif', 'nimbus mono ps', 'nimbus roman', 'nimbus sans', 'noto mono',
    'noto sans', 'noto serif', 'p052', 'standard symbols ps', 'ubuntu', 'ubuntu condensed',
    'ubuntu mono', 'urw bookman', 'urw gothic', 'z003',
  ]);

  const SYSTEM_FONT_PREFIXES = Object.freeze([
    '.',
    'apple ',
    'hiragino ',
    'noto sans ',
    'noto serif ',
    'pingfang ',
    'segoe ',
    'sf ',
    'stix',
    'yu gothic',
  ]);

  function isSystemFont(fontName) {
    if (typeof fontName !== 'string') return true;
    const lower = fontName.trim().toLowerCase();
    if (!lower) return true;
    if (SYSTEM_FONT_EXACT.has(lower)) return true;
    return SYSTEM_FONT_PREFIXES.some((prefix) => lower.startsWith(prefix));
  }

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
    isSystemFont,
  });
})();
