/* ==========================================================================
   活字标本志 · Glyph Atlas — Core Application Logic
   Airy virtual-scrolled Specimen Grid & 16-Col Chart, Bilingual i18n,
   Tofu detection + Web Font / PDF Glyph fallback, Floating Composer Dock.
   ========================================================================== */

(function () {
  const STORAGE_KEYS = {
    THEME: "unicode17_theme",
    FAVS: "unicode17_favorites",
    FAV_TAGS: "unicode17_fav_tags",
    RECENT: "unicode17_recent",
    RECENT_BLOCKS: "unicode17_recent_blocks",
    COMPOSER: "unicode17_composer",
    INSP_OPEN: "unicode17_insp_open",
    LOUPE: "unicode17_loupe",
  };

  const THEMES = ["light", "dark", "blueprint", "sepia"];

  const SPECIAL_BADGES = {
    0x0020: "SP",
    0x00A0: "NBSP",
    0x00AD: "SHY",
    0x1680: "OGSP",
    0x2000: "NQSP",
    0x2001: "MQSP",
    0x2002: "ENSP",
    0x2003: "EMSP",
    0x2004: "3/EM",
    0x2005: "4/EM",
    0x2006: "6/EM",
    0x2007: "FSP",
    0x2008: "PSP",
    0x2009: "THSP",
    0x200A: "HSP",
    0x200B: "ZWSP",
    0x200C: "ZWNJ",
    0x200D: "ZWJ",
    0x200E: "LRM",
    0x200F: "RLM",
    0x2028: "LS",
    0x2029: "PS",
    0x202A: "LRE",
    0x202B: "RLE",
    0x202C: "PDF",
    0x202D: "LRO",
    0x202E: "RLO",
    0x202F: "NNBSP",
    0x205F: "MMSP",
    0x2060: "WJ",
    0x2066: "LRI",
    0x2067: "RLI",
    0x2068: "FSI",
    0x2069: "PDI",
    0x3000: "IDSP",
    0xFEFF: "BOM",
  };

  const state = {
    blocksMeta: null,
    blockById: new Map(),
    searchIndex: null,
    searchIndexLoading: null,
    blockCache: new Map(),
    currentView: "landing",
    sidebarMode: "cat",
    viewMode: "grid",
    cellSize: 92,
    activeSpecial: null, // 'favorites' | 'recent' | 'search' | null
    lastSearchQuery: "",
    currentBlockMeta: null,
    currentBlockData: null,
    displayItems: [],
    vRows: [],
    rowOffsets: [],
    totalHeight: 0,
    gridCols: 8,
    selectedCp: null,
    selectedEntry: null,
    inspectorOpen: true,
    inspectorFont: "default",
    inspectorTab: "copy", // 'copy' | 'meta'
    showGuides: true,
    favorites: new Set(),
    favTags: {},
    activeFavTag: "all",
    recent: [],
    recentBlocks: [],
    openSidebarGroups: new Set(["featured"]),
    openSidebarSubgroups: new Set(),
    loupeActive: false,
    inlineFilter: "",
    rawStageItems: [],
    searchHighlightTerms: [],
    pdfPage: 1,
    pdfDpi: 150,
    totalPdfPages: 3156,
    hasLocalPdfApi: false,
    fontVersion: 0,
    fontStatusKey: "",
    fontStatusParam: "",
    composerExpanded: false,
    pendingEntrance: false,
  };

  const t = (key, vars) => (window.I18n ? window.I18n.t(key, vars) : key);
  const lang = () => (window.I18n ? window.I18n.getLang() : "zh");

  // -------------------- Tofu Detector (Offscreen Canvas) --------------------
  let _tofuCanvas = null;
  let _tofuCtx = null;
  let _tofuFontVer = -1;
  let _tofuFontStr = "";
  let _tofuSignatures = [];
  const _tofuCache = new Map();

  function getActiveCellFontString() {
    const varVal = getComputedStyle(document.documentElement).getPropertyValue("--block-font-family").trim();
    const fam = varVal || `"Segoe UI Variable", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif`;
    return `18px ${fam}`;
  }

  function renderGlyphSignature(str, fontStr) {
    if (!_tofuCanvas) {
      _tofuCanvas = document.createElement("canvas");
      _tofuCanvas.width = 24;
      _tofuCanvas.height = 24;
      _tofuCtx = _tofuCanvas.getContext("2d", { willReadFrequently: true });
    }
    const ctx = _tofuCtx;
    ctx.clearRect(0, 0, 24, 24);
    ctx.font = fontStr;
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(str, 12, 12);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    let nonZero = 0;
    let sig = "";
    for (let i = 3; i < data.length; i += 4) {
      const a = data[i];
      if (a > 16) nonZero++;
      if (((i - 3) >> 2) % 3 === 0) {
        sig += a > 80 ? "1" : a > 16 ? "2" : "0";
      }
    }
    return { nonZero, sig };
  }

  function ensureTofuSentinels() {
    const fontStr = getActiveCellFontString();
    if (_tofuFontVer === state.fontVersion && _tofuFontStr === fontStr) return;
    _tofuFontVer = state.fontVersion;
    _tofuFontStr = fontStr;
    _tofuCache.clear();
    const sentinels = [0x0378, 0x1FF80, 0x10FFFE];
    _tofuSignatures = sentinels.map((scp) => renderGlyphSignature(String.fromCodePoint(scp), fontStr).sig);
  }

  function isTofuGlyph(cp) {
    if (cp === 0x2800 || cp === 0x0020 || cp === 0x00A0 || cp === 0x3000) return false;
    if (cp >= 0x2000 && cp <= 0x206F) return false;
    if (cp >= 0xFE00 && cp <= 0xFE0F) return false;
    if (cp >= 0xE0100 && cp <= 0xE01EF) return false;
    ensureTofuSentinels();
    if (_tofuCache.has(cp)) return _tofuCache.get(cp);
    const ch = safeChar(cp);
    if (!ch) {
      _tofuCache.set(cp, false);
      return false;
    }
    const { nonZero, sig } = renderGlyphSignature(ch, _tofuFontStr);
    const isTofu = nonZero === 0 || _tofuSignatures.includes(sig);
    if (_tofuCache.size > 8000) _tofuCache.clear();
    _tofuCache.set(cp, isTofu);
    return isTofu;
  }

  function buildPdfGlyphUrl(entry) {
    const blk = state.blockById.get(entry.b) || findBlockForCodepoint(entry.c) || state.currentBlockMeta;
    const p = entry.p || blk?.pStart || 2;
    const ps = blk?.pStart || p;
    const pe = blk?.pEnd || p;
    const layout = blk?.layout || "names";
    return `./api/glyph?cp=${hexCp(entry.c)}&p=${p}&ps=${ps}&pe=${pe}&layout=${encodeURIComponent(layout)}`;
  }

  // -------------------- Utilities --------------------
  function hexCp(cp) {
    return cp.toString(16).toUpperCase().padStart(4, "0");
  }

  function safeChar(cp) {
    if (cp >= 0xD800 && cp <= 0xDFFF) return "";
    try {
      return String.fromCodePoint(cp);
    } catch {
      return "";
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function blockTitleForLang(meta) {
    if (!meta) return "";
    if (lang() === "en") return meta.name;
    return meta.zh || meta.name;
  }

  function blockHeaderTitleForLang(meta) {
    if (!meta) return "";
    if (lang() === "en") return meta.name;
    return meta.zh ? `${meta.zh} · ${meta.name}` : meta.name;
  }

  function officialUnicodePdfUrl(blockId) {
    return `https://www.unicode.org/charts/PDF/U${blockId}.pdf`;
  }

  function isControlOrInvisible(cp, name = "") {
    if (cp <= 0x001F || (cp >= 0x007F && cp <= 0x009F)) return true;
    if (SPECIAL_BADGES[cp]) return true;
    if (cp >= 0xFE00 && cp <= 0xFE0F) return true;
    if (cp >= 0xE0100 && cp <= 0xE01EF) return true;
    if (name === "<control>") return true;
    return false;
  }

  function badgeLabelFor(cp, entry) {
    if (SPECIAL_BADGES[cp]) return SPECIAL_BADGES[cp];
    if (cp >= 0xFE00 && cp <= 0xFE0F) return `VS${cp - 0xFE00 + 1}`;
    if (cp >= 0xE0100 && cp <= 0xE01EF) return `VS${cp - 0xE0100 + 17}`;
    if (cp <= 0x001F) {
      const c0 = [
        "NUL","SOH","STX","ETX","EOT","ENQ","ACK","BEL",
        "BS","HT","LF","VT","FF","CR","SO","SI",
        "DLE","DC1","DC2","DC3","DC4","NAK","SYN","ETB",
        "CAN","EM","SUB","ESC","FS","GS","RS","US",
      ];
      return c0[cp];
    }
    if (cp === 0x007F) return "DEL";
    if (cp >= 0x0080 && cp <= 0x009F) return `C1:${hexCp(cp)}`;
    return entry?.n?.slice(0, 5) || hexCp(cp);
  }

  function utf8BytesHex(ch) {
    if (!ch) return "";
    const bytes = new TextEncoder().encode(ch);
    return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  }

  function cssEscape(cp) {
    return "\\" + cp.toString(16).toUpperCase();
  }

  function jsEscape(cp) {
    if (cp <= 0xFFFF) return "\\u" + cp.toString(16).toUpperCase().padStart(4, "0");
    return "\\u{" + cp.toString(16).toUpperCase() + "}";
  }

  function loadStoredState() {
    try {
      const favs = JSON.parse(localStorage.getItem(STORAGE_KEYS.FAVS) || "[]");
      state.favorites = new Set(favs.map(Number));
    } catch {}
    try {
      const tagsObj = JSON.parse(localStorage.getItem(STORAGE_KEYS.FAV_TAGS) || "{}");
      if (tagsObj && typeof tagsObj === "object") state.favTags = tagsObj;
    } catch {}
    try {
      if (localStorage.getItem(STORAGE_KEYS.LOUPE) === "1") {
        setLoupe(true, false);
      }
    } catch {}
    try {
      state.recent = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT) || "[]");
    } catch {}
    try {
      const rb = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT_BLOCKS) || "[]");
      if (Array.isArray(rb)) state.recentBlocks = rb.slice(0, 6);
    } catch {}
    try {
      const comp = localStorage.getItem(STORAGE_KEYS.COMPOSER) || "";
      const input = document.getElementById("composer-input");
      if (input) {
        input.value = comp;
        if (comp.length > 0) setComposerExpanded(true);
        updateComposerCount();
      }
    } catch {}
    try {
      const inspOpen = localStorage.getItem(STORAGE_KEYS.INSP_OPEN);
      if (inspOpen === "0") {
        setInspectorOpen(false, false);
      }
    } catch {}
  }

  function saveFavorites() {
    localStorage.setItem(STORAGE_KEYS.FAVS, JSON.stringify(Array.from(state.favorites)));
    updateQuickCounts();
  }

  function saveFavTags() {
    localStorage.setItem(STORAGE_KEYS.FAV_TAGS, JSON.stringify(state.favTags));
  }

  function getEntryTags(cp) {
    const arr = state.favTags[String(cp)];
    return Array.isArray(arr) ? arr : [];
  }

  function addEntryTag(entry, tag) {
    const clean = String(tag || "").trim().slice(0, 20);
    if (!clean || !entry) return;
    const key = String(entry.c);
    const list = getEntryTags(entry.c).slice();
    if (!list.includes(clean)) {
      list.push(clean);
      state.favTags[key] = list;
      saveFavTags();
    }
    if (!state.favorites.has(entry.c)) {
      state.favorites.add(entry.c);
      saveFavorites();
    }
  }

  function removeEntryTag(cp, tag) {
    const key = String(cp);
    const list = getEntryTags(cp).filter((x) => x !== tag);
    if (list.length) state.favTags[key] = list;
    else delete state.favTags[key];
    saveFavTags();
  }

  function getAllFavTagStats() {
    const counts = new Map();
    let untagged = 0;
    for (const cp of state.favorites) {
      const tags = getEntryTags(cp);
      if (!tags.length) untagged++;
      for (const tg of tags) {
        counts.set(tg, (counts.get(tg) || 0) + 1);
      }
    }
    return { counts, untagged };
  }

  function setLoupe(on, notify = false) {
    state.loupeActive = Boolean(on);
    document.body.classList.toggle("loupe-active", state.loupeActive);
    document.getElementById("loupe-toggle-btn")?.classList.toggle("active-chip", state.loupeActive);
    try {
      localStorage.setItem(STORAGE_KEYS.LOUPE, state.loupeActive ? "1" : "0");
    } catch {}
    if (notify) {
      showToast("", t(state.loupeActive ? "loupe_on" : "loupe_off"));
    }
  }

  function playStageTransition() {
    const bar = document.getElementById("stage-ink-bar");
    const titleEl = document.getElementById("stage-title");
    if (bar) {
      bar.classList.remove("sweeping");
      void bar.offsetWidth;
      bar.classList.add("sweeping");
    }
    if (titleEl) {
      titleEl.classList.remove("title-reveal");
      void titleEl.offsetWidth;
      titleEl.classList.add("title-reveal");
    }
  }

  function pushRecent(entry) {
    state.recent = [
      { cp: entry.c, n: entry.n, b: entry.b || state.currentBlockMeta?.id || "0000" },
      ...state.recent.filter((r) => r.cp !== entry.c),
    ].slice(0, 120);
    localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(state.recent));
    updateQuickCounts();
  }

  function pushRecentBlock(meta) {
    if (!meta || !meta.id) return;
    state.recentBlocks = [
      meta.id,
      ...state.recentBlocks.filter((id) => id !== meta.id),
    ].slice(0, 6);
    try {
      localStorage.setItem(STORAGE_KEYS.RECENT_BLOCKS, JSON.stringify(state.recentBlocks));
    } catch {}
    renderRecentBlocksBar();
  }

  function renderRecentBlocksBar() {
    const bar = document.getElementById("recent-blocks-bar");
    if (!bar || !state.blocksMeta) return;
    const valid = state.recentBlocks.map((id) => state.blockById.get(id)).filter(Boolean);
    if (!valid.length) {
      bar.classList.add("hidden");
      return;
    }
    const activeId = !state.activeSpecial ? state.currentBlockMeta?.id : null;
    bar.innerHTML =
      `<span class="recent-blocks-lbl">${escapeHtml(t("recent_blocks_label"))}</span>` +
      valid
        .map((b) => {
          const title = lang() === "en" ? b.name : (b.zh || b.name);
          const shortTitle = title.split(/[（(·]/)[0].trim();
          return `<button class="recent-block-chip ${b.id === activeId ? "active" : ""}" type="button" data-rb-id="${b.id}" title="${escapeHtml(title)}">${escapeHtml(shortTitle)}</button>`;
        })
        .join("");
    bar.classList.remove("hidden");
    bar.querySelectorAll(".recent-block-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeMobileDrawers();
        openBlock(btn.dataset.rbId);
      });
    });
  }

  function updateQuickCounts() {
    const favBadge = document.getElementById("fav-count-badge");
    const recBadge = document.getElementById("recent-count-badge");
    if (favBadge) favBadge.textContent = state.favorites.size;
    if (recBadge) recBadge.textContent = state.recent.length;

    const lFavBtn = document.getElementById("landing-fav-btn");
    const lFavCnt = document.getElementById("landing-fav-count");
    if (lFavBtn && lFavCnt) {
      lFavCnt.textContent = state.favorites.size;
      lFavBtn.classList.toggle("hidden", state.favorites.size === 0);
    }
  }

  // -------------------- Theme, Language & Tactile Feedback --------------------
  function applyTheme(theme) {
    const next = THEMES.includes(theme) ? theme : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_KEYS.THEME, next);
    const label = document.querySelector("#landing-theme-btn .theme-label");
    if (label) {
      const key = `theme_name_${next}`;
      label.setAttribute("data-i18n", key);
      label.textContent = t(key);
    }
    document.querySelectorAll(".theme-swatch-item[data-theme-choice]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.themeChoice === next);
    });
  }

  function cycleTheme(notify = true) {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    const idx = THEMES.indexOf(cur);
    const next = THEMES[(idx + 1) % THEMES.length];
    applyTheme(next);
    if (notify) showToast("", t("toast_theme_changed", { theme: t(`theme_name_${next}`) }));
  }

  let toastTimer = null;
  function showToast(charPreview, message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.innerHTML = charPreview
      ? `<span class="toast-char">${escapeHtml(charPreview)}</span><span>${escapeHtml(message)}</span>`
      : `<span>${escapeHtml(message)}</span>`;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function spawnCopyChoreography(x, y) {
    if (!x && !y) return;
    const layer = document.getElementById("ripple-layer");
    if (!layer) return;

    const outer = document.createElement("div");
    outer.className = "ink-ripple";
    outer.style.left = x + "px";
    outer.style.top = y + "px";

    const inner = document.createElement("div");
    inner.className = "ink-ripple-inner";
    inner.style.left = x + "px";
    inner.style.top = y + "px";

    const badge = document.createElement("div");
    badge.className = "copy-float-badge";
    badge.style.left = x + "px";
    badge.style.top = y - 10 + "px";
    badge.textContent = t("badge_copied");

    layer.append(outer, inner, badge);
    window.LandingCanvas?.triggerRipple?.(x, y);
    setTimeout(() => {
      outer.remove();
      inner.remove();
      badge.remove();
    }, 760);
  }

  async function copyTextWithFeedback(text, clientX = 0, clientY = 0, customMsg = null, charPreview = null) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    if (clientX || clientY) spawnCopyChoreography(clientX, clientY);
    showToast(charPreview ?? (text.length <= 4 ? text : ""), customMsg || t("toast_copied", { text }));
  }

  // -------------------- Environment & Data Loading --------------------
  function updateBlockPdfButton() {
    const label = document.getElementById("view-block-pdf-label");
    const rangeEl = document.getElementById("stage-pdf-range");
    const btn = document.getElementById("view-block-pdf-btn");
    const meta = state.currentBlockMeta;
    if (!btn || !meta) return;
    if (state.hasLocalPdfApi) {
      if (label) label.textContent = t("btn_local_pdf");
      if (rangeEl) {
        rangeEl.textContent = meta.pStart === meta.pEnd ? `p.${meta.pStart}` : `p.${meta.pStart}–${meta.pEnd}`;
        rangeEl.classList.remove("hidden");
      }
      btn.title = t("btn_local_pdf_title");
    } else {
      if (label) label.textContent = t("btn_web_pdf");
      if (rangeEl) {
        rangeEl.textContent = `U${meta.id}.pdf`;
        rangeEl.classList.remove("hidden");
      }
      btn.title = t("btn_web_pdf_title", { url: officialUnicodePdfUrl(meta.id) });
    }
  }

  async function detectLocalPdfApi() {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 1500) : null;
    try {
      const res = await fetch("./api/health", ctrl ? { signal: ctrl.signal } : undefined);
      if (res.ok) {
        const j = await res.json();
        if (j && j.ok === true) state.hasLocalPdfApi = true;
      }
    } catch {
      state.hasLocalPdfApi = false;
    } finally {
      if (timer) clearTimeout(timer);
    }
    updateBlockPdfButton();
    window.LandingCanvas?.refreshSafeGlyphPool?.();
    if (state.hasLocalPdfApi && state.displayItems.length) {
      renderVisibleRows();
    }
    if (state.selectedEntry) {
      renderInspector(state.selectedEntry);
    }
  }

  async function ensureBlocksMeta() {
    if (state.blocksMeta) return state.blocksMeta;
    const res = await fetch("./data/blocks.json");
    const data = await res.json();
    state.blocksMeta = data;
    state.totalPdfPages = data.pdfPages || 3156;
    state.blockById.clear();
    for (const b of data.blocks) {
      state.blockById.set(b.id, b);
    }
    renderRecentBlocksBar();
    return data;
  }

  async function ensureSearchIndex() {
    if (state.searchIndex) return state.searchIndex;
    if (state.searchIndexLoading) return state.searchIndexLoading;
    state.searchIndexLoading = fetch("./data/search_index.json")
      .then((r) => r.json())
      .then((arr) => {
        state.searchIndex = arr;
        return arr;
      });
    return state.searchIndexLoading;
  }

  function normalizeBlockEntries(blockJson) {
    const bid = blockJson.id;
    const layout = blockJson.layout;
    if (layout === "names") {
      return blockJson.chars.map((c) => ({ ...c, b: bid }));
    }
    if (layout === "hangul") {
      return blockJson.chars.map(([cp, p, n]) => ({ c: cp, p, n, b: bid }));
    }
    if (layout === "cjk" || layout === "tangut" || layout === "cjk_compat") {
      const prefix = layout === "tangut" ? "TANGUT IDEOGRAPH" : "CJK UNIFIED IDEOGRAPH";
      return blockJson.chars.map((row) => {
        const [cp, p, rs, src, decomp] = row;
        const entry = {
          c: cp,
          p,
          n: `${prefix}-${hexCp(cp)}`,
          b: bid,
          rs: rs || "",
          src: src || "",
        };
        if (decomp) entry.d = decomp;
        return entry;
      });
    }
    if (layout === "pua") {
      const list = [];
      for (let cp = blockJson.start; cp <= blockJson.end; cp++) {
        list.push({ c: cp, p: blockJson.pStart, n: `PRIVATE USE-${hexCp(cp)}`, b: bid });
      }
      return list;
    }
    return [];
  }

  async function loadBlockData(blockId) {
    if (state.blockCache.has(blockId)) {
      const cached = state.blockCache.get(blockId);
      state.blockCache.delete(blockId);
      state.blockCache.set(blockId, cached);
      return cached;
    }
    const res = await fetch(`./data/blocks/${blockId}.json`);
    const raw = await res.json();
    const normalized = { ...raw, entries: normalizeBlockEntries(raw) };
    state.blockCache.set(blockId, normalized);
    if (state.blockCache.size > 12) {
      const firstKey = state.blockCache.keys().next().value;
      state.blockCache.delete(firstKey);
    }
    return normalized;
  }

  function findBlockForCodepoint(cp) {
    if (!state.blocksMeta) return null;
    for (const b of state.blocksMeta.blocks) {
      if (cp >= b.start && cp <= b.end) return b;
    }
    return null;
  }

  // -------------------- Sidebar 3-Layer Navigation & Block Preview --------------------
  const CURATED_PREVIEW_GLYPHS = {
    "0000": "A", "0080": "©", "0100": "Ā", "0180": "ƀ", "0250": "ə",
    "02B0": "ʰ", "0300": "◌̃", "0370": "Ω", "0400": "Д", "0530": "Ա",
    "0590": "א", "0600": "ع", "0900": "अ", "0980": "অ", "0E00": "ก",
    "0F00": "ཀ", "1000": "က", "1100": "ᄀ", "1200": "ሀ", "1400": "ᐁ",
    "16A0": "ᚠ", "1780": "ក", "1800": "ᠠ", "2000": "※", "2070": "²",
    "20A0": "€", "2100": "№", "2150": "Ⅷ", "2190": "→", "2200": "∞",
    "2300": "⌘", "2400": "␀", "2460": "①", "2500": "┼", "2580": "▓",
    "25A0": "◈", "2600": "★", "2700": "❦", "2800": "⠿", "2E80": "⺁",
    "2F00": "龍", "2FF0": "⿰", "3000": "。", "3040": "あ", "30A0": "カ",
    "3100": "ㄅ", "31C0": "㇏", "3200": "㈜", "3300": "㎡", "3400": "㐀",
    "4DC0": "䷀", "4E00": "字", "AC00": "가", "F900": "豈", "FE00": "VS",
    "FE30": "︵", "FF00": "Ａ", "FFF0": "\uFFFD", "10330": "𐌰", "13000": "𓂀",
    "17000": "𗀀", "18B00": "𘬀", "1D100": "𝄞", "1D400": "𝐀", "1F300": "🌀",
    "1F600": "😀", "1F680": "🚀", "1F900": "🧠", "1FA70": "🫠",
  };

  function getBlockSubgroupKey(b) {
    if (!b) return null;
    const cat = b.cat;
    const n = (b.name || "").toUpperCase();
    const s = b.start;

    if (cat === "ancient_historic") {
      if (
        (s >= 0x16FE0 && s <= 0x18D8F) ||
        /TANGUT|KHITAN|NUSHU|JURCHEN|YANGXIONG|TAI XUAN|SOYOMBO|ZANABAZAR|MARSHAL|OLD UYGHUR|SOGDIAN|MANICHAEAN|OLD TURKIC|CHORASMIAN|BHAUKSUKI|KHAROSHTHI/.test(n)
      ) {
        return "sub_anc_east_silk";
      }
      if (
        (s >= 0x12000 && s <= 0x1345F) ||
        (s >= 0x14400 && s <= 0x1467F) ||
        /EGYPTIAN|CUNEIFORM|ANATOLIAN|UGARITIC|OLD PERSIAN|PHOENICIAN|ARAMAIC|PALMYRENE|NABATAEAN|HATRAN|MEROITIC|ELYMAIC|OLD SOUTH ARABIAN|OLD NORTH ARABIAN|PARTHIAN|PAHLAVI|AVESTAN|ARABIC EXTENDED-C|YEZIDI/.test(n)
      ) {
        return "sub_anc_egypt_neareast";
      }
      if (
        (s >= 0x10000 && s <= 0x107BF) ||
        /LINEAR|AEGEAN|PHAISTOS|LYCIAN|CARIAN|LYDIAN|SIDETIC|OLD ITALIC|GOTHIC|OLD PERMIC|CYPRIOT|CYPROMINOAN|CYPRO-MINOAN|OLD HUNGARIAN|ELBASAN|CAUCASIAN|VITHKUQI|TODHRI|SHAVIAN|OSMANYA|GLAGOLITIC/.test(n)
      ) {
        return "sub_anc_med_euro";
      }
      if (
        (s >= 0x11000 && s <= 0x11FFF) ||
        /BRAHMI|SHARADA|SIDDHAM|GRANTHA|MODI|TAKRI|DOGRA|KHOJKI|MULTANI|KHUDAWADI|MAHAJANI|TIRHUTA|NANDINAGARI|KAWI|MAKASAR|SOYOMBO|AHOM|BHAIKSUKI|MARCHEN|GURUNG|KIRAT|SUNUWAR|TULU|OL ONAL|GARAY|TOLONG/.test(n)
      ) {
        return "sub_anc_brahmic";
      }
      return "sub_anc_num_other";
    }

    if (cat === "middle_east_south_asia") {
      if (/ARABIC|HEBREW|SYRIAC|SAMARITAN|MANDAIC|THAANA/.test(n)) {
        return "sub_me_semitic";
      }
      if (/DEVANAGARI|BENGALI|GURMUKHI|GUJARATI|ORIYA|TAMIL|TELUGU|KANNADA|MALAYALAM|SINHALA|VEDIC|LIMBU|LEPCHA|OL CHIKI|SAURASHTRA|SYLOTI|MEETEI/.test(n)) {
        return "sub_sa_indic";
      }
      if (/THAI|LAO|TIBETAN|MYANMAR|KHMER|TAI |TAGALOG|HANUNOO|BUHID|TAGBANWA|BUGINESE|BALINESE|SUNDANESE|BATAK|JAVANESE|CHAM|KAYAH|REJANG/.test(n)) {
        return "sub_sea_island";
      }
      return "sub_af_central";
    }

    if (cat === "latin_european") {
      if (/GREEK|COPTIC/.test(n)) return "sub_lat_greek";
      if (/CYRILLIC/.test(n)) return "sub_lat_cyrillic";
      if (/LATIN|ALPHABETIC PRESENTATION/.test(n)) return "sub_lat_main";
      return "sub_lat_phonetic_other";
    }

    if (cat === "cjk_east_asia") {
      if (/HIRAGANA|KATAKANA|KANBUN/.test(n)) return "sub_cjk_jp";
      if (/HANGUL/.test(n)) return "sub_cjk_kr";
      if (/CJK UNIFIED|RADICAL|STROKE|IDEOGRAPHIC DESCRIPTION|YIJING/.test(n)) return "sub_cjk_han";
      return "sub_cjk_forms_other";
    }

    return null;
  }

  const SUBGROUP_ORDER = [
    "sub_anc_east_silk", "sub_anc_egypt_neareast", "sub_anc_med_euro", "sub_anc_brahmic", "sub_anc_num_other",
    "sub_me_semitic", "sub_sa_indic", "sub_sea_island", "sub_af_central",
    "sub_lat_main", "sub_lat_greek", "sub_lat_cyrillic", "sub_lat_phonetic_other",
    "sub_cjk_han", "sub_cjk_jp", "sub_cjk_kr", "sub_cjk_forms_other",
  ];

  function getBlockPreviewGlyph(b) {
    if (!b) return "※";
    const curated = CURATED_PREVIEW_GLYPHS[b.id];
    if (curated) {
      const cp = curated.codePointAt(0);
      if (cp <= 0x7E || curated.length > 1 || !isTofuGlyph(cp)) return curated;
    }
    const maxScan = Math.min(b.end, b.start + 24);
    for (let cp = b.start; cp <= maxScan; cp++) {
      if (cp <= 0x0020 || (cp >= 0x007F && cp <= 0x00A0)) continue;
      if (!isTofuGlyph(cp)) return safeChar(cp);
    }
    return b.id.slice(0, 2);
  }

  function renderBlockNavItemHtml(b, activeId, isEn, subTagText = "") {
    const title = blockTitleForLang(b);
    const hexRange = `${hexCp(b.start)}..${hexCp(b.end)}`;
    const subText = subTagText
      ? `${hexRange} · ${subTagText}`
      : isEn
      ? hexRange
      : `${hexRange} · ${b.name}`;
    const badge = getBlockPreviewGlyph(b);
    return `
      <button class="block-nav-item ${b.id === activeId ? "active" : ""}" type="button" data-block-id="${b.id}">
        <div class="bni-row">
          <span class="bni-glyph" aria-hidden="true">${escapeHtml(badge)}</span>
          <div class="bni-info">
            <div class="bni-top">
              <span class="bni-title">${escapeHtml(title)}</span>
              <span class="bni-count">${b.count.toLocaleString()}</span>
            </div>
            <div class="bni-sub">${escapeHtml(subText)}</div>
          </div>
        </div>
      </button>
    `;
  }

  function renderSidebarTree() {
    const container = document.getElementById("block-tree-container");
    if (!container || !state.blocksMeta) return;
    const prevScroll = container.scrollTop;
    const filter = (document.getElementById("block-filter-input")?.value || "").trim().toLowerCase();

    const activeId = !state.activeSpecial ? state.currentBlockMeta?.id : null;
    if (activeId) {
      const activeMeta = state.blockById.get(activeId);
      if (activeMeta) {
        if (state.sidebarMode === "cat") {
          state.openSidebarGroups.add(activeMeta.featured ? "featured" : activeMeta.cat);
          const subK = getBlockSubgroupKey(activeMeta);
          if (subK) state.openSidebarSubgroups.add(`${activeMeta.cat}:${subK}`);
        } else {
          state.openSidebarGroups.add(`plane-${activeMeta.plane}`);
        }
      }
    }

    const filteredBlocks = state.blocksMeta.blocks.filter((b) => {
      if (!filter) return true;
      const rangeStr = `${hexCp(b.start)}..${hexCp(b.end)}`.toLowerCase();
      const subK = getBlockSubgroupKey(b);
      const subLabel = subK ? t(subK).toLowerCase() : "";
      const catLabel = t(`cat_${b.cat}`).toLowerCase();
      return (
        b.name.toLowerCase().includes(filter) ||
        (b.zh && b.zh.toLowerCase().includes(filter)) ||
        b.id.toLowerCase().includes(filter) ||
        rangeStr.includes(filter) ||
        subLabel.includes(filter) ||
        catLabel.includes(filter)
      );
    });

    if (state.sidebarMode === "cat") {
      const groups = state.blocksMeta.categories.map((cat) => {
        const list =
          cat.id === "featured"
            ? filteredBlocks.filter((b) => b.featured)
            : filteredBlocks.filter((b) => b.cat === cat.id);
        return { key: cat.id, title: t(`cat_${cat.id}`), list };
      });
      renderSidebarGroups(container, groups, Boolean(filter), prevScroll);
    } else {
      const byPlane = new Map();
      for (const b of filteredBlocks) {
        if (!byPlane.has(b.plane)) byPlane.set(b.plane, []);
        byPlane.get(b.plane).push(b);
      }
      const groups = Array.from(byPlane.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([pl, list]) => ({
          key: `plane-${pl}`,
          title: t(`plane_${pl}`) !== `plane_${pl}` ? t(`plane_${pl}`) : `Plane ${pl}`,
          list,
        }));
      renderSidebarGroups(container, groups, Boolean(filter), prevScroll);
    }
  }

  function renderSidebarGroups(container, groups, expandAll, prevScroll = 0) {
    const activeId = !state.activeSpecial ? state.currentBlockMeta?.id : null;
    const isEn = lang() === "en";

    container.innerHTML = groups
      .filter((g) => g.list.length > 0)
      .map((g) => {
        const isOpen = expandAll || state.openSidebarGroups.has(g.key);
        const canSubgroup = state.sidebarMode === "cat" && !expandAll && g.list.length >= 24;

        let innerHtml = "";
        if (canSubgroup) {
          const buckets = new Map();
          for (const b of g.list) {
            const sk = getBlockSubgroupKey(b) || "other";
            if (!buckets.has(sk)) buckets.set(sk, []);
            buckets.get(sk).push(b);
          }
          const orderedKeys = Array.from(buckets.keys()).sort((a, b) => {
            const ia = SUBGROUP_ORDER.indexOf(a);
            const ib = SUBGROUP_ORDER.indexOf(b);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
          });
          innerHtml = orderedKeys
            .map((sk) => {
              const items = buckets.get(sk);
              const subFullKey = `${g.key}:${sk}`;
              const subOpen = state.openSidebarSubgroups.has(subFullKey) || items.some((it) => it.id === activeId);
              const label = sk === "other" ? g.title : t(sk);
              return `
                <div class="subcat-group ${subOpen ? "" : "collapsed"}" data-subgroup="${escapeHtml(subFullKey)}">
                  <button class="subcat-header" type="button">
                    <span>${escapeHtml(label)}</span>
                    <span class="cat-meta">${items.length}</span>
                  </button>
                  <div class="subcat-list">
                    ${items.map((b) => renderBlockNavItemHtml(b, activeId, isEn)).join("")}
                  </div>
                </div>
              `;
            })
            .join("");
        } else {
          innerHtml = g.list
            .map((b) => {
              const sk = expandAll ? getBlockSubgroupKey(b) : null;
              return renderBlockNavItemHtml(b, activeId, isEn, sk ? t(sk) : "");
            })
            .join("");
        }

        return `
          <div class="cat-group ${isOpen ? "" : "collapsed"}" data-group="${escapeHtml(g.key)}">
            <button class="cat-header" type="button">
              <span>${escapeHtml(g.title)}</span>
              <span class="cat-meta">${g.list.length}</span>
            </button>
            <div class="cat-list">${innerHtml}</div>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll(".cat-header").forEach((btn) => {
      btn.addEventListener("click", () => {
        const grp = btn.parentElement;
        const key = grp.dataset.group;
        const willOpen = grp.classList.contains("collapsed");
        grp.classList.toggle("collapsed", !willOpen);
        if (willOpen) state.openSidebarGroups.add(key);
        else state.openSidebarGroups.delete(key);
      });
    });

    container.querySelectorAll(".subcat-header").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sg = btn.parentElement;
        const key = sg.dataset.subgroup;
        const willOpen = sg.classList.contains("collapsed");
        sg.classList.toggle("collapsed", !willOpen);
        if (willOpen) state.openSidebarSubgroups.add(key);
        else state.openSidebarSubgroups.delete(key);
      });
    });

    container.querySelectorAll(".block-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeMobileDrawers();
        openBlock(btn.dataset.blockId);
      });
    });

    container.scrollTop = prevScroll;
  }

  function locateActiveBlockInSidebar() {
    if (!state.currentBlockMeta) return;
    const b = state.currentBlockMeta;
    const grpKey = state.sidebarMode === "cat" ? (b.featured && state.openSidebarGroups.has("featured") ? "featured" : b.cat) : `plane-${b.plane}`;
    state.openSidebarGroups.add(grpKey);
    const sk = getBlockSubgroupKey(b);
    if (sk && state.sidebarMode === "cat") state.openSidebarSubgroups.add(`${grpKey}:${sk}`);
    renderSidebarTree();
    const el = document.querySelector(`#block-tree-container .block-nav-item[data-block-id="${b.id}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function toggleCollapseAllGroups() {
    const hasAnyOpen = state.openSidebarGroups.size > 0;
    if (hasAnyOpen) {
      state.openSidebarGroups.clear();
      state.openSidebarSubgroups.clear();
    } else if (state.blocksMeta) {
      if (state.sidebarMode === "cat") {
        state.blocksMeta.categories.forEach((c) => state.openSidebarGroups.add(c.id));
      } else {
        state.blocksMeta.blocks.forEach((b) => state.openSidebarGroups.add(`plane-${b.plane}`));
      }
    }
    const input = document.getElementById("block-filter-input");
    if (input && input.value) input.value = "";
    renderSidebarTree();
  }

  // -------------------- Virtual Scroller & Stage Rendering --------------------
  function computeGridCols() {
    const viewport = document.getElementById("virtual-scroll-viewport");
    if (!viewport) return 8;
    const w = Math.max(260, viewport.clientWidth - 64);
    return Math.max(3, Math.floor((w + 10) / (state.cellSize + 10)));
  }

  function buildVirtualRows() {
    const items = state.displayItems;
    const rows = [];
    const offsets = [];
    let y = 0;

    if (state.viewMode === "chart" && !state.activeSpecial && state.currentBlockMeta && !state.inlineFilter.trim()) {
      const startRow = Math.floor(state.currentBlockMeta.start / 16) * 16;
      const endRow = Math.floor(state.currentBlockMeta.end / 16) * 16;
      const byCp = new Map(items.map((it) => [it.c, it]));
      const rowH = Math.max(66, Math.round(state.cellSize * 0.78));

      for (let base = startRow; base <= endRow; base += 16) {
        const slots = [];
        for (let col = 0; col < 16; col++) {
          const cp = base + col;
          slots.push(byCp.get(cp) || { c: cp, empty: true });
        }
        offsets.push(y);
        rows.push({ type: "chart", base, slots, height: rowH });
        y += rowH;
      }
    } else {
      const cols = computeGridCols();
      state.gridCols = cols;
      const rowH = state.cellSize + 10;
      const secH = 40;

      let curSub = null;
      let bucket = [];

      const flushBucket = () => {
        for (let i = 0; i < bucket.length; i += cols) {
          offsets.push(y);
          rows.push({ type: "cells", items: bucket.slice(i, i + cols), height: rowH });
          y += rowH;
        }
        bucket = [];
      };

      const groupBySub = !state.activeSpecial && state.currentBlockData?.layout === "names";
      for (const item of items) {
        const sub = groupBySub ? item.s || "" : "";
        if (groupBySub && sub && sub !== curSub) {
          flushBucket();
          curSub = sub;
          offsets.push(y);
          rows.push({ type: "section", title: sub, firstCp: item.c, height: secH });
          y += secH;
        }
        bucket.push(item);
      }
      flushBucket();
    }

    state.vRows = rows;
    state.rowOffsets = offsets;
    state.totalHeight = y + 84; // breathing space for floating composer dock

    const spacer = document.getElementById("virtual-spacer");
    const emptyEl = document.getElementById("empty-state");
    if (spacer) spacer.style.height = state.totalHeight + "px";
    if (emptyEl) emptyEl.classList.toggle("hidden", items.length > 0);
  }

  function renderVisibleRows() {
    const viewport = document.getElementById("virtual-scroll-viewport");
    const content = document.getElementById("virtual-content");
    if (!viewport || !content) return;

    const scrollTop = viewport.scrollTop;
    const viewH = viewport.clientHeight;
    const buffer = 280;
    const topBound = Math.max(0, scrollTop - buffer);
    const bottomBound = scrollTop + viewH + buffer;

    const rows = state.vRows;
    const offsets = state.rowOffsets;
    if (!rows.length) {
      content.innerHTML = "";
      return;
    }

    let lo = 0,
      hi = rows.length - 1,
      startIdx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (offsets[mid] + rows[mid].height >= topBound) {
        startIdx = mid;
        hi = mid - 1;
      } else {
        lo = mid + 1;
      }
    }

    let endIdx = startIdx;
    while (endIdx < rows.length && offsets[endIdx] < bottomBound) {
      endIdx++;
    }

    content.style.transform = `translateY(${offsets[startIdx]}px)`;

    if (state.pendingEntrance) {
      content.classList.remove("play-entrance");
      void content.offsetWidth;
      content.classList.add("play-entrance");
      state.pendingEntrance = false;
    } else {
      content.classList.remove("play-entrance");
    }

    const htmlParts = [];
    for (let i = startIdx; i < endIdx; i++) {
      const row = rows[i];
      const animIdx = Math.min(14, i - startIdx);
      if (row.type === "section") {
        htmlParts.push(`
          <div class="vrow-section vrow-anim" style="height:${row.height}px;--row-i:${animIdx}">
            <span>${escapeHtml(row.title)}</span>
            <span class="sec-line"></span>
            <span class="sec-count">U+${hexCp(row.firstCp)}…</span>
          </div>
        `);
      } else if (row.type === "cells") {
        htmlParts.push(`
          <div class="vrow-cells vrow-anim" style="grid-template-columns:repeat(${state.gridCols}, minmax(0, 1fr));height:${row.height}px;--row-i:${animIdx}">
            ${row.items.map((it) => renderCellHtml(it)).join("")}
          </div>
        `);
      } else if (row.type === "chart") {
        htmlParts.push(`
          <div class="vrow-chart vrow-anim" style="height:${row.height}px;--row-i:${animIdx}">
            <div class="chart-row-label">${hexCp(row.base).slice(0, -1)}x</div>
            ${row.slots.map((it) => renderCellHtml(it)).join("")}
          </div>
        `);
      }
    }
    content.innerHTML = htmlParts.join("");
  }

  function highlightMatchHtml(text, terms) {
    if (!terms || !terms.length || !text) return escapeHtml(text);
    const cleaned = terms.filter((tk) => tk && tk.length >= 2).slice(0, 6);
    if (!cleaned.length) return escapeHtml(text);
    const escapedRe = cleaned.map((tk) => tk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const re = new RegExp(`(${escapedRe.join("|")})`, "gi");
    const parts = String(text).split(re);
    return parts
      .map((part, i) => (i % 2 === 1 ? `<mark class="search-hl">${escapeHtml(part)}</mark>` : escapeHtml(part)))
      .join("");
  }

  function renderCellHtml(entry) {
    if (entry.empty) {
      return `<div class="glyph-cell empty-slot"><div class="cell-top"><span>${hexCp(entry.c)}</span></div><div class="cell-glyph-slot"></div><div class="cell-hover-name"></div></div>`;
    }
    const cp = entry.c;
    const ch = safeChar(cp);
    const isSelected = state.selectedCp === cp;
    const special = isControlOrInvisible(cp, entry.n);
    const dispName =
      entry.n === "<control>" && entry.a?.length
        ? entry.a[0]
        : entry.n || hexCp(cp);

    const hlTerms = [];
    if (state.activeSpecial === "search" && state.searchHighlightTerms.length) {
      hlTerms.push(...state.searchHighlightTerms);
    }
    if (state.inlineFilter) {
      hlTerms.push(...state.inlineFilter.split(/\s+/).filter(Boolean));
    }
    const dispNameHtml = hlTerms.length ? highlightMatchHtml(dispName, hlTerms) : escapeHtml(dispName);

    const glyphHtml = special
      ? `<span class="cell-special-badge">${escapeHtml(badgeLabelFor(cp, entry))}</span>`
      : isTofuGlyph(cp)
      ? state.hasLocalPdfApi
        ? `<img class="pdf-glyph-img" src="${buildPdfGlyphUrl(entry)}" loading="lazy" alt="${hexCp(cp)}" onerror="this.outerHTML='<span class=\\'cell-glyph\\'>${escapeHtml(ch)}</span>'" />`
        : `<div class="cell-missing-wrap"><span class="cell-glyph" style="opacity:0.55">${escapeHtml(ch)}</span><span class="cell-missing-tag">${escapeHtml(t("cell_missing"))}</span></div>`
      : `<span class="cell-glyph">${escapeHtml(ch)}</span>`;

    return `
      <div class="glyph-cell ${isSelected ? "selected" : ""}" data-cp="${cp}" title="${escapeHtml(t("cell_title_tip", { hex: hexCp(cp), name: dispName }))}">
        <div class="cell-top">
          <span>${hexCp(cp)}</span>
          <button class="cell-add-btn" type="button" data-add-cp="${cp}" title="${escapeHtml(t("cell_add_title"))}">+</button>
        </div>
        <div class="cell-glyph-slot">${glyphHtml}</div>
        <div class="cell-hover-name">${dispNameHtml}</div>
      </div>
    `;
  }

  function rerenderStage(withEntrance = false) {
    document.documentElement.style.setProperty("--cell-size", state.cellSize + "px");
    const ruler = document.getElementById("chart-col-ruler");
    const showRuler = state.viewMode === "chart" && !state.activeSpecial && state.currentBlockMeta && !state.inlineFilter.trim();
    if (ruler) ruler.classList.toggle("hidden", !showRuler);
    if (withEntrance) state.pendingEntrance = true;
    buildVirtualRows();
    renderVisibleRows();
  }

  // -------------------- Open Block / Special Views --------------------
  function renderStageHeaderForBlock(meta) {
    document.getElementById("stage-eyebrow").textContent =
      `PLANE ${String(meta.plane).padStart(2, "0")} · U+${hexCp(meta.start)}..U+${hexCp(meta.end)}`;
    document.getElementById("stage-title").textContent = blockHeaderTitleForLang(meta);
    const pRange = meta.pStart === meta.pEnd ? String(meta.pStart) : `${meta.pStart}–${meta.pEnd}`;
    const baseSub = t("stage_subtitle", { count: meta.count.toLocaleString(), pRange });
    const subEl = document.getElementById("stage-subtitle");
    const fontPillText = state.fontStatusKey ? t(state.fontStatusKey, { f: state.fontStatusParam }) : "";
    subEl.innerHTML = `<span>${escapeHtml(baseSub)}</span><span id="font-status-pill" class="font-status-pill ${fontPillText ? "" : "hidden"}">${escapeHtml(fontPillText)}</span><span id="stage-filter-count-pill" class="font-status-pill hidden"></span>`;
    updateBlockPdfButton();
  }

  async function openBlock(blockId, targetCp = null) {
    await ensureBlocksMeta();
    const meta = state.blockById.get(blockId);
    if (!meta) return;

    state.activeSpecial = null;
    state.currentBlockMeta = meta;
    state.fontStatusKey = "";
    state.fontStatusParam = "";
    state.searchHighlightTerms = [];
    resetInlineStageFilter();
    updateQuickLinkActive();
    document.getElementById("fav-toolbar")?.classList.add("hidden");

    const data = await loadBlockData(blockId);
    state.currentBlockData = data;
    state.rawStageItems = data.entries;
    state.displayItems = data.entries;

    renderStageHeaderForBlock(meta);
    playStageTransition();
    pushRecentBlock(meta);
    document.getElementById("view-block-pdf-btn").classList.remove("hidden");
    document.getElementById("search-banner").classList.add("hidden");

    const requestedBlockId = meta.id;
    window.UnicodeFonts?.ensureBlockFonts(
      meta,
      (statusText) => {
        if (state.currentBlockMeta?.id !== requestedBlockId) return;
        const pill = document.getElementById("font-status-pill");
        if (!pill) return;
        if (statusText) {
          // Parse status kind from fonts.js prefix to localize cleanly
          const fam = statusText.split("：")[1] || statusText;
          if (statusText.includes("正在")) {
            state.fontStatusKey = "font_loading";
          } else if (statusText.includes("启用")) {
            state.fontStatusKey = "font_enabled";
          } else {
            state.fontStatusKey = "font_ready";
          }
          state.fontStatusParam = fam.replace("…", "");
          pill.textContent = t(state.fontStatusKey, { f: state.fontStatusParam });
          pill.classList.remove("hidden");
        } else {
          state.fontStatusKey = "";
          pill.classList.add("hidden");
        }
      },
      () => {
        if (state.currentBlockMeta?.id !== requestedBlockId) return;
        state.fontVersion++;
        _tofuCache.clear();
        renderVisibleRows();
        if (state.selectedEntry) renderInspector(state.selectedEntry);
      }
    );

    const pillsEl = document.getElementById("subhead-pills");
    if (data.layout === "names") {
      const seenSubs = [];
      const seenSet = new Set();
      for (const it of data.entries) {
        if (it.s && !seenSet.has(it.s)) {
          seenSet.add(it.s);
          seenSubs.push({ title: it.s, cp: it.c });
        }
      }
      if (seenSubs.length > 1) {
        pillsEl.innerHTML = seenSubs
          .slice(0, 24)
          .map((s) => `<button class="subhead-pill" type="button" data-jump-cp="${s.cp}">${escapeHtml(s.title)}</button>`)
          .join("");
        pillsEl.classList.remove("hidden");
        pillsEl.querySelectorAll(".subhead-pill").forEach((btn) => {
          btn.addEventListener("click", () => scrollToCodepoint(Number(btn.dataset.jumpCp)));
        });
      } else {
        pillsEl.classList.add("hidden");
      }
    } else {
      pillsEl.classList.add("hidden");
    }

    renderSidebarTree();
    rerenderStage(true);
    syncUrlHash(targetCp !== null ? `u/${hexCp(targetCp)}` : `block/${meta.id}`);

    const viewport = document.getElementById("virtual-scroll-viewport");
    if (targetCp !== null) {
      const hit = data.entries.find((e) => e.c === targetCp);
      if (hit) {
        selectEntry(hit);
        scrollToCodepoint(targetCp);
      } else if (viewport) {
        viewport.scrollTop = 0;
      }
    } else {
      if (viewport) viewport.scrollTop = 0;
      if (data.entries.length > 0) selectEntry(data.entries[0]);
    }
  }

  function scrollToCodepoint(cp) {
    const viewport = document.getElementById("virtual-scroll-viewport");
    if (!viewport) return;
    for (let i = 0; i < state.vRows.length; i++) {
      const r = state.vRows[i];
      if (r.type === "cells" && r.items.some((it) => it.c === cp)) {
        viewport.scrollTo({ top: Math.max(0, state.rowOffsets[i] - 48), behavior: "smooth" });
        return;
      }
      if (r.type === "chart" && cp >= r.base && cp < r.base + 16) {
        viewport.scrollTo({ top: Math.max(0, state.rowOffsets[i] - 48), behavior: "smooth" });
        return;
      }
    }
  }

  function updateQuickLinkActive() {
    document.querySelectorAll(".quick-nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.special === state.activeSpecial);
    });
  }

  function resetInlineStageFilter() {
    state.inlineFilter = "";
    const inp = document.getElementById("stage-inline-filter");
    const clr = document.getElementById("stage-filter-clear");
    if (inp) inp.value = "";
    if (clr) clr.classList.add("hidden");
  }

  function applyInlineStageFilter() {
    const q = state.inlineFilter.trim();
    const qUp = q.toUpperCase();
    const baseItems = state.rawStageItems || [];
    let list = baseItems;

    if (state.activeSpecial === "favorites" && state.activeFavTag !== "all") {
      list = list.filter((it) => {
        const tags = getEntryTags(it.c);
        if (state.activeFavTag === "__untagged__") return tags.length === 0;
        return tags.includes(state.activeFavTag);
      });
    }

    if (qUp) {
      const hexClean = qUp.replace(/^U\+/i, "");
      list = list.filter((it) => {
        const hex = hexCp(it.c);
        if (hex.includes(hexClean)) return true;
        if ((it.n || "").toUpperCase().includes(qUp)) return true;
        if ((it.s || "").toUpperCase().includes(qUp)) return true;
        if (it.a && it.a.some((al) => al.toUpperCase().includes(qUp))) return true;
        return safeChar(it.c) === q;
      });
    }

    state.displayItems = list;
    const fPill = document.getElementById("stage-filter-count-pill");
    if (fPill) {
      if (qUp) {
        fPill.textContent = t("stage_filter_count", { count: list.length, total: baseItems.length });
        fPill.classList.remove("hidden");
      } else {
        fPill.classList.add("hidden");
      }
    }
    rerenderStage(false);
    const vp = document.getElementById("virtual-scroll-viewport");
    if (vp) vp.scrollTop = 0;
  }

  function renderFavoritesToolbar() {
    const bar = document.getElementById("fav-toolbar");
    if (!bar) return;
    if (state.activeSpecial !== "favorites") {
      bar.classList.add("hidden");
      return;
    }
    const { counts, untagged } = getAllFavTagStats();
    const total = state.favorites.size;
    if (state.activeFavTag !== "all" && state.activeFavTag !== "__untagged__" && !counts.has(state.activeFavTag)) {
      state.activeFavTag = "all";
    }

    const pills = [
      `<button class="fav-tag-pill ${state.activeFavTag === "all" ? "active" : ""}" type="button" data-fav-tag="all">${escapeHtml(t("fav_all_tags", { n: total }))}</button>`,
    ];
    for (const [tag, cnt] of Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
      pills.push(
        `<button class="fav-tag-pill ${state.activeFavTag === tag ? "active" : ""}" type="button" data-fav-tag="${escapeHtml(tag)}">${escapeHtml(tag)} (${cnt})</button>`
      );
    }
    if (counts.size > 0 && untagged > 0) {
      pills.push(
        `<button class="fav-tag-pill ${state.activeFavTag === "__untagged__" ? "active" : ""}" type="button" data-fav-tag="__untagged__">${escapeHtml(t("fav_untagged"))} (${untagged})</button>`
      );
    }

    bar.innerHTML = `
      <div class="fav-tag-pills">${pills.join("")}</div>
      <div class="fav-io-actions">
        <button class="outline-chip-btn sm" type="button" id="fav-export-json-btn">${escapeHtml(t("fav_export_json"))}</button>
        <button class="outline-chip-btn sm" type="button" id="fav-import-json-btn">${escapeHtml(t("fav_import_json"))}</button>
        <input id="fav-import-file" type="file" accept=".json,application/json" class="hidden" />
      </div>
    `;
    bar.classList.remove("hidden");

    bar.querySelectorAll(".fav-tag-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeFavTag = btn.dataset.favTag;
        renderFavoritesToolbar();
        applyInlineStageFilter();
      });
    });

    bar.querySelector("#fav-export-json-btn")?.addEventListener("click", () => {
      const payload = {
        app: "GlyphAtlas-Unicode17",
        exportedAt: new Date().toISOString(),
        favorites: Array.from(state.favorites),
        tags: state.favTags,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `glyph-atlas-favorites-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("★", t("fav_exported", { n: state.favorites.size }));
    });

    const fileInput = bar.querySelector("#fav-import-file");
    bar.querySelector("#fav-import-json-btn")?.addEventListener("click", () => fileInput?.click());
    fileInput?.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!Array.isArray(data?.favorites)) throw new Error("invalid");
        let added = 0;
        for (const cp of data.favorites) {
          const num = Number(cp);
          if (Number.isInteger(num) && num >= 0 && num <= 0x10FFFF) {
            state.favorites.add(num);
            added++;
          }
        }
        if (data.tags && typeof data.tags === "object") {
          for (const [k, arr] of Object.entries(data.tags)) {
            if (Array.isArray(arr)) {
              const cur = new Set(getEntryTags(k));
              for (const tg of arr) if (typeof tg === "string" && tg.trim()) cur.add(tg.trim());
              if (cur.size) state.favTags[k] = Array.from(cur);
            }
          }
          saveFavTags();
        }
        saveFavorites();
        openSpecialList("favorites");
        showToast("★", t("fav_imported", { n: added }));
      } catch {
        showToast("⚠", t("fav_import_err"));
      }
    });
  }

  async function openSpecialList(kind) {
    await ensureBlocksMeta();
    state.activeSpecial = kind;
    state.currentBlockMeta = null;
    state.searchHighlightTerms = [];
    resetInlineStageFilter();
    document.documentElement.style.removeProperty("--block-font-family");
    updateQuickLinkActive();

    document.getElementById("subhead-pills").classList.add("hidden");
    document.getElementById("view-block-pdf-btn").classList.add("hidden");
    document.getElementById("search-banner").classList.add("hidden");

    if (kind === "favorites") {
      await ensureSearchIndex();
      const idxMap = new Map(state.searchIndex.map((r) => [r[0], r]));
      const items = Array.from(state.favorites).map((cp) => {
        const hit = idxMap.get(cp);
        const blk = findBlockForCodepoint(cp);
        return {
          c: cp,
          b: hit ? hit[1] : blk?.id || "0000",
          n: hit ? hit[2] : `UNICODE-${hexCp(cp)}`,
          p: blk?.pStart || 2,
        };
      });
      state.rawStageItems = items;
      state.displayItems = items;
      document.getElementById("stage-eyebrow").textContent = t("fav_eyebrow");
      document.getElementById("stage-title").textContent = t("fav_title");
      document.getElementById("stage-subtitle").innerHTML = `<span>${escapeHtml(t("fav_sub", { n: items.length }))}</span><span id="stage-filter-count-pill" class="font-status-pill hidden"></span>`;
      renderFavoritesToolbar();
      applyInlineStageFilter();
    } else if (kind === "recent") {
      const items = state.recent.map((r) => ({
        c: r.cp,
        n: r.n,
        b: r.b,
        p: state.blockById.get(r.b)?.pStart || 2,
      }));
      state.rawStageItems = items;
      state.displayItems = items;
      document.getElementById("fav-toolbar")?.classList.add("hidden");
      document.getElementById("stage-eyebrow").textContent = t("rec_eyebrow");
      document.getElementById("stage-title").textContent = t("rec_title");
      document.getElementById("stage-subtitle").innerHTML = `<span>${escapeHtml(t("rec_sub", { n: items.length }))}</span><span id="stage-filter-count-pill" class="font-status-pill hidden"></span>`;
      rerenderStage(true);
    }

    playStageTransition();
    renderSidebarTree();
    const vp = document.getElementById("virtual-scroll-viewport");
    if (vp) vp.scrollTop = 0;
  }

  // -------------------- Omni-Search --------------------
  async function runGlobalSearch(rawQuery) {
    const q = rawQuery.trim();
    state.lastSearchQuery = q;
    if (!q) {
      if (state.currentBlockMeta) {
        openBlock(state.currentBlockMeta.id);
      } else {
        openBlock("2000");
      }
      return;
    }

    await ensureBlocksMeta();
    state.activeSpecial = "search";
    state.currentBlockMeta = null;
    document.documentElement.style.removeProperty("--block-font-family");
    updateQuickLinkActive();
    document.getElementById("subhead-pills").classList.add("hidden");
    document.getElementById("view-block-pdf-btn").classList.add("hidden");

    const banner = document.getElementById("search-banner");

    const rangeMatch = q.match(/^(?:U\+|0x)?([0-9A-F]{2,6})\s*(?:\.\.|-|to)\s*(?:U\+|0x)?([0-9A-F]{2,6})$/i);
    if (rangeMatch) {
      const s = parseInt(rangeMatch[1], 16);
      const e = parseInt(rangeMatch[2], 16);
      const lo = Math.min(s, e);
      const hi = Math.min(0x10FFFF, Math.max(s, e));
      if (hi - lo <= 4096) {
        await ensureSearchIndex();
        const idxMap = new Map(state.searchIndex.map((r) => [r[0], r]));
        const items = [];
        for (let cp = lo; cp <= hi; cp++) {
          if (cp >= 0xD800 && cp <= 0xDFFF) continue;
          const hit = idxMap.get(cp);
          const blk = findBlockForCodepoint(cp);
          if (hit || (blk && blk.layout !== "names")) {
            items.push({
              c: cp,
              b: hit ? hit[1] : blk.id,
              n: hit ? hit[2] : `${blk.name.toUpperCase()} ${hexCp(cp)}`,
              p: blk?.pStart || 2,
            });
          }
        }
        showSearchResults(
          t("search_range_title", { lo: hexCp(lo), hi: hexCp(hi) }),
          t("search_range_sub", { n: items.length }),
          items
        );
        return;
      }
    }

    const cpMatch = q.match(/^(?:U\+|0x)([0-9A-F]{1,6})$/i) || (q.match(/^[0-9A-F]{4,6}$/i) ? [q, q] : null);
    if (cpMatch) {
      const cp = parseInt(cpMatch[1], 16);
      if (cp <= 0x10FFFF && !(cp >= 0xD800 && cp <= 0xDFFF)) {
        const blk = findBlockForCodepoint(cp);
        if (blk) {
          banner.innerHTML = `<span>${t("search_located", { hex: hexCp(cp), block: escapeHtml(blockTitleForLang(blk)) })}</span>`;
          banner.classList.remove("hidden");
          await openBlock(blk.id, cp);
          return;
        }
      }
    }

    const cps = Array.from(q, (ch) => ch.codePointAt(0));
    const hasNonAscii = cps.some((cp) => cp > 0x7F);
    const isLikelyChineseWord = /[\u4E00-\u9FFF]{2,}/.test(q) && state.blocksMeta.zhKeywords[q];
    if (cps.length === 1 || (hasNonAscii && !isLikelyChineseWord && !/[\u4E00-\u9FFF]{2,}/.test(q))) {
      await ensureSearchIndex();
      const idxMap = new Map(state.searchIndex.map((r) => [r[0], r]));
      const items = [];
      for (const cp of cps) {
        const hit = idxMap.get(cp);
        const blk = findBlockForCodepoint(cp);
        let entry = {
          c: cp,
          b: hit ? hit[1] : blk?.id || "0000",
          n: hit ? hit[2] : blk ? `${blk.name} · U+${hexCp(cp)}` : `U+${hexCp(cp)}`,
          p: blk?.pStart || 2,
        };
        if (blk && blk.layout === "names") {
          const bData = await loadBlockData(blk.id);
          const full = bData.entries.find((e) => e.c === cp);
          if (full) entry = full;
        }
        items.push(entry);
      }
      showSearchResults(t("search_decomp_title", { n: items.length }), t("search_decomp_sub"), items);
      if (items[0]) selectEntry(items[0]);
      return;
    }

    await ensureSearchIndex();
    const upper = q.toUpperCase();
    const zhMap = state.blocksMeta.zhKeywords || {};
    const expandedTerms = [upper];
    for (const [zhKey, enList] of Object.entries(zhMap)) {
      if (q.includes(zhKey)) expandedTerms.push(...enList);
    }

    const matchingBlocks = state.blocksMeta.blocks.filter(
      (b) => (b.zh && b.zh.includes(q)) || b.name.toUpperCase().includes(upper)
    );

    const results = [];
    const seen = new Set();
    const tokens = upper.split(/\s+/).filter(Boolean);

    for (let i = 0; i < state.searchIndex.length; i++) {
      const row = state.searchIndex[i];
      const [cp, bid, name, alias, sub] = row;
      const hay = `${name} ${alias} ${sub}`.toUpperCase();

      const matched =
        expandedTerms.length > 1
          ? expandedTerms.some((term) => hay.includes(term))
          : tokens.every((tk) => hay.includes(tk));

      if (matched && !seen.has(cp)) {
        seen.add(cp);
        results.push({ c: cp, b: bid, n: name, a: alias ? alias.split(" | ") : undefined, s: sub || undefined });
        if (results.length >= 600) break;
      }
    }

    if (results.length === 0 && hasNonAscii) {
      const items = cps.map((cp) => {
        const blk = findBlockForCodepoint(cp);
        return {
          c: cp,
          b: blk?.id || "0000",
          n: blk ? `${blockTitleForLang(blk)} · U+${hexCp(cp)}` : `U+${hexCp(cp)}`,
          p: blk?.pStart || 2,
        };
      });
      showSearchResults(t("search_decomp_title", { n: items.length }), t("search_decomp_sub"), items);
      return;
    }

    const blockLinksHtml = matchingBlocks.length
      ? `${escapeHtml(t("search_matching_blocks"))} ` +
        matchingBlocks
          .slice(0, 4)
          .map((b) => `<button class="subhead-pill" type="button" data-jump-block="${b.id}">${escapeHtml(blockTitleForLang(b))}</button>`)
          .join(" ")
      : "";

    showSearchResults(
      t("search_query_title", { q }),
      t("search_query_sub", { n: results.length, plus: results.length >= 600 ? "+" : "" }),
      results,
      blockLinksHtml,
      expandedTerms.length > 1 ? expandedTerms : tokens
    );
  }

  function showSearchResults(title, subtitle, items, extraBannerHtml = "", highlightTerms = []) {
    state.searchHighlightTerms = highlightTerms;
    resetInlineStageFilter();
    document.getElementById("fav-toolbar")?.classList.add("hidden");
    document.getElementById("stage-eyebrow").textContent = t("search_eyebrow");
    document.getElementById("stage-title").textContent = title;
    document.getElementById("stage-subtitle").innerHTML = `<span>${escapeHtml(subtitle)}</span><span id="stage-filter-count-pill" class="font-status-pill hidden"></span>`;

    const banner = document.getElementById("search-banner");
    if (extraBannerHtml) {
      banner.innerHTML = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${extraBannerHtml}</div>`;
      banner.classList.remove("hidden");
      banner.querySelectorAll("[data-jump-block]").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.getElementById("global-search-input").value = "";
          document.getElementById("search-clear-btn").classList.add("hidden");
          openBlock(btn.dataset.jumpBlock);
        });
      });
    } else {
      banner.classList.add("hidden");
    }

    state.rawStageItems = items;
    state.displayItems = items;
    playStageTransition();
    renderSidebarTree();
    rerenderStage(true);
    const vp = document.getElementById("virtual-scroll-viewport");
    if (vp) vp.scrollTop = 0;
    if (items.length > 0) selectEntry(items[0]);
  }

  // -------------------- Inspector Panel --------------------
  function setInspectorOpen(open, save = true) {
    state.inspectorOpen = open;
    document.getElementById("ws-body")?.classList.toggle("inspector-collapsed", !open);
    document.getElementById("inspector-toggle-btn")?.classList.toggle("active-chip", open);
    if (save) {
      try {
        localStorage.setItem(STORAGE_KEYS.INSP_OPEN, open ? "1" : "0");
      } catch {}
    }
    setTimeout(() => rerenderStage(false), 380);
  }

  async function selectEntry(entry) {
    if (!entry) return;
    state.selectedCp = entry.c;

    let full = entry;
    const bid = entry.b || findBlockForCodepoint(entry.c)?.id;
    if (bid && entry.p === undefined) {
      const bMeta = state.blockById.get(bid);
      if (bMeta && bMeta.layout === "names") {
        const bData = await loadBlockData(bid);
        const found = bData.entries.find((e) => e.c === entry.c);
        if (found) full = found;
      }
    }
    state.selectedEntry = full;

    document.querySelectorAll(".glyph-cell.selected").forEach((el) => el.classList.remove("selected"));
    document.querySelectorAll(`.glyph-cell[data-cp="${entry.c}"]`).forEach((el) => el.classList.add("selected"));

    if (state.currentView === "workspace") {
      syncUrlHash(`u/${hexCp(entry.c)}`);
    }
    renderInspector(full);
  }

  function renderInspector(entry) {
    const container = document.getElementById("inspector-content");
    if (!container || !entry) return;

    const cp = entry.c;
    const ch = safeChar(cp);
    const hex = hexCp(cp);
    const blk = state.blockById.get(entry.b) || findBlockForCodepoint(cp);
    const pdfPage = entry.p || blk?.pStart || 2;
    const isFav = state.favorites.has(cp);
    const special = isControlOrInvisible(cp, entry.n);
    const dispName = entry.n === "<control>" && entry.a?.length ? `<control> · ${entry.a[0]}` : entry.n;

    const fontClass =
      state.inspectorFont === "serif"
        ? "font-serif"
        : state.inspectorFont === "mono"
        ? "font-mono"
        : "";

    const blockPdfId = blk?.id || "0000";
    const tofuHere = !special && state.inspectorFont === "default" && isTofuGlyph(cp);
    const stageContent =
      state.inspectorFont === "pdf"
        ? state.hasLocalPdfApi
          ? `<img src="./api/pdf-page?page=${pdfPage}&dpi=110" alt="PDF Page ${pdfPage}" style="max-height:100%;max-width:100%;object-fit:contain;cursor:zoom-in" />`
          : `<div style="position:relative;z-index:2;text-align:center;padding:12px 18px">
               <div style="font-size:12px;color:var(--ink-secondary);margin-bottom:10px">${escapeHtml(t("insp_static_notice"))}</div>
               <span class="outline-chip-btn sm" style="pointer-events:none">${escapeHtml(t("insp_static_btn", { id: blockPdfId }))}</span>
             </div>`
        : special
        ? `<span class="cell-special-badge" style="font-size:20px;padding:10px 16px">${escapeHtml(badgeLabelFor(cp, entry))}</span>`
        : tofuHere
        ? state.hasLocalPdfApi
          ? `<img class="insp-pdf-glyph-img" src="${buildPdfGlyphUrl({ ...entry, b: blockPdfId })}" alt="${hex}" />`
          : `<div style="position:relative;z-index:2;text-align:center">
               <span class="insp-glyph" style="opacity:0.45">${escapeHtml(ch)}</span>
               <div style="font-size:11px;color:var(--ink-muted);margin-top:4px">${escapeHtml(t("insp_missing_hint"))}</div>
             </div>`
        : `<span class="insp-glyph">${escapeHtml(ch)}</span>`;

    const copyFormats = [
      [t("fmt_char"), ch || t("fmt_char_ctrl")],
      [t("fmt_cp"), `U+${hex}`],
      [t("fmt_dec"), String(cp)],
      [t("fmt_html"), `&#x${hex};`],
      [t("fmt_css"), cssEscape(cp)],
      [t("fmt_js"), jsEscape(cp)],
      [t("fmt_utf8"), ch ? utf8BytesHex(ch) : "—"],
    ];

    const aliasesHtml = entry.a?.length
      ? `<div class="insp-section">
           <div class="insp-sec-title">${escapeHtml(t("sec_aliases"))}</div>
           <ul class="meta-bullets">${entry.a.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul>
         </div>`
      : "";

    const notesHtml = entry.m?.length
      ? `<div class="insp-section">
           <div class="insp-sec-title">${escapeHtml(t("sec_notes"))}</div>
           <ul class="meta-bullets">${entry.m.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>
         </div>`
      : "";

    const decompHtml = entry.d
      ? `<div class="insp-section">
           <div class="insp-sec-title">${escapeHtml(t("sec_decomp"))}</div>
           <div class="mono-chip" style="display:inline-block;padding:5px 8px">${escapeHtml(entry.d)}</div>
         </div>`
      : "";

    const unihanHtml =
      entry.rs || entry.src
        ? `<div class="insp-section">
             <div class="insp-sec-title">${escapeHtml(t("sec_unihan"))}</div>
             <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px">
               ${entry.rs ? `<span class="mono-chip">${escapeHtml(t("sec_rs", { rs: entry.rs }))}</span>` : ""}
               ${entry.src ? `<span class="mono-chip">${escapeHtml(entry.src)}</span>` : ""}
             </div>
           </div>`
        : "";

    const xrefsHtml = entry.x?.length
      ? `<div class="insp-section">
           <div class="insp-sec-title">${escapeHtml(t("sec_xrefs"))}</div>
           <div class="xref-list">
             ${entry.x
               .map(([xHex, xDesc]) => {
                 const xCp = parseInt(xHex, 16);
                 const xCh = safeChar(xCp);
                 return `
                   <button class="xref-btn" type="button" data-xref-cp="${xCp}">
                     <span class="xref-glyph">${escapeHtml(xCh || "◌")}</span>
                     <span class="xref-cp">U+${escapeHtml(xHex)}</span>
                     <span class="xref-desc">${escapeHtml(xDesc || "")}</span>
                   </button>
                 `;
               })
               .join("")}
           </div>
         </div>`
      : "";

    const metaBlocks = aliasesHtml + notesHtml + decompHtml + unihanHtml + xrefsHtml;
    const copyPaneHtml = `
      <div class="copy-table">
        ${copyFormats
          .map(
            ([k, v]) => `
          <button class="copy-row" type="button" data-copy-val="${escapeHtml(v)}" data-copy-label="${escapeHtml(k)}">
            <span class="copy-row-k">${escapeHtml(k)}</span>
            <span class="copy-row-v">${escapeHtml(v)}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `;
    const metaPaneHtml = metaBlocks || `<div style="font-size:12px;color:var(--ink-muted);padding:14px 4px">${escapeHtml(t("insp_meta_empty"))}</div>`;

    container.innerHTML = `
      <div class="insp-stage ${fontClass} ${state.showGuides ? "" : "hide-guides"}" id="insp-stage-box">
        <span class="insp-stage-tag">U+${hex}</span>
        <button class="insp-guide-toggle" type="button" id="insp-guide-btn">${escapeHtml(state.showGuides ? t("insp_guide_hide") : t("insp_guide_show"))}</button>
        <div class="typo-guide guide-ascender"><span>ASCENDER</span></div>
        <div class="typo-guide guide-xheight"><span>X-HEIGHT</span></div>
        <div class="typo-guide guide-baseline"><span>BASELINE</span></div>
        <div class="typo-guide guide-descender"><span>DESCENDER</span></div>
        ${stageContent}
      </div>

      <div class="insp-font-tabs">
        <button class="insp-font-btn ${state.inspectorFont === "default" ? "active" : ""}" data-font="default" type="button">${escapeHtml(t("insp_font_default"))}</button>
        <button class="insp-font-btn ${state.inspectorFont === "serif" ? "active" : ""}" data-font="serif" type="button">${escapeHtml(t("insp_font_serif"))}</button>
        <button class="insp-font-btn ${state.inspectorFont === "mono" ? "active" : ""}" data-font="mono" type="button">${escapeHtml(t("insp_font_mono"))}</button>
        <button class="insp-font-btn ${state.inspectorFont === "pdf" ? "active" : ""}" data-font="pdf" type="button">${escapeHtml(t("insp_font_pdf"))}</button>
      </div>

      <div class="insp-header-meta">
        <div class="insp-name">${escapeHtml(dispName)}</div>
        ${blk ? `<button class="insp-block-link" type="button" id="insp-jump-block">${escapeHtml(blockHeaderTitleForLang(blk))}</button>` : ""}
        ${entry.s ? `<div class="insp-subhead">${escapeHtml(t("insp_subhead", { sub: entry.s }))}</div>` : ""}
      </div>

      <button class="primary-vermilion-btn sm insp-copy-primary-btn" type="button" id="insp-copy-char-btn">
        <span>⧉</span>
        <span>${escapeHtml(t("insp_copy_char"))}</span>
      </button>
      <div class="insp-action-row">
        <button class="outline-chip-btn" type="button" id="insp-fav-btn">${escapeHtml(isFav ? t("insp_fav_on") : t("insp_fav_off"))}</button>
        <button class="outline-chip-btn" type="button" id="insp-add-comp-btn">${escapeHtml(t("insp_add_comp"))}</button>
        <button class="outline-chip-btn" type="button" id="insp-share-btn">🔗 ${escapeHtml(t("insp_share_link"))}</button>
        <button class="outline-chip-btn" type="button" id="insp-export-btn">⤓ ${escapeHtml(t("insp_export_icon"))}</button>
      </div>
      <div class="insp-tags-wrap" id="insp-tags-wrap">
        ${getEntryTags(cp)
          .map(
            (tg) => `<span class="insp-tag-chip">${escapeHtml(tg)}<button class="insp-tag-rm" type="button" data-rm-tag="${escapeHtml(tg)}" aria-label="Remove tag">×</button></span>`
          )
          .join("")}
        <button class="insp-tag-add-btn" type="button" id="insp-tag-add-btn">${escapeHtml(t("insp_tag_add"))}</button>
      </div>
      <button class="outline-chip-btn insp-pdf-btn" type="button" id="insp-fontwall-btn">
        <span>Aa ${escapeHtml(t("insp_fontwall_btn"))}</span>
        <span class="mono-chip">8×</span>
      </button>
      <button class="outline-chip-btn insp-pdf-btn" type="button" id="insp-open-pdf-btn">
        <span>${escapeHtml(state.hasLocalPdfApi ? t("insp_open_local_pdf") : t("insp_open_web_pdf"))}</span>
        <span class="mono-chip">${escapeHtml(state.hasLocalPdfApi ? t("insp_page_num", { p: pdfPage }) : `U${blockPdfId}.pdf`)}</span>
      </button>

      <div class="insp-detail-tabs">
        <button class="insp-detail-tab ${state.inspectorTab === "copy" ? "active" : ""}" data-dtab="copy" type="button">${escapeHtml(t("insp_tab_copy"))}</button>
        <button class="insp-detail-tab ${state.inspectorTab === "meta" ? "active" : ""}" data-dtab="meta" type="button">${escapeHtml(t("insp_tab_meta"))}${metaBlocks ? " ·" : ""}</button>
      </div>

      <div id="insp-detail-body">
        ${state.inspectorTab === "copy" ? copyPaneHtml : metaPaneHtml}
      </div>
    `;

    // Stage 3D tilt + click
    const stageBox = document.getElementById("insp-stage-box");
    if (stageBox) {
      stageBox.addEventListener("mousemove", (e) => {
        const rect = stageBox.getBoundingClientRect();
        const rx = (e.clientX - rect.left) / rect.width;
        const ry = (e.clientY - rect.top) / rect.height;
        const tiltY = (rx - 0.5) * 8;
        const tiltX = (0.5 - ry) * 8;
        stageBox.style.transform = `perspective(700px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
        stageBox.style.setProperty("--ix", Math.round(rx * 100) + "%");
        stageBox.style.setProperty("--iy", Math.round(ry * 100) + "%");
      });
      stageBox.addEventListener("mouseleave", () => {
        stageBox.style.transform = "";
      });
      stageBox.addEventListener("click", () => {
        if (state.inspectorFont === "pdf") {
          if (state.hasLocalPdfApi) openPdfModal(pdfPage);
          else window.open(officialUnicodePdfUrl(blockPdfId), "_blank", "noopener");
        }
      });
    }

    document.getElementById("insp-copy-char-btn")?.addEventListener("click", (e) => {
      if (ch) {
        copyTextWithFeedback(ch, e.clientX, e.clientY, t("toast_copied_cp", { ch, hex }), ch);
        pushRecent(entry);
      } else {
        copyTextWithFeedback(`U+${hex}`, e.clientX, e.clientY, t("toast_copied_only_cp", { hex }));
      }
    });

    document.getElementById("insp-guide-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.showGuides = !state.showGuides;
      renderInspector(entry);
    });

    container.querySelectorAll(".insp-font-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.inspectorFont = btn.dataset.font;
        renderInspector(entry);
      });
    });

    container.querySelectorAll(".insp-detail-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.inspectorTab = btn.dataset.dtab;
        renderInspector(entry);
      });
    });

    document.getElementById("insp-jump-block")?.addEventListener("click", () => {
      if (blk) openBlock(blk.id, cp);
    });

    document.getElementById("insp-fav-btn")?.addEventListener("click", () => {
      if (state.favorites.has(cp)) {
        state.favorites.delete(cp);
        showToast(ch, t("toast_fav_removed", { hex }));
      } else {
        state.favorites.add(cp);
        showToast(ch, t("toast_fav_added", { hex }));
      }
      saveFavorites();
      renderInspector(entry);
      if (state.activeSpecial === "favorites") openSpecialList("favorites");
    });

    document.getElementById("insp-add-comp-btn")?.addEventListener("click", () => {
      appendToComposer(ch);
    });

    document.getElementById("insp-share-btn")?.addEventListener("click", (e) => {
      syncUrlHash(`u/${hex}`);
      const url = `${location.origin}${location.pathname}#u/${hex}`;
      copyTextWithFeedback(url, e.clientX, e.clientY, t("toast_link_copied"), ch);
    });

    document.getElementById("insp-export-btn")?.addEventListener("click", () => {
      window.UnicodeTools?.openExportModal({ ...entry, b: blockPdfId });
    });

    document.getElementById("insp-fontwall-btn")?.addEventListener("click", () => {
      window.UnicodeTools?.openFontWall(entry);
    });

    document.getElementById("insp-tag-add-btn")?.addEventListener("click", () => {
      const val = window.prompt(t("insp_tag_prompt"));
      if (val && val.trim()) {
        addEntryTag(entry, val);
        renderInspector(entry);
        if (state.activeSpecial === "favorites") openSpecialList("favorites");
      }
    });

    container.querySelectorAll(".insp-tag-rm").forEach((btn) => {
      btn.addEventListener("click", () => {
        removeEntryTag(cp, btn.dataset.rmTag);
        renderInspector(entry);
        if (state.activeSpecial === "favorites") openSpecialList("favorites");
      });
    });

    document.getElementById("insp-open-pdf-btn")?.addEventListener("click", () => {
      if (state.hasLocalPdfApi) openPdfModal(pdfPage);
      else window.open(officialUnicodePdfUrl(blockPdfId), "_blank", "noopener");
    });

    container.querySelectorAll(".copy-row").forEach((row) => {
      row.addEventListener("click", (e) => {
        const val = row.dataset.copyVal;
        const lbl = row.dataset.copyLabel;
        if (val && val !== "—" && val !== t("fmt_char_ctrl")) {
          copyTextWithFeedback(val, e.clientX, e.clientY, t("toast_copied_fmt", { label: lbl, val }), ch);
        }
      });
    });

    container.querySelectorAll(".xref-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetCp = Number(btn.dataset.xrefCp);
        const targetBlk = findBlockForCodepoint(targetCp);
        if (targetBlk) openBlock(targetBlk.id, targetCp);
      });
    });
  }

  // -------------------- Floating Composer Dock --------------------
  function setComposerExpanded(expanded) {
    state.composerExpanded = expanded;
    const dock = document.getElementById("composer-dock");
    if (dock) dock.classList.toggle("collapsed", !expanded);
  }

  function updateComposerCount() {
    const input = document.getElementById("composer-input");
    const lenEl = document.getElementById("composer-len");
    if (!input || !lenEl) return;
    const count = Array.from(input.value).length;
    lenEl.textContent = t("composer_chars", { n: count });
    localStorage.setItem(STORAGE_KEYS.COMPOSER, input.value);
    const pillHint = document.getElementById("composer-pill-hint");
    if (pillHint) {
      pillHint.textContent = count > 0 ? t("composer_chars", { n: count }) : t("composer_pill_hint");
    }
  }

  function appendToComposer(ch) {
    if (!ch) return;
    const input = document.getElementById("composer-input");
    if (!input) return;
    input.value += ch;
    setComposerExpanded(true);
    updateComposerCount();
    showToast(ch, t("toast_added_comp"));
  }

  // -------------------- PDF Modal --------------------
  function openPdfModal(pageNum) {
    state.pdfPage = Math.max(1, Math.min(state.totalPdfPages, pageNum));
    document.getElementById("pdf-modal").classList.remove("hidden");
    loadPdfModalImage();
  }

  function closePdfModal() {
    document.getElementById("pdf-modal").classList.add("hidden");
  }

  function loadPdfModalImage() {
    const img = document.getElementById("pdf-page-img");
    const loading = document.getElementById("pdf-loading");
    const indicator = document.getElementById("pdf-page-indicator");
    indicator.textContent = `p.${state.pdfPage} / ${state.totalPdfPages}`;

    loading.textContent = t("pdf_loading");
    img.classList.add("hidden");
    loading.classList.remove("hidden");
    img.onload = () => {
      loading.classList.add("hidden");
      img.classList.remove("hidden");
    };
    img.onerror = () => {
      loading.textContent = t("pdf_error");
    };
    img.src = `./api/pdf-page?page=${state.pdfPage}&dpi=${state.pdfDpi}`;
  }

  // -------------------- Workspace Transition & Events --------------------
  async function enterWorkspace(opts = {}) {
    await ensureBlocksMeta();
    state.currentView = "workspace";
    document.body.classList.remove("view-landing");
    document.body.classList.add("view-workspace");

    ensureSearchIndex();

    if (opts.special) {
      await openSpecialList(opts.special);
      return;
    }

    if (opts.query) {
      const searchInput = document.getElementById("global-search-input");
      searchInput.value = opts.query;
      document.getElementById("search-clear-btn").classList.remove("hidden");
      await runGlobalSearch(opts.query);
      return;
    }

    if (opts.randomBlock) {
      const candidates = state.blocksMeta.blocks.filter((b) => b.layout === "names" && b.count >= 16);
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      await openBlock(pick.id);
      return;
    }

    if (opts.blockId) {
      await openBlock(opts.blockId, opts.selectCp ?? null);
      return;
    }

    if (!state.currentBlockMeta && !state.activeSpecial) {
      await openBlock("2000");
    }
  }

  function backToLanding() {
    closeMobileDrawers();
    state.currentView = "landing";
    document.body.classList.remove("view-workspace");
    document.body.classList.add("view-landing");
    syncUrlHash("");
    window.LandingCanvas?.resume();
  }

  function isMobileLayout() {
    return window.innerWidth <= 860;
  }

  function closeMobileDrawers() {
    document.body.classList.remove("mobile-sidebar-open", "mobile-inspector-open");
  }

  function syncUrlHash(hashPath) {
    try {
      const target = hashPath ? `#${hashPath}` : location.pathname + location.search;
      if (hashPath) {
        if (location.hash !== `#${hashPath}`) history.replaceState(null, "", target);
      } else if (location.hash) {
        history.replaceState(null, "", target);
      }
    } catch {}
  }

  async function jumpToCodepoint(cp) {
    await ensureBlocksMeta();
    const blk = findBlockForCodepoint(cp);
    if (blk) {
      await enterWorkspace({ blockId: blk.id, selectCp: cp });
    }
  }

  async function handleHashRoute() {
    const raw = (location.hash || "").replace(/^#/, "");
    if (!raw) return;
    if (raw === "whatsnew") {
      await enterWorkspace({});
      window.UnicodeTools?.openTool("whatsnew");
      return;
    }
    const uMatch = raw.match(/^u\/([0-9A-F]{1,6})$/i);
    if (uMatch) {
      const cp = parseInt(uMatch[1], 16);
      await jumpToCodepoint(cp);
      return;
    }
    const bMatch = raw.match(/^block\/([0-9A-F]{1,6})$/i);
    if (bMatch) {
      await enterWorkspace({ blockId: bMatch[1].toUpperCase() });
      return;
    }
    const sMatch = raw.match(/^search\/(.+)$/);
    if (sMatch) {
      await enterWorkspace({ query: decodeURIComponent(sMatch[1]) });
    }
  }

  function toggleFavorite(entry) {
    if (!entry) return;
    const cp = entry.c;
    const ch = safeChar(cp);
    const hex = hexCp(cp);
    if (state.favorites.has(cp)) {
      state.favorites.delete(cp);
      showToast(ch, t("toast_fav_removed", { hex }));
    } else {
      state.favorites.add(cp);
      showToast(ch, t("toast_fav_added", { hex }));
    }
    saveFavorites();
    renderInspector(entry);
    if (state.activeSpecial === "favorites") openSpecialList("favorites");
  }

  function refreshLanguageUi() {
    applyTheme(document.documentElement.getAttribute("data-theme") || "light");
    updateComposerCount();
    if (state.blocksMeta) {
      renderRecentBlocksBar();
      renderSidebarTree();
      if (state.activeSpecial === "favorites" || state.activeSpecial === "recent") {
        openSpecialList(state.activeSpecial);
      } else if (state.activeSpecial === "search" && state.lastSearchQuery) {
        runGlobalSearch(state.lastSearchQuery);
      } else if (state.currentBlockMeta) {
        renderStageHeaderForBlock(state.currentBlockMeta);
        renderVisibleRows();
      }
      if (state.selectedEntry) {
        renderInspector(state.selectedEntry);
      }
    }
  }

  function bindThemePopover(btnId, popId, wrapSelector) {
    const btn = document.getElementById(btnId);
    const pop = document.getElementById(popId);
    if (!btn || !pop) return;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = pop.classList.contains("hidden");
      document.querySelectorAll(".theme-popover").forEach((p) => p.classList.add("hidden"));
      pop.classList.toggle("hidden", !willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
    });
    pop.querySelectorAll(".theme-swatch-item").forEach((sw) => {
      sw.addEventListener("click", () => {
        applyTheme(sw.dataset.themeChoice);
        pop.classList.add("hidden");
        btn.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(wrapSelector)) {
        pop.classList.add("hidden");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  function bindEvents() {
    bindThemePopover("landing-theme-btn", "landing-theme-popover", "#landing-theme-wrap");
    bindThemePopover("ws-theme-btn", "ws-theme-popover", "#ws-theme-wrap");

    document.getElementById("loupe-toggle-btn")?.addEventListener("click", () => {
      setLoupe(!state.loupeActive, true);
    });

    const stageFilterInput = document.getElementById("stage-inline-filter");
    const stageFilterClear = document.getElementById("stage-filter-clear");
    if (stageFilterInput) {
      stageFilterInput.addEventListener("input", () => {
        state.inlineFilter = stageFilterInput.value;
        stageFilterClear?.classList.toggle("hidden", !state.inlineFilter);
        applyInlineStageFilter();
      });
      stageFilterClear?.addEventListener("click", () => {
        resetInlineStageFilter();
        applyInlineStageFilter();
      });
    }

    document.getElementById("landing-lang-btn")?.addEventListener("click", () => window.I18n?.toggleLang());
    document.getElementById("ws-lang-btn")?.addEventListener("click", () => window.I18n?.toggleLang());
    document.getElementById("landing-fav-btn")?.addEventListener("click", () => {
      enterWorkspace({ special: "favorites" });
    });

    document.getElementById("back-landing-btn")?.addEventListener("click", backToLanding);

    document.getElementById("sidebar-toggle-btn")?.addEventListener("click", () => {
      if (isMobileLayout()) {
        const opening = !document.body.classList.contains("mobile-sidebar-open");
        closeMobileDrawers();
        if (opening) document.body.classList.add("mobile-sidebar-open");
        return;
      }
      document.getElementById("ws-body")?.classList.toggle("sidebar-collapsed");
      setTimeout(() => rerenderStage(false), 380);
    });

    document.getElementById("inspector-toggle-btn")?.addEventListener("click", () => {
      if (isMobileLayout()) {
        const opening = !document.body.classList.contains("mobile-inspector-open");
        closeMobileDrawers();
        if (opening) document.body.classList.add("mobile-inspector-open");
        return;
      }
      setInspectorOpen(!state.inspectorOpen);
    });

    document.getElementById("mobile-drawer-backdrop")?.addEventListener("click", closeMobileDrawers);
    document.getElementById("inspector-mobile-close")?.addEventListener("click", closeMobileDrawers);

    document.getElementById("tab-by-cat")?.addEventListener("click", () => {
      state.sidebarMode = "cat";
      document.getElementById("tab-by-cat").classList.add("active");
      document.getElementById("tab-by-plane").classList.remove("active");
      renderSidebarTree();
    });
    document.getElementById("tab-by-plane")?.addEventListener("click", () => {
      state.sidebarMode = "plane";
      document.getElementById("tab-by-plane").classList.add("active");
      document.getElementById("tab-by-cat").classList.remove("active");
      renderSidebarTree();
    });

    document.getElementById("block-filter-input")?.addEventListener("input", renderSidebarTree);
    document.getElementById("sidebar-locate-btn")?.addEventListener("click", locateActiveBlockInSidebar);
    document.getElementById("sidebar-collapse-all-btn")?.addEventListener("click", toggleCollapseAllGroups);
    document.getElementById("open-atlas-btn")?.addEventListener("click", () => {
      closeMobileDrawers();
      window.UnicodeTools?.openBlockAtlas?.();
    });

    document.querySelectorAll(".quick-nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeMobileDrawers();
        openSpecialList(btn.dataset.special);
      });
    });

    document.querySelectorAll("#mode-grid-btn, #mode-chart-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.mode;
        document.getElementById("mode-grid-btn").classList.toggle("active", state.viewMode === "grid");
        document.getElementById("mode-chart-btn").classList.toggle("active", state.viewMode === "chart");
        rerenderStage(true);
      });
    });

    document.getElementById("glyph-size-slider")?.addEventListener("input", (e) => {
      state.cellSize = Number(e.target.value);
      rerenderStage(false);
    });

    document.getElementById("view-block-pdf-btn")?.addEventListener("click", () => {
      if (!state.currentBlockMeta) return;
      if (state.hasLocalPdfApi) openPdfModal(state.currentBlockMeta.pStart);
      else window.open(officialUnicodePdfUrl(state.currentBlockMeta.id), "_blank", "noopener");
    });

    const viewport = document.getElementById("virtual-scroll-viewport");
    if (viewport) {
      let scrollRaf = null;
      viewport.addEventListener("scroll", () => {
        if (!scrollRaf) {
          scrollRaf = requestAnimationFrame(() => {
            scrollRaf = null;
            renderVisibleRows();
          });
        }
      });

      viewport.addEventListener("mousemove", (e) => {
        viewport.style.setProperty("--gmx", e.clientX + "px");
        viewport.style.setProperty("--gmy", e.clientY + "px");
        const cell = e.target.closest(".glyph-cell");
        if (cell && !cell.classList.contains("empty-slot")) {
          const rect = cell.getBoundingClientRect();
          cell.style.setProperty("--cx", Math.round(e.clientX - rect.left) + "px");
          cell.style.setProperty("--cy", Math.round(e.clientY - rect.top) + "px");
        }
      });
      viewport.addEventListener("mouseleave", () => {
        viewport.style.setProperty("--gmx", "-500px");
        viewport.style.setProperty("--gmy", "-500px");
      });

      viewport.addEventListener("click", (e) => {
        const addBtn = e.target.closest(".cell-add-btn");
        if (addBtn) {
          e.stopPropagation();
          const cp = Number(addBtn.dataset.addCp);
          appendToComposer(safeChar(cp));
          return;
        }

        const cell = e.target.closest(".glyph-cell");
        if (!cell || cell.classList.contains("empty-slot")) return;
        const cp = Number(cell.dataset.cp);
        const entry = state.displayItems.find((it) => it.c === cp);
        if (!entry) return;
        const ch = safeChar(cp);

        if (e.shiftKey) {
          appendToComposer(ch);
          selectEntry(entry);
          return;
        }

        selectEntry(entry);
        if (isMobileLayout()) {
          closeMobileDrawers();
          document.body.classList.add("mobile-inspector-open");
        }
      });

      viewport.addEventListener("dblclick", (e) => {
        if (e.target.closest(".cell-add-btn")) return;
        const cell = e.target.closest(".glyph-cell");
        if (!cell || cell.classList.contains("empty-slot")) return;
        const cp = Number(cell.dataset.cp);
        const entry = state.displayItems.find((it) => it.c === cp);
        if (!entry) return;
        const ch = safeChar(cp);

        cell.classList.remove("copied-flash");
        void cell.offsetWidth;
        cell.classList.add("copied-flash");

        if (ch) {
          copyTextWithFeedback(ch, e.clientX, e.clientY, t("toast_copied_cp", { ch, hex: hexCp(cp) }), ch);
          pushRecent(entry);
        } else {
          copyTextWithFeedback(`U+${hexCp(cp)}`, e.clientX, e.clientY, t("toast_copied_only_cp", { hex: hexCp(cp) }));
        }
      });
    }

    const searchInput = document.getElementById("global-search-input");
    const clearBtn = document.getElementById("search-clear-btn");
    let searchTimer = null;
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        clearBtn.classList.toggle("hidden", !searchInput.value);
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => runGlobalSearch(searchInput.value), 220);
      });
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          clearTimeout(searchTimer);
          runGlobalSearch(searchInput.value);
        }
      });
    }
    clearBtn?.addEventListener("click", () => {
      searchInput.value = "";
      state.lastSearchQuery = "";
      clearBtn.classList.add("hidden");
      openBlock(state.currentBlockMeta?.id || "2000");
    });

    // Floating Composer Dock controls
    document.getElementById("composer-pill-btn")?.addEventListener("click", () => {
      setComposerExpanded(true);
      document.getElementById("composer-input")?.focus();
    });
    document.getElementById("composer-collapse-btn")?.addEventListener("click", () => {
      setComposerExpanded(false);
    });

    const compInput = document.getElementById("composer-input");
    compInput?.addEventListener("input", updateComposerCount);
    document.getElementById("composer-copy-btn")?.addEventListener("click", (e) => {
      if (compInput.value) {
        copyTextWithFeedback(
          compInput.value,
          e.clientX,
          e.clientY,
          t("toast_copied_comp", { n: Array.from(compInput.value).length })
        );
      }
    });
    document.getElementById("composer-back-btn")?.addEventListener("click", () => {
      const arr = Array.from(compInput.value);
      arr.pop();
      compInput.value = arr.join("");
      updateComposerCount();
    });
    document.getElementById("composer-clear-btn")?.addEventListener("click", () => {
      compInput.value = "";
      updateComposerCount();
    });
    document.getElementById("composer-inspect-btn")?.addEventListener("click", () => {
      if (compInput.value) {
        searchInput.value = compInput.value;
        clearBtn.classList.remove("hidden");
        runGlobalSearch(compInput.value);
      }
    });

    document.getElementById("pdf-close-btn")?.addEventListener("click", closePdfModal);
    document.getElementById("pdf-modal-backdrop")?.addEventListener("click", closePdfModal);
    document.getElementById("pdf-prev-page")?.addEventListener("click", () => {
      if (state.pdfPage > 1) {
        state.pdfPage--;
        loadPdfModalImage();
      }
    });
    document.getElementById("pdf-next-page")?.addEventListener("click", () => {
      if (state.pdfPage < state.totalPdfPages) {
        state.pdfPage++;
        loadPdfModalImage();
      }
    });
    document.querySelectorAll("#pdf-dpi-group .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.pdfDpi = Number(btn.dataset.dpi);
        document.querySelectorAll("#pdf-dpi-group .seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
        loadPdfModalImage();
      });
    });

    window.addEventListener("hashchange", handleHashRoute);
    window.addEventListener("resize", () => {
      if (!isMobileLayout()) closeMobileDrawers();
      if (state.currentView === "workspace") rerenderStage(false);
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (isMobileLayout() && (document.body.classList.contains("mobile-sidebar-open") || document.body.classList.contains("mobile-inspector-open"))) {
          closeMobileDrawers();
          return;
        }
        if (!document.getElementById("pdf-modal").classList.contains("hidden")) {
          closePdfModal();
          return;
        }
      }

      if (state.currentView !== "workspace") return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
      if (!document.getElementById("pdf-modal").classList.contains("hidden")) return;
      if (window.UnicodeTools?.isOpen?.()) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInput?.focus();
        searchInput?.select();
        return;
      }

      if (e.key === "i" || e.key === "I") {
        e.preventDefault();
        if (isMobileLayout()) document.body.classList.toggle("mobile-inspector-open");
        else setInspectorOpen(!state.inspectorOpen);
        return;
      }

      if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        if (isMobileLayout()) document.body.classList.toggle("mobile-sidebar-open");
        else {
          document.getElementById("ws-body")?.classList.toggle("sidebar-collapsed");
          setTimeout(() => rerenderStage(false), 380);
        }
        return;
      }

      if (e.key === "f" || e.key === "F") {
        if (state.selectedEntry) {
          e.preventDefault();
          toggleFavorite(state.selectedEntry);
        }
        return;
      }

      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setLoupe(!state.loupeActive, true);
        return;
      }

      if (e.key === "t" || e.key === "T") {
        e.preventDefault();
        cycleTheme(true);
        return;
      }

      if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        window.UnicodeTools?.openBlockAtlas?.();
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        window.UnicodeTools?.openShortcuts?.();
        return;
      }

      if (e.key === "Enter" && state.selectedEntry) {
        e.preventDefault();
        const ch = safeChar(state.selectedEntry.c);
        if (e.shiftKey) {
          appendToComposer(ch);
          return;
        }
        const cell = document.querySelector(`.glyph-cell[data-cp="${state.selectedEntry.c}"]`);
        const rect = cell?.getBoundingClientRect();
        const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
        if (ch) {
          copyTextWithFeedback(ch, cx, cy, t("toast_copied_cp", { ch, hex: hexCp(state.selectedEntry.c) }), ch);
          pushRecent(state.selectedEntry);
        } else {
          copyTextWithFeedback(`U+${hexCp(state.selectedEntry.c)}`, cx, cy, t("toast_copied_only_cp", { hex: hexCp(state.selectedEntry.c) }));
        }
        return;
      }

      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) && state.displayItems.length) {
        e.preventDefault();
        const items = state.displayItems;
        let idx = items.findIndex((it) => it.c === state.selectedCp);
        if (idx < 0) idx = 0;
        const step = state.viewMode === "chart" ? 16 : state.gridCols || 6;
        if (e.key === "ArrowLeft") idx = Math.max(0, idx - 1);
        else if (e.key === "ArrowRight") idx = Math.min(items.length - 1, idx + 1);
        else if (e.key === "ArrowUp") idx = Math.max(0, idx - step);
        else if (e.key === "ArrowDown") idx = Math.min(items.length - 1, idx + step);
        const next = items[idx];
        if (next) {
          selectEntry(next);
          scrollToCodepoint(next.c);
        }
      }
    });
  }

  // -------------------- Bootstrap --------------------
  async function init() {
    window.I18n?.applyDomTranslations();
    window.I18n?.onChange(refreshLanguageUi);

    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || "light";
    applyTheme(savedTheme);
    loadStoredState();
    updateQuickCounts();
    bindEvents();
    window.LandingCanvas?.init();
    detectLocalPdfApi();
    ensureBlocksMeta();
    handleHashRoute();

    if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  window.UnicodeApp = {
    enterWorkspace,
    copyTextWithFeedback,
    openBlock,
    jumpToCodepoint,
    showToast,
    isTofuGlyph,
    buildPdfGlyphUrl,
    ensureBlocksMeta,
    getBlocksMeta: () => state.blocksMeta,
    getBlockSubgroupKey,
    getBlockPreviewGlyph,
    hasLocalPdfApi: () => state.hasLocalPdfApi,
    getSelectedEntry: () => state.selectedEntry,
  };

  document.addEventListener("DOMContentLoaded", init);
})();
