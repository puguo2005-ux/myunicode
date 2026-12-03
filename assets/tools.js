/* ==========================================================================
   活字标本志 · Extended Utilities Module (assets/tools.js)
   1. Text X-Ray (Invisible & Confusable Inspector)
   2. Draw to Search (20x20 Normalized Shape Similarity)
   3. Transparent PNG / SVG Icon Exporter
   4. Fancy Unicode Text Generator (11 Styles)
   5. Unicode 17.0 What's New Showcase
   ========================================================================== */

(function () {
  const t = (k, v) => (window.I18n ? window.I18n.t(k, v) : k);
  const lang = () => (window.I18n ? window.I18n.getLang() : "zh");

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function hexCp(cp) {
    return cp.toString(16).toUpperCase().padStart(4, "0");
  }

  // -------------------- Modal Open / Close --------------------
  let activeToolKind = null;
  let activeExportEntry = null;

  function openModal(stamp, title, sub, bodyHtml, wide = false) {
    const modal = document.getElementById("tool-modal");
    const dlg = modal?.querySelector(".tool-modal-dialog");
    if (dlg) dlg.classList.toggle("wide", Boolean(wide));
    document.getElementById("tool-modal-stamp").textContent = stamp;
    document.getElementById("tool-modal-title").textContent = title;
    document.getElementById("tool-modal-sub").textContent = sub;
    const body = document.getElementById("tool-modal-body");
    body.innerHTML = bodyHtml;
    modal.classList.remove("hidden");
    return body;
  }

  function closeModal() {
    const modal = document.getElementById("tool-modal");
    modal?.classList.add("hidden");
    modal?.querySelector(".tool-modal-dialog")?.classList.remove("wide");
    activeToolKind = null;
    activeExportEntry = null;
  }

  // ==================== 1. TEXT X-RAY ====================
  const INVISIBLE_LABELS = {
    0x0009: "TAB",
    0x000A: "LF",
    0x000D: "CR",
    0x0020: "SP",
    0x00A0: "NBSP",
    0x00AD: "SHY",
    0x034F: "CGJ",
    0x061C: "ALM",
    0x1680: "OGSP",
    0x180E: "MVS",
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
    0xFFFC: "OBJ",
  };

  function isInvisibleCodepoint(cp) {
    if (cp <= 0x001F || (cp >= 0x007F && cp <= 0x009F)) return true;
    if (cp >= 0xFE00 && cp <= 0xFE0F) return true;
    if (cp >= 0xE0100 && cp <= 0xE01EF) return true;
    if (INVISIBLE_LABELS[cp] && cp !== 0x0020) return true;
    return false;
  }

  function invisibleTag(cp) {
    if (INVISIBLE_LABELS[cp]) return INVISIBLE_LABELS[cp];
    if (cp >= 0xFE00 && cp <= 0xFE0F) return `VS${cp - 0xFE00 + 1}`;
    if (cp >= 0xE0100 && cp <= 0xE01EF) return `VS${cp - 0xE0100 + 17}`;
    if (cp <= 0x001F) return `C0:${hexCp(cp)}`;
    return `U+${hexCp(cp)}`;
  }

  function confusableScript(cp, hasLatin) {
    if (!hasLatin) return "";
    if ((cp >= 0x0400 && cp <= 0x04FF) || (cp >= 0x0500 && cp <= 0x052F)) return "CYR";
    if (cp >= 0x0370 && cp <= 0x03FF) return "GRK";
    if (cp >= 0xFF01 && cp <= 0xFF5E) return "FULL";
    return "";
  }

  function openXRay() {
    activeToolKind = "xray";
    const body = openModal(
      "⌖",
      t("tool_xray_title"),
      t("tool_xray_desc"),
      `
        <div style="font-size:12.5px;color:var(--ink-secondary);margin-bottom:8px">${escapeHtml(t("xray_input_label"))}</div>
        <textarea id="xray-input" class="xray-textarea" placeholder="${escapeHtml(t("xray_ph"))}"></textarea>
        <div class="xray-toolbar">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="xray-sample-btn" class="outline-chip-btn sm" type="button">${escapeHtml(t("xray_sample"))}</button>
            <button id="xray-clean-btn" class="outline-chip-btn sm" type="button">${escapeHtml(t("xray_clean_btn"))}</button>
          </div>
          <button id="xray-copy-clean-btn" class="primary-vermilion-btn sm" type="button">${escapeHtml(t("xray_copy_clean"))}</button>
        </div>
        <div id="xray-stats" class="xray-stats"></div>
        <div id="xray-tokens" class="xray-tokens"></div>
      `
    );

    const ta = body.querySelector("#xray-input");
    const statsEl = body.querySelector("#xray-stats");
    const tokensEl = body.querySelector("#xray-tokens");

    const analyze = () => {
      const val = ta.value;
      const chars = Array.from(val);
      if (!chars.length) {
        statsEl.textContent = "";
        tokensEl.innerHTML = `<div style="font-size:12.5px;color:var(--ink-muted);margin:auto">${escapeHtml(t("xray_empty"))}</div>`;
        return;
      }
      const hasLatin = chars.some((c) => {
        const p = c.codePointAt(0);
        return (p >= 0x41 && p <= 0x5A) || (p >= 0x61 && p <= 0x7A);
      });

      let invCount = 0;
      let confCount = 0;
      tokensEl.innerHTML = chars
        .slice(0, 600)
        .map((ch) => {
          const cp = ch.codePointAt(0);
          const inv = isInvisibleCodepoint(cp);
          const conf = !inv ? confusableScript(cp, hasLatin) : "";
          if (inv) invCount++;
          if (conf) confCount++;
          const cls = inv ? "invisible" : conf ? "confusable" : "";
          const glyphDisp = inv ? invisibleTag(cp) : cp === 0x0020 ? "·" : ch;
          return `
            <button class="xray-chip ${cls}" type="button" data-cp="${cp}" title="U+${hexCp(cp)}">
              <span class="xray-chip-glyph">${escapeHtml(glyphDisp)}</span>
              <span class="xray-chip-cp">${hexCp(cp)}</span>
              ${conf ? `<span class="xray-chip-tag">${escapeHtml(t("xray_tag_confusable", { script: conf }))}</span>` : ""}
            </button>
          `;
        })
        .join("");

      statsEl.textContent = t("xray_stats", { total: chars.length, inv: invCount, conf: confCount });

      tokensEl.querySelectorAll(".xray-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cp = Number(btn.dataset.cp);
          closeModal();
          window.UnicodeApp?.jumpToCodepoint(cp);
        });
      });
    };

    const stripInvisibles = (str) => {
      let removed = 0;
      const kept = [];
      for (const ch of str) {
        const cp = ch.codePointAt(0);
        if (isInvisibleCodepoint(cp) && cp !== 0x000A && cp !== 0x000D && cp !== 0x0009) {
          removed++;
        } else {
          kept.push(ch);
        }
      }
      return { text: kept.join(""), removed };
    };

    ta.addEventListener("input", analyze);
    body.querySelector("#xray-sample-btn").addEventListener("click", () => {
      ta.value = "Hel\u200Blo\u00A0W\u043Erld!\u200D\uFEFF (p\u0430yp\u0430l.com)";
      analyze();
    });
    body.querySelector("#xray-clean-btn").addEventListener("click", () => {
      const { text, removed } = stripInvisibles(ta.value);
      ta.value = text;
      analyze();
      window.UnicodeApp?.showToast("", t("xray_cleaned_toast", { n: removed }));
    });
    body.querySelector("#xray-copy-clean-btn").addEventListener("click", (e) => {
      const { text } = stripInvisibles(ta.value);
      window.UnicodeApp?.copyTextWithFeedback(text, e.clientX, e.clientY, null, "");
    });

    analyze();
    ta.focus();
  }

  // ==================== 2. ICON EXPORTER (PNG / SVG) ====================
  function openExportModal(entry) {
    if (!entry) return;
    activeToolKind = "export";
    activeExportEntry = entry;
    const hex = hexCp(entry.c);
    const ch = String.fromCodePoint(entry.c);
    const isTofu = window.UnicodeApp?.isTofuGlyph?.(entry.c);
    const hasLocal = window.UnicodeApp?.hasLocalPdfApi?.();
    const pdfImgUrl = isTofu && hasLocal ? window.UnicodeApp?.buildPdfGlyphUrl?.(entry) : null;

    const theme = document.documentElement.getAttribute("data-theme");
    const isDark = theme === "dark" || theme === "blueprint";
    const stateExp = {
      color: isDark ? "#ECEAE3" : "#17171A",
      bg: "transparent",
      size: 256,
      scale: 0.78,
      loadedImg: null,
    };

    const body = openModal(
      "⤓",
      `${t("insp_export_icon")} · U+${hex}`,
      t("export_sub"),
      `
        <div class="export-layout">
          <div class="export-preview-box">
            <canvas id="export-preview-canvas" width="228" height="228"></canvas>
          </div>
          <div class="export-controls">
            <div class="export-row">
              <span>${escapeHtml(t("export_color"))}</span>
              <div class="swatch-row">
                ${["#17171A", "#FAF8F3", "#C83E2B", "#2A5C82", "#1F7A4C"]
                  .map((c) => `<button class="color-swatch ${c === stateExp.color ? "active" : ""}" type="button" data-color="${c}" style="background:${c}"></button>`)
                  .join("")}
                <input id="exp-color-picker" type="color" value="${stateExp.color}" style="width:26px;height:24px;border:none;background:none;cursor:pointer" />
              </div>
            </div>
            <div class="export-row">
              <span>${escapeHtml(t("export_bg"))}</span>
              <div class="segmented-control sm" id="exp-bg-seg">
                <button class="seg-btn active" data-bg="transparent" type="button">${escapeHtml(t("export_bg_trans"))}</button>
                <button class="seg-btn" data-bg="#F6F4EE" type="button">${escapeHtml(t("export_bg_paper"))}</button>
                <button class="seg-btn" data-bg="#0D0E11" type="button">${escapeHtml(t("export_bg_dark"))}</button>
              </div>
            </div>
            <div class="export-row">
              <span>${escapeHtml(t("export_size"))}</span>
              <div class="segmented-control sm" id="exp-size-seg">
                <button class="seg-btn" data-sz="128" type="button">128</button>
                <button class="seg-btn active" data-sz="256" type="button">256</button>
                <button class="seg-btn" data-sz="512" type="button">512</button>
                <button class="seg-btn" data-sz="1024" type="button">1024</button>
              </div>
            </div>
            <div class="export-row">
              <span>${escapeHtml(t("export_scale"))}</span>
              <input id="exp-scale-slider" type="range" min="0.5" max="0.95" step="0.05" value="0.78" style="width:130px;accent-color:var(--accent)" />
            </div>
            <div style="display:flex;gap:10px;margin-top:8px">
              <button id="exp-dl-png" class="primary-vermilion-btn sm" type="button" style="flex:1;justify-content:center">${escapeHtml(t("export_dl_png"))}</button>
              <button id="exp-dl-svg" class="outline-chip-btn sm" type="button" style="flex:1;justify-content:center">${escapeHtml(t("export_dl_svg"))}</button>
            </div>
          </div>
        </div>
      `
    );

    const drawToCanvas = (canvas, dim) => {
      canvas.width = dim;
      canvas.height = dim;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, dim, dim);
      if (stateExp.bg !== "transparent") {
        ctx.fillStyle = stateExp.bg;
        ctx.fillRect(0, 0, dim, dim);
      }

      if (stateExp.loadedImg) {
        // Recolor PDF transparent glyph PNG using offscreen compositing
        const tmp = document.createElement("canvas");
        tmp.width = dim;
        tmp.height = dim;
        const tctx = tmp.getContext("2d");
        const im = stateExp.loadedImg;
        const maxSide = dim * stateExp.scale;
        const ratio = Math.min(maxSide / im.naturalWidth, maxSide / im.naturalHeight);
        const dw = im.naturalWidth * ratio;
        const dh = im.naturalHeight * ratio;
        tctx.drawImage(im, (dim - dw) / 2, (dim - dh) / 2, dw, dh);
        tctx.globalCompositeOperation = "source-in";
        tctx.fillStyle = stateExp.color;
        tctx.fillRect(0, 0, dim, dim);
        ctx.drawImage(tmp, 0, 0);
      } else {
        const blockFont = getComputedStyle(document.documentElement).getPropertyValue("--block-font-family").trim();
        const fam = blockFont || `"Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", sans-serif`;
        ctx.fillStyle = stateExp.color;
        ctx.font = `${Math.round(dim * stateExp.scale)}px ${fam}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ch, dim / 2, dim / 2 + dim * 0.03);
      }
    };

    const previewCanvas = body.querySelector("#export-preview-canvas");
    const updatePreview = () => drawToCanvas(previewCanvas, 228);

    if (pdfImgUrl) {
      const im = new Image();
      im.onload = () => {
        stateExp.loadedImg = im;
        updatePreview();
      };
      im.src = pdfImgUrl;
    }

    body.querySelectorAll(".color-swatch").forEach((sw) => {
      sw.addEventListener("click", () => {
        stateExp.color = sw.dataset.color;
        body.querySelector("#exp-color-picker").value = stateExp.color;
        body.querySelectorAll(".color-swatch").forEach((s) => s.classList.toggle("active", s === sw));
        updatePreview();
      });
    });
    body.querySelector("#exp-color-picker").addEventListener("input", (e) => {
      stateExp.color = e.target.value;
      body.querySelectorAll(".color-swatch").forEach((s) => s.classList.remove("active"));
      updatePreview();
    });
    body.querySelectorAll("#exp-bg-seg .seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        stateExp.bg = b.dataset.bg;
        body.querySelectorAll("#exp-bg-seg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
        updatePreview();
      });
    });
    body.querySelectorAll("#exp-size-seg .seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        stateExp.size = Number(b.dataset.sz);
        body.querySelectorAll("#exp-size-seg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      });
    });
    body.querySelector("#exp-scale-slider").addEventListener("input", (e) => {
      stateExp.scale = Number(e.target.value);
      updatePreview();
    });

    body.querySelector("#exp-dl-png").addEventListener("click", () => {
      const out = document.createElement("canvas");
      drawToCanvas(out, stateExp.size);
      const url = out.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `U+${hex}.png`;
      a.click();
      window.UnicodeApp?.showToast(ch, t("export_downloaded", { file: `U+${hex}.png` }));
    });

    body.querySelector("#exp-dl-svg").addEventListener("click", () => {
      const dim = stateExp.size;
      const bgRect = stateExp.bg !== "transparent" ? `<rect width="${dim}" height="${dim}" fill="${stateExp.bg}"/>` : "";
      const fs = Math.round(dim * stateExp.scale);
      const svg =
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}">\n` +
        `  ${bgRect}\n` +
        `  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="${stateExp.color}" font-family="system-ui, sans-serif" font-size="${fs}">${escapeHtml(ch)}</text>\n` +
        `</svg>\n`;
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `U+${hex}.svg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      window.UnicodeApp?.showToast(ch, t("export_downloaded", { file: `U+${hex}.svg` }));
    });

    updatePreview();
  }

  // ==================== 4. FANCY TEXT GENERATOR ====================
  const FANCY_STYLES = [
    { name: "Bold Serif", upper: 0x1D400, lower: 0x1D41A, digit: 0x1D7CE },
    { name: "Bold Sans", upper: 0x1D5D4, lower: 0x1D5EE, digit: 0x1D7EC },
    { name: "Italic", upper: 0x1D434, lower: 0x1D44E, exceptions: { h: 0x210E } },
    { name: "Bold Italic", upper: 0x1D468, lower: 0x1D482 },
    {
      name: "Script",
      upper: 0x1D49C,
      lower: 0x1D4B6,
      exceptions: { B: 0x212C, E: 0x2130, F: 0x2131, H: 0x210B, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211B, e: 0x212F, g: 0x210A, o: 0x2134 },
    },
    { name: "Bold Script", upper: 0x1D4D0, lower: 0x1D4EA },
    {
      name: "Fraktur",
      upper: 0x1D504,
      lower: 0x1D51E,
      exceptions: { C: 0x212D, H: 0x210C, I: 0x2111, R: 0x211C, Z: 0x2128 },
    },
    {
      name: "Double-Struck",
      upper: 0x1D538,
      lower: 0x1D552,
      digit: 0x1D7D8,
      exceptions: { C: 0x2102, H: 0x210D, N: 0x2115, P: 0x2119, Q: 0x211A, R: 0x211D, Z: 0x2124 },
    },
    { name: "Monospace", upper: 0x1D670, lower: 0x1D68A, digit: 0x1D7F6 },
    { name: "Circled", upper: 0x24B6, lower: 0x24D0, digit: 0x2460, digitZero: 0x24EA },
    { name: "Fullwidth", upper: 0xFF21, lower: 0xFF41, digit: 0xFF10 },
  ];

  function convertFancy(text, style) {
    let out = "";
    for (const ch of text) {
      if (style.exceptions && style.exceptions[ch]) {
        out += String.fromCodePoint(style.exceptions[ch]);
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code >= 65 && code <= 90 && style.upper) {
        out += String.fromCodePoint(style.upper + (code - 65));
      } else if (code >= 97 && code <= 122 && style.lower) {
        out += String.fromCodePoint(style.lower + (code - 97));
      } else if (code >= 48 && code <= 57 && style.digit) {
        if (code === 48 && style.digitZero) {
          out += String.fromCodePoint(style.digitZero);
        } else if (style.digit === 0x2460) {
          out += String.fromCodePoint(style.digit + (code - 49));
        } else {
          out += String.fromCodePoint(style.digit + (code - 48));
        }
      } else {
        out += ch;
      }
    }
    return out;
  }

  function openFancyText() {
    activeToolKind = "fancy";
    const body = openModal(
      "𝔉",
      t("tool_fancy_title"),
      t("tool_fancy_desc"),
      `
        <div style="font-size:12.5px;color:var(--ink-secondary);margin-bottom:8px">${escapeHtml(t("fancy_label"))}</div>
        <input id="fancy-input" type="text" value="Unicode 17.0" placeholder="${escapeHtml(t("fancy_ph"))}" style="width:100%;padding:10px 12px;border:1px solid var(--line-strong);border-radius:6px;background:var(--bg-elevated);font-size:15px;outline:none" />
        <div style="font-size:11.5px;color:var(--ink-muted);margin-top:8px">${escapeHtml(t("fancy_tip"))}</div>
        <div id="fancy-list" class="fancy-list"></div>
      `
    );

    const input = body.querySelector("#fancy-input");
    const listEl = body.querySelector("#fancy-list");

    const renderList = () => {
      const val = input.value || "Unicode 17.0";
      listEl.innerHTML = FANCY_STYLES.map((st) => {
        const res = convertFancy(val, st);
        return `
          <button class="fancy-row" type="button" data-val="${escapeHtml(res)}">
            <span class="fancy-style-name">${escapeHtml(st.name)}</span>
            <span class="fancy-output">${escapeHtml(res)}</span>
          </button>
        `;
      }).join("");

      listEl.querySelectorAll(".fancy-row").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          window.UnicodeApp?.copyTextWithFeedback(btn.dataset.val, e.clientX, e.clientY, null, "");
        });
      });
    };

    input.addEventListener("input", renderList);
    renderList();
    input.focus();
    input.select();
  }

  // ==================== 5. UNICODE 17.0 WHAT'S NEW ====================
  const WN_SCRIPTS = [
    { id: "16EA0", zh: "贝里亚埃尔费字母（扎加瓦文）", en: "Beria Erfe", count: 50 },
    { id: "10940", zh: "锡德字母", en: "Sidetic", count: 26 },
    { id: "1E6C0", zh: "傣哟文（Tai Yo）", en: "Tai Yo", count: 55 },
    { id: "11DB0", zh: "托隆锡基字母", en: "Tolong Siki", count: 54 },
  ];

  const WN_EXTENSIONS = [
    { id: "323B0", zh: "CJK 统一表意文字扩展 J", en: "CJK Unified Ideographs Ext. J", count: 4298 },
    { id: "1CEC0", zh: "杂项符号补充", en: "Misc. Symbols Supplement", count: 34 },
    { id: "18D80", zh: "西夏文部件补充", en: "Tangut Components Supplement", count: 115 },
    { id: "11B60", zh: "夏拉达文补充", en: "Sharada Supplement", count: 8 },
  ];

  const WN_EMOJIS = [
    { cp: 0x1FAEA, name: "DISTORTED FACE" },
    { cp: 0x1FAEF, name: "FIGHT CLOUD" },
    { cp: 0x1FADF, name: "SPLATTER" },
    { cp: 0x1FAE9, name: "FACE WITH BAGS UNDER EYES" },
    { cp: 0x1FAE8, name: "SHAKING FACE" },
    { cp: 0x1FAF6, name: "HEART HANDS" },
    { cp: 0x1FAD6, name: "TEAPOT" },
    { cp: 0x1FAD7, name: "POURING LIQUID" },
    { cp: 0x1FAE0, name: "MELTING FACE" },
    { cp: 0x1FAE1, name: "SALUTING FACE" },
    { cp: 0x1FADC, name: "ROOT VEGETABLE" },
    { cp: 0x1FADB, name: "PEA POD" },
  ];

  function openWhatsNew() {
    activeToolKind = "whatsnew";
    const isEn = lang() === "en";
    const renderCards = (arr) =>
      arr
        .map(
          (b) => `
        <button class="wn-card" type="button" data-block-id="${b.id}">
          <div>
            <div class="wn-card-title">${escapeHtml(isEn ? b.en : b.zh)}</div>
            <div class="wn-card-sub">U+${b.id} · ${b.count.toLocaleString()} chars</div>
          </div>
          <span class="mono-chip">${escapeHtml(t("wn_open_block"))}</span>
        </button>
      `
        )
        .join("");

    const body = openModal(
      "✦",
      t("tool_whatsnew_title"),
      t("tool_whatsnew_desc"),
      `
        <p style="margin:0 0 12px;font-size:13px;line-height:1.65;color:var(--ink-secondary)">${escapeHtml(t("wn_lead"))}</p>
        <div class="wn-section-title">${escapeHtml(t("wn_sec_scripts"))}</div>
        <div class="wn-grid">${renderCards(WN_SCRIPTS)}</div>
        <div class="wn-section-title">${escapeHtml(t("wn_sec_ext"))}</div>
        <div class="wn-grid">${renderCards(WN_EXTENSIONS)}</div>
        <div class="wn-section-title">${escapeHtml(t("wn_sec_emoji"))}</div>
        <div class="wn-emoji-strip">
          ${WN_EMOJIS.map((em) => {
            const ch = String.fromCodePoint(em.cp);
            return `
              <button class="wn-emoji-btn" type="button" data-cp="${em.cp}" title="${escapeHtml(em.name)}">
                <span>${escapeHtml(ch)}</span>
                <small>U+${hexCp(em.cp)}</small>
              </button>
            `;
          }).join("")}
        </div>
      `
    );

    body.querySelectorAll(".wn-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bid = btn.dataset.blockId;
        closeModal();
        window.UnicodeApp?.enterWorkspace({ blockId: bid });
      });
    });

    body.querySelectorAll(".wn-emoji-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const cp = Number(btn.dataset.cp);
        const ch = String.fromCodePoint(cp);
        window.UnicodeApp?.copyTextWithFeedback(ch, e.clientX, e.clientY, t("toast_copied_cp", { ch, hex: hexCp(cp) }), ch);
      });
    });
    activeToolKind = "whatsnew";
  }

  // ==================== 5. TYPE SPECIMEN FONT WALL ====================
  const FONT_WALL_STACKS = [
    { key: "fw_system_ui", family: '"Segoe UI Variable", "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif', tag: "Sans-Serif" },
    { key: "fw_serif_cjk", family: '"Georgia", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", serif', tag: "Serif" },
    { key: "fw_mono_code", family: '"Cascadia Mono", "JetBrains Mono", "Consolas", "SFMono-Regular", monospace', tag: "Monospace" },
    { key: "fw_songti_print", family: '"SimSun", "NSimSun", "Songti SC", "STSong", "Noto Serif CJK SC", serif', tag: "Songti / Print" },
    { key: "fw_kai_calligraphy", family: '"KaiTi", "STKaiti", "BiauKai", "DFKai-SB", "Apple Chancery", cursive', tag: "Kaiti / Script" },
    { key: "fw_heiti_bold", family: '"Microsoft YaHei UI", "PingFang SC", "Hiragino Sans GB", "Heiti SC", sans-serif', tag: "Display Bold", weight: "700" },
    { key: "fw_emoji_color", family: '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif', tag: "Color Emoji" },
    { key: "fw_legacy_fallback", family: '"Times New Roman", "Cambria", "PMingLiU", "MingLiU", serif', tag: "Classical Serif" },
  ];

  let activeFontWallSample = "";

  function openFontWall(entry = null) {
    activeToolKind = "fontwall";
    const sel = entry || window.UnicodeApp?.getSelectedEntry?.() || null;
    const cp = sel && Number.isInteger(sel.c) ? sel.c : null;
    const ch = cp !== null ? String.fromCodePoint(cp) : "";
    const sampleText = ch || activeFontWallSample || "字 · ※ → ∞";
    activeFontWallSample = sampleText;

    const cardsHtml = FONT_WALL_STACKS.map(
      (st, idx) => `
        <button class="fontwall-card" type="button" data-fw-idx="${idx}">
          <div class="fw-card-head">
            <strong>${escapeHtml(t(st.key))}</strong>
            <span class="mono-chip">${escapeHtml(st.tag)}</span>
          </div>
          <div class="fw-card-glyph" style="font-family:${escapeHtml(st.family)};font-weight:${st.weight || "400"};font-size:44px">
            ${escapeHtml(sampleText)}
          </div>
        </button>
      `
    ).join("");

    const subExtra = cp !== null ? `U+${hexCp(cp)} · ${sel.n || ""} — ${t("tool_fontwall_sub")}` : t("tool_fontwall_sub");
    const body = openModal(
      "Aa",
      t("tool_fontwall_stamp"),
      subExtra,
      `
        <div class="fontwall-controls">
          <input id="fw-sample-input" class="fontwall-sample-input" type="text" value="${escapeHtml(sampleText)}" placeholder="${escapeHtml(t("fw_sample_ph"))}" />
          <label class="zoom-control" style="display:flex">
            <span class="zoom-label">${escapeHtml(t("fw_size_label"))}</span>
            <input id="fw-size-slider" type="range" min="26" max="76" step="2" value="44" />
          </label>
        </div>
        <div class="fontwall-grid" id="fw-grid">${cardsHtml}</div>
      `
    );

    const inputEl = body.querySelector("#fw-sample-input");
    const sizeSlider = body.querySelector("#fw-size-slider");
    const glyphs = () => body.querySelectorAll(".fw-card-glyph");

    inputEl?.addEventListener("input", () => {
      const val = inputEl.value || " ";
      activeFontWallSample = val;
      glyphs().forEach((g) => { g.textContent = val; });
    });

    sizeSlider?.addEventListener("input", () => {
      const sz = sizeSlider.value + "px";
      glyphs().forEach((g) => { g.style.fontSize = sz; });
    });

    body.querySelectorAll(".fontwall-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        const text = inputEl?.value || sampleText;
        window.UnicodeApp?.copyTextWithFeedback(text, e.clientX, e.clientY, null, text);
      });
    });
  }

  // ==================== 6. KEYBOARD SHORTCUTS MODAL ====================
  function openShortcuts() {
    activeToolKind = "shortcuts";
    const items = [
      { keys: ["/"], label: t("sc_search") },
      { keys: ["↑", "↓", "←", "→"], label: t("sc_nav") },
      { keys: ["Enter"], label: t("sc_copy") },
      { keys: ["Shift", "Enter"], label: t("sc_compose") },
      { keys: ["F"], label: t("sc_fav") },
      { keys: ["I"], label: t("sc_insp") },
      { keys: ["M"], label: t("sc_loupe") },
      { keys: ["T"], label: t("sc_theme") },
      { keys: ["G"], label: t("sc_atlas") },
      { keys: ["B"], label: t("sc_view") },
      { keys: ["?"], label: t("sc_help") },
      { keys: ["Esc"], label: t("sc_esc") },
    ];
    const gridHtml = items
      .map(
        (it) => `
          <div class="shortcut-item">
            <span>${escapeHtml(it.label)}</span>
            <span class="shortcut-keys">
              ${it.keys.map((k) => `<kbd class="shortcut-kbd">${escapeHtml(k)}</kbd>`).join("")}
            </span>
          </div>
        `
      )
      .join("");

    openModal(
      "⌘",
      t("tool_shortcuts_stamp"),
      t("tool_shortcuts_sub"),
      `<div class="shortcut-grid">${gridHtml}</div>`
    );
  }

  // ==================== 7. 342-BLOCK VISUAL ATLAS ====================
  let atlasSelectedCat = "all";
  let atlasQuery = "";

  async function openBlockAtlas() {
    activeToolKind = "atlas";
    const meta = await window.UnicodeApp?.ensureBlocksMeta?.();
    if (!meta || !meta.blocks) return;

    const getSubKey = window.UnicodeApp?.getBlockSubgroupKey;
    const getGlyph = window.UnicodeApp?.getBlockPreviewGlyph;
    const isEn = lang() === "en";
    const total = meta.blocks.length;

    const catCounts = new Map();
    for (const b of meta.blocks) {
      catCounts.set(b.cat, (catCounts.get(b.cat) || 0) + 1);
      if (b.featured) catCounts.set("featured", (catCounts.get("featured") || 0) + 1);
    }

    const catPillsHtml = [
      `<button class="fav-tag-pill ${atlasSelectedCat === "all" ? "active" : ""}" type="button" data-atlas-cat="all">${escapeHtml(t("atlas_all_cats", { n: total }))}</button>`,
      ...meta.categories.map((c) => {
        const cnt = catCounts.get(c.id) || 0;
        return `<button class="fav-tag-pill ${atlasSelectedCat === c.id ? "active" : ""}" type="button" data-atlas-cat="${c.id}">${escapeHtml(t(`cat_${c.id}`))} (${cnt})</button>`;
      }),
    ].join("");

    const body = openModal(
      "⊞",
      t("atlas_title"),
      t("atlas_sub"),
      `
        <div class="atlas-top-bar">
          <input id="atlas-search-input" class="atlas-search-input" type="text" value="${escapeHtml(atlasQuery)}" placeholder="${escapeHtml(t("atlas_search_ph"))}" />
          <span id="atlas-count-info" class="atlas-count-info"></span>
        </div>
        <div class="atlas-cat-pills" id="atlas-cat-pills">${catPillsHtml}</div>
        <div class="atlas-grid" id="atlas-grid"></div>
      `,
      true
    );

    const gridEl = body.querySelector("#atlas-grid");
    const countEl = body.querySelector("#atlas-count-info");
    const searchEl = body.querySelector("#atlas-search-input");

    const renderCards = () => {
      const q = atlasQuery.trim().toLowerCase();
      const filtered = meta.blocks.filter((b) => {
        if (atlasSelectedCat === "featured" && !b.featured) return false;
        if (atlasSelectedCat !== "all" && atlasSelectedCat !== "featured" && b.cat !== atlasSelectedCat) return false;
        if (!q) return true;
        const range = `${hexCp(b.start)}..${hexCp(b.end)}`.toLowerCase();
        const subK = getSubKey ? getSubKey(b) : null;
        const subLbl = subK ? t(subK).toLowerCase() : "";
        return (
          b.name.toLowerCase().includes(q) ||
          (b.zh && b.zh.toLowerCase().includes(q)) ||
          b.id.toLowerCase().includes(q) ||
          range.includes(q) ||
          subLbl.includes(q)
        );
      });

      if (countEl) countEl.textContent = t("atlas_count_info", { shown: filtered.length, total });

      gridEl.innerHTML = filtered
        .map((b) => {
          const badge = getGlyph ? getGlyph(b) : b.id.slice(0, 2);
          const subK = getSubKey ? getSubKey(b) : null;
          const primaryTitle = isEn ? b.name : (b.zh || b.name);
          const secTitle = isEn ? (b.zh || `Plane ${b.plane}`) : b.name;
          return `
            <button class="atlas-card" type="button" data-atlas-block="${b.id}">
              <span class="atlas-glyph-badge" aria-hidden="true">${escapeHtml(badge)}</span>
              <div class="atlas-card-main">
                <div class="atlas-card-zh">${escapeHtml(primaryTitle)}</div>
                <div class="atlas-card-en">${escapeHtml(secTitle)}</div>
                <div class="atlas-card-meta">
                  <span>U+${hexCp(b.start)}..${hexCp(b.end)}</span>
                  <span>${escapeHtml(subK ? t(subK) : t(`cat_${b.cat}`))} · ${b.count.toLocaleString()}</span>
                </div>
              </div>
            </button>
          `;
        })
        .join("");

      gridEl.querySelectorAll(".atlas-card").forEach((card) => {
        card.addEventListener("click", () => {
          const bid = card.dataset.atlasBlock;
          closeModal();
          window.UnicodeApp?.enterWorkspace({ blockId: bid });
        });
      });
    };

    body.querySelectorAll("[data-atlas-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        atlasSelectedCat = btn.dataset.atlasCat;
        body.querySelectorAll("[data-atlas-cat]").forEach((p) => p.classList.toggle("active", p === btn));
        renderCards();
      });
    });

    searchEl?.addEventListener("input", () => {
      atlasQuery = searchEl.value;
      renderCards();
    });

    renderCards();
    searchEl?.focus();
  }

  function openTool(kind) {
    if (kind === "xray") openXRay();
    else if (kind === "fancy") openFancyText();
    else if (kind === "whatsnew") openWhatsNew();
    else if (kind === "fontwall") openFontWall(window.UnicodeApp?.getSelectedEntry?.() || null);
    else if (kind === "shortcuts") openShortcuts();
    else if (kind === "atlas") openBlockAtlas();
  }

  function syncBgModePills() {
    const mode = window.LandingCanvas?.getBgMode?.() || "vivid";
    document.querySelectorAll(".bg-mode-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.bgMode === mode);
    });
  }

  function wireToolsMenu(wrapId, btnId, dropdownId) {
    const menuBtn = document.getElementById(btnId);
    const dropdown = document.getElementById(dropdownId);
    if (!menuBtn || !dropdown) return;
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = dropdown.classList.contains("hidden");
      document.querySelectorAll(".tools-dropdown").forEach((d) => d.classList.add("hidden"));
      dropdown.classList.toggle("hidden", !willOpen);
      menuBtn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) syncBgModePills();
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(`#${wrapId}`)) {
        dropdown.classList.add("hidden");
        menuBtn.setAttribute("aria-expanded", "false");
      }
    });
    dropdown.querySelectorAll(".tool-menu-item").forEach((item) => {
      item.addEventListener("click", () => {
        dropdown.classList.add("hidden");
        menuBtn.setAttribute("aria-expanded", "false");
        openTool(item.dataset.tool);
      });
    });
    dropdown.querySelectorAll(".bg-mode-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const mode = btn.dataset.bgMode;
        window.LandingCanvas?.setBgMode?.(mode);
        syncBgModePills();
      });
    });
  }

  function bindToolEvents() {
    document.getElementById("tool-modal-close")?.addEventListener("click", closeModal);
    document.getElementById("tool-modal-backdrop")?.addEventListener("click", closeModal);

    wireToolsMenu("tools-menu-wrap", "tools-menu-btn", "tools-dropdown");
    wireToolsMenu("landing-tools-wrap", "landing-tools-btn", "landing-tools-dropdown");
    syncBgModePills();

    document.getElementById("hero-whatsnew-btn")?.addEventListener("click", () => openTool("whatsnew"));
    document.getElementById("sidebar-whatsnew-banner")?.addEventListener("click", () => {
      document.body.classList.remove("mobile-sidebar-open");
      openTool("whatsnew");
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeToolKind) {
        closeModal();
      }
    });

    window.I18n?.onChange(() => {
      if (activeToolKind === "export" && activeExportEntry) openExportModal(activeExportEntry);
      else if (activeToolKind === "fontwall") openFontWall(window.UnicodeApp?.getSelectedEntry?.() || null);
      else if (activeToolKind === "atlas") openBlockAtlas();
      else if (activeToolKind && activeToolKind !== "xray") openTool(activeToolKind);
    });
  }

  document.addEventListener("DOMContentLoaded", bindToolEvents);

  window.UnicodeTools = {
    openTool,
    openExportModal,
    openFontWall,
    openShortcuts,
    openBlockAtlas,
    closeModal,
    isOpen: () => Boolean(activeToolKind),
  };
})();
