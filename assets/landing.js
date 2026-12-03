/* ==========================================================================
   活字标本志 · Landing Page Canvas & Interactive Specimen Stage
   ========================================================================== */

(function () {
  const CONSTELLATION_GLYPHS = [
    "∑", "∫", "∞", "∂", "∇", "∏", "√", "≈", "≠", "≡",
    "→", "⇄", "↺", "⇒", "↗", "↙", "⇥", "⏎", "⌘", "⌥",
    "❦", "※", "⁂", "✦", "✶", "❖", "◈", "◎", "⊕", "⊗",
    "𝄞", "♩", "♪", "♫", "☀", "☾", "❄", "★", "☆", "⚛",
    "Ω", "λ", "π", "φ", "Δ", "Σ", "Ψ", "Θ", "α", "β",
    "♠", "♥", "♦", "♣", "♟", "⚖", "⚙", "⏻", "␣", "字",
    "韻", "墨", "篆", "あ", "カ", "가", "𓂀", "𓆣", "🫗", "🫠"
  ];

  const SPECIMENS = [
    { cp: 0x2766, blockId: "2700", name: "FLORAL HEART", zh: "花体心形装饰符 · 活字印刷经典饰纹", en: "Classic typographic Aldus leaf ornament" },
    { cp: 0x203B, blockId: "2000", name: "REFERENCE MARK", zh: "米字参照号 · 东亚文献经典注记符", en: "Komejirushi reference mark in East Asian typography" },
    { cp: 0x221E, blockId: "2200", name: "INFINITY", zh: "无穷大算符 · 数学与哲学符号", en: "Lemniscate symbol for unbounded mathematical infinity" },
    { cp: 0x2318, blockId: "2300", name: "PLACE OF INTEREST SIGN", zh: "圣约翰十字 / 现代界面 Command 键标", en: "Looped square · Iconic Command key & Nordic landmark" },
    { cp: 0x21C4, blockId: "2190", name: "RIGHTWARDS ARROW OVER LEFTWARDS ARROW", zh: "双向对向箭头 · 状态交换与可逆反应", en: "Equilibrium & bidirectional exchange operator" },
    { cp: 0x1D11E, blockId: "1D100", name: "MUSICAL SYMBOL G CLEF", zh: "高音谱号 · 五线谱首调标记", en: "Treble clef · Standard musical staff notation" },
    { cp: 0x2042, blockId: "2000", name: "ASTERISM", zh: "三星分隔号 · 书籍章节韵律停顿", en: "Three-star asterism marking editorial section breaks" },
    { cp: 0x13080, blockId: "13000", name: "EGYPTIAN HIEROGLYPH D004", zh: "荷鲁斯之眼 · 古埃及圣书体", en: "Ancient Egyptian hieroglyphic eye symbol" },
    { cp: 0x1FADF, blockId: "1FA70", name: "SPLATTER", zh: "墨渍飞溅 · Unicode 17.0 新增象形", en: "Paint splatter · Newly encoded in Unicode 17.0" },
    { cp: 0x269B, blockId: "2600", name: "ATOM SYMBOL", zh: "原子轨道符号 · 科学与物理标识", en: "Atomic orbital mark used in science & engineering" },
    { cp: 0x25C8, blockId: "25A0", name: "WHITE DIAMOND CONTAINING BLACK SMALL DIAMOND", zh: "回字菱形几何 · 排印装饰点", en: "Nested geometric diamond typographic bullet" },
    { cp: 0x4E2D, blockId: "4E00", name: "CJK UNIFIED IDEOGRAPH-4E2D", zh: "汉字基本区 · 平衡与中正", en: "Core CJK ideograph representing center & balance" }
  ];

  const CURATED_STRIPS = [
    { blockId: "2000", glyphs: "※ ⁂ † ‡", zh: "标点与排版", en: "Punctuation", range: "2000..206F" },
    { blockId: "2190", glyphs: "→ ⇄ ↗ ↺", zh: "箭头与方向", en: "Arrows", range: "2190..21FF" },
    { blockId: "2200", glyphs: "∀ ∂ ∫ ∞", zh: "数学与逻辑", en: "Math Ops", range: "2200..22FF" },
    { blockId: "2600", glyphs: "☀ ☾ ★ ♫", zh: "星象与符号", en: "Symbols", range: "2600..26FF" },
    { blockId: "1FA70", glyphs: "🫠 🫡 🫘 🫗", zh: "Emoji 17.0", en: "Emoji 17.0", range: "1FA70..1FAFF" },
    { blockId: "2500", glyphs: "┌ ─ ┼ ▓", zh: "制表与几何", en: "Box Drawing", range: "2500..257F" },
    { blockId: "4E00", glyphs: "一 丁 中 墨", zh: "汉字基本区", en: "CJK Unified", range: "4E00..9FFF" },
    { blockId: "13000", glyphs: "𓀀 𓂀 𓆣 𓇳", zh: "古文字漫游", en: "Hieroglyphs", range: "13000..1342F" }
  ];

  const QUICK_TRIES = {
    zh: [
      { label: "箭头", query: "箭头" },
      { label: "数学", query: "数学" },
      { label: "星象", query: "STAR" },
      { label: "U+2766", query: "U+2766" },
      { label: "拆解「活字※」", query: "活字※" },
      { label: "17.0 新字 ✦", tool: "whatsnew" },
    ],
    en: [
      { label: "Arrows", query: "ARROW" },
      { label: "Math", query: "MATHEMATICAL" },
      { label: "Stars", query: "STAR" },
      { label: "U+2766", query: "U+2766" },
      { label: "Inspect \"Atlas※\"", query: "Atlas※" },
      { label: "17.0 New ✦", tool: "whatsnew" },
    ],
  };

  const BG_MODE_KEY = "unicode17_bg_mode";
  let safeGlyphPool = CONSTELLATION_GLYPHS.slice();
  let canvas, ctx;
  let particles = [];
  let shockwaves = [];
  let mouse = { x: -9999, y: -9999, active: false };
  let hoveredParticle = null;
  let rafId = null;
  let specIdx = 0;
  let specTimer = null;
  let specFont = "default";
  let bgMode = "vivid";

  function refreshSafeGlyphPool() {
    const isTofu = window.UnicodeApp?.isTofuGlyph;
    if (typeof isTofu !== "function") return;
    const filtered = CONSTELLATION_GLYPHS.filter((ch) => {
      const cp = ch.codePointAt(0);
      return cp !== undefined && !isTofu(cp);
    });
    if (filtered.length >= 16) {
      safeGlyphPool = filtered;
      for (let i = 0; i < particles.length; i++) {
        particles[i].glyph = safeGlyphPool[i % safeGlyphPool.length];
      }
    }
  }

  try {
    const savedBg = localStorage.getItem(BG_MODE_KEY);
    if (savedBg === "vivid" || savedBg === "calm" || savedBg === "off") {
      bgMode = savedBg;
    }
  } catch { /* ignore */ }

  function getThemeColors() {
    const theme = document.documentElement.getAttribute("data-theme") || "light";
    if (theme === "dark") {
      return { inkRgb: "236, 234, 227", accentRgb: "227, 90, 71", mutedAlpha: 0.11 };
    }
    if (theme === "blueprint") {
      return { inkRgb: "230, 242, 255", accentRgb: "76, 201, 240", mutedAlpha: 0.12 };
    }
    if (theme === "sepia") {
      return { inkRgb: "44, 36, 27", accentRgb: "166, 75, 42", mutedAlpha: 0.11 };
    }
    return { inkRgb: "23, 23, 26", accentRgb: "200, 62, 43", mutedAlpha: 0.10 };
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildGrid(w, h);
  }

  function buildGrid(w, h) {
    particles = [];
    const spacing = w < 860 ? 64 : 74;
    const cols = Math.ceil(w / spacing) + 1;
    const rows = Math.ceil(h / spacing) + 1;
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = c * spacing + (r % 2 ? spacing * 0.48 : 0);
        const by = r * spacing;
        const glyph = safeGlyphPool[(idx * 7 + r * 3 + c) % safeGlyphPool.length];
        particles.push({
          bx,
          by,
          x: bx,
          y: by,
          glyph,
          phase: (idx * 0.57) % (Math.PI * 2),
          baseSize: 16 + ((idx * 13) % 7),
          energy: 0,
        });
        idx++;
      }
    }
  }

  function animate(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const t = now * 0.001;
    const colors = getThemeColors();
    const isWorkspace = document.body.classList.contains("view-workspace");

    ctx.clearRect(0, 0, w, h);

    if (bgMode !== "off") {
      const isCalm = bgMode === "calm";
      const radius = isCalm ? 125 : (isWorkspace ? 195 : 175);
      const driftAmp = isCalm ? 1.4 : 3.5;
      const driftSpeed = isCalm ? 0.35 : 0.65;
      const alphaMul = isCalm ? 0.48 : 1;
      const attractMul = isCalm ? 0.06 : 0.16;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let bestDist = 36;
      let bestP = null;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const driftX = Math.sin(t * driftSpeed + p.phase) * driftAmp;
        const driftY = Math.cos(t * (driftSpeed * 0.85) + p.phase * 1.3) * driftAmp;
        let tx = p.bx + driftX;
        let ty = p.by + driftY;

        let targetEnergy = 0;
        if (mouse.active) {
          const dx = mouse.x - tx;
          const dy = mouse.y - ty;
          const dist = Math.hypot(dx, dy);
          if (dist < radius) {
            const factor = 1 - dist / radius;
            targetEnergy = factor * factor;
            tx += dx * factor * attractMul;
            ty += dy * factor * attractMul;
            if (dist < bestDist) {
              bestDist = dist;
              bestP = p;
            }
          }
        }

        // Shockwave excitation boost on nearby constellation glyphs
        for (let s = 0; s < shockwaves.length; s++) {
          const sw = shockwaves[s];
          const d = Math.hypot(sw.x - p.x, sw.y - p.y);
          if (Math.abs(d - sw.r) < 38) {
            targetEnergy = Math.max(targetEnergy, sw.alpha * 1.4);
          }
        }

        p.energy += (targetEnergy - p.energy) * 0.16;
        p.x += (tx - p.x) * 0.18;
        p.y += (ty - p.y) * 0.18;

        const size = p.baseSize + p.energy * (isCalm ? 8 : 14);
        const alpha = (colors.mutedAlpha + p.energy * 0.72) * alphaMul;
        const useAccent = p.energy > 0.38;

        ctx.font = `${Math.round(size)}px "Segoe UI Variable", "Georgia", "Noto Serif SC", sans-serif`;
        ctx.fillStyle = useAccent
          ? `rgba(${colors.accentRgb}, ${alpha.toFixed(3)})`
          : `rgba(${colors.inkRgb}, ${alpha.toFixed(3)})`;
        ctx.fillText(p.glyph, p.x, p.y);
      }

      hoveredParticle = bestP;

      if (!isWorkspace && hoveredParticle) {
        const cpHex = hoveredParticle.glyph.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
        const tag = `U+${cpHex}`;
        ctx.font = '600 10px "Cascadia Mono", "Consolas", monospace';
        const tw = ctx.measureText(tag).width + 12;
        const bx = hoveredParticle.x;
        const by = hoveredParticle.y + 24;
        ctx.fillStyle = `rgba(${colors.accentRgb}, 0.14)`;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx - tw / 2, by - 9, tw, 18, 9);
        else ctx.rect(bx - tw / 2, by - 9, tw, 18);
        ctx.fill();
        ctx.fillStyle = `rgba(${colors.accentRgb}, 0.94)`;
        ctx.fillText(tag, bx, by);
      }
    } else {
      hoveredParticle = null;
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * 0.14;
      sw.alpha *= 0.9;
      if (sw.alpha < 0.02) {
        shockwaves.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${colors.accentRgb}, ${sw.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (bgMode === "off" && shockwaves.length === 0) {
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(animate);
  }

  function triggerRipple(x, y, maxR = 135) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    shockwaves.push({ x, y, r: 8, maxR, alpha: 0.42 });
    startLoop();
  }

  function setBgMode(mode) {
    if (mode !== "vivid" && mode !== "calm" && mode !== "off") return;
    bgMode = mode;
    try { localStorage.setItem(BG_MODE_KEY, mode); } catch { /* ignore */ }
    if (canvas) {
      canvas.style.opacity = mode === "off" ? "0.28" : "1";
    }
    startLoop();
  }

  function getBgMode() {
    return bgMode;
  }

  function startLoop() {
    if (!rafId && !document.hidden) {
      rafId = requestAnimationFrame(animate);
    }
  }

  function restartProgressBar() {
    const fill = document.getElementById("spec-progress-fill");
    if (!fill) return;
    fill.classList.remove("running");
    void fill.offsetWidth;
    fill.classList.add("running");
  }

  function renderSpecimen(idx, immediate = false) {
    const spec = SPECIMENS[idx];
    if (!spec) return;
    const slotEl = document.getElementById("spec-glyph-slot");
    const cpEl = document.getElementById("spec-codepoint");
    const blkEl = document.getElementById("spec-block-tag");
    const counterEl = document.getElementById("spec-counter");
    const nameEl = document.getElementById("spec-name");
    const zhEl = document.getElementById("spec-zh");
    if (!slotEl) return;

    const lang = window.I18n?.getLang() || "zh";
    const descText = lang === "en" ? spec.en : spec.zh;
    const hex = spec.cp.toString(16).toUpperCase().padStart(4, "0");

    const applyContent = () => {
      const ch = String.fromCodePoint(spec.cp);
      const isTofu = window.UnicodeApp?.isTofuGlyph?.(spec.cp);
      const hasLocal = window.UnicodeApp?.hasLocalPdfApi?.();
      const fontClass = specFont === "serif" ? "font-serif" : specFont === "mono" ? "font-mono" : "";

      if (isTofu && hasLocal) {
        const meta = window.UnicodeApp?.getBlocksMeta?.()?.blocks?.find((b) => b.id === spec.blockId);
        const url = meta
          ? window.UnicodeApp.buildPdfGlyphUrl({ c: spec.cp, b: spec.blockId, p: meta.pStart })
          : "";
        if (url) {
          slotEl.innerHTML = `<img class="spec-pdf-glyph-img" src="${url}" alt="${hex}" />`;
        } else {
          slotEl.innerHTML = `<div id="spec-glyph" class="spec-glyph ${fontClass}">${ch}</div>`;
        }
      } else {
        slotEl.innerHTML = `<div id="spec-glyph" class="spec-glyph ${fontClass}">${ch}</div>`;
      }

      cpEl.textContent = "U+" + hex;
      blkEl.textContent = "BLOCK " + spec.blockId;
      if (counterEl) {
        counterEl.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(SPECIMENS.length).padStart(2, "0")}`;
      }
      nameEl.textContent = spec.name;
      zhEl.textContent = descText;
      slotEl.classList.remove("switching");
      restartProgressBar();
    };

    if (immediate) {
      applyContent();
    } else {
      slotEl.classList.add("switching");
      setTimeout(applyContent, 170);
    }
  }

  function startSpecimenCycle() {
    clearInterval(specTimer);
    document.getElementById("specimen-card")?.classList.remove("platen-paused");
    specTimer = setInterval(() => {
      let next = (specIdx + 1) % SPECIMENS.length;
      const isTofu = window.UnicodeApp?.isTofuGlyph;
      const hasLocal = window.UnicodeApp?.hasLocalPdfApi?.();
      if (typeof isTofu === "function" && !hasLocal) {
        for (let step = 0; step < SPECIMENS.length; step++) {
          const cand = (next + step) % SPECIMENS.length;
          if (!isTofu(SPECIMENS[cand].cp)) {
            next = cand;
            break;
          }
        }
      }
      specIdx = next;
      renderSpecimen(specIdx);
    }, 5200);
  }

  function renderQuickTags() {
    const container = document.getElementById("hero-quick-tags");
    if (!container) return;
    const lang = window.I18n?.getLang() || "zh";
    const list = QUICK_TRIES[lang] || QUICK_TRIES.zh;
    const lbl = window.I18n?.t("quick_try_label") || "Try:";
    container.innerHTML =
      `<span class="quick-try-label">${lbl}</span>` +
      list
        .map((item, i) =>
          item.tool
            ? `<button class="quick-try-pill" type="button" data-q-tool="${item.tool}" style="color:var(--accent)">${item.label}</button>`
            : `<button class="quick-try-pill" type="button" data-q-idx="${i}">${item.label}</button>`
        )
        .join("");

    container.querySelectorAll(".quick-try-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.qTool) {
          window.UnicodeTools?.openTool?.(btn.dataset.qTool);
          return;
        }
        const item = list[Number(btn.dataset.qIdx)];
        if (item?.query) {
          window.UnicodeApp?.enterWorkspace({ query: item.query });
        }
      });
    });
  }

  function renderCuratedStrips() {
    const container = document.getElementById("curated-strips-grid");
    if (!container) return;
    const lang = window.I18n?.getLang() || "zh";
    const isTofu = window.UnicodeApp?.isTofuGlyph;
    const fallbackChars = ["✦", "※", "∞", "◈"];
    container.innerHTML = CURATED_STRIPS.map((s, si) => {
      const chars = Array.from(s.glyphs.replace(/\s+/g, ""));
      const spansHtml = chars
        .map((ch, gi) => {
          const safe = typeof isTofu === "function" && isTofu(ch.codePointAt(0)) ? fallbackChars[gi % fallbackChars.length] : ch;
          return `<span class="strip-ch" style="--i:${gi}">${safe}</span>`;
        })
        .join("");
      return `
        <button class="strip-item" type="button" data-block-id="${s.blockId}" style="--si:${si}">
          <div class="strip-glyphs">${spansHtml}</div>
          <div>
            <div class="strip-title">${lang === "en" ? s.en : s.zh}</div>
            <div class="strip-range">${s.range}</div>
          </div>
        </button>
      `;
    }).join("");

    container.querySelectorAll(".strip-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bid = btn.dataset.blockId;
        window.UnicodeApp?.enterWorkspace({ blockId: bid });
      });
    });
  }

  function animateCounters() {
    const nums = document.querySelectorAll(".count-num[data-target]");
    nums.forEach((el) => {
      const target = Number(el.dataset.target || "0");
      const dur = 950;
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased).toLocaleString("en-US");
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  function initLanding() {
    canvas = document.getElementById("constellation-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const landingView = document.getElementById("landing-view");
    window.addEventListener("mousemove", (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      document.documentElement.style.setProperty("--mx", e.clientX + "px");
      document.documentElement.style.setProperty("--my", e.clientY + "px");
    });
    document.addEventListener("mouseleave", () => {
      mouse.active = false;
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) startLoop();
    });

    const tryPickCanvasGlyph = (e) => {
      if (!document.body.classList.contains("view-landing") || !hoveredParticle) return;
      if (e.target.closest("button, a, input, form, .specimen-platen, .curated-strips, .hero-metrics")) return;
      shockwaves.push({ x: hoveredParticle.x, y: hoveredParticle.y, r: 8, maxR: 76, alpha: 0.72 });
      startLoop();
    };
    canvas.addEventListener("click", tryPickCanvasGlyph);
    landingView.addEventListener("click", tryPickCanvasGlyph);

    const platen = document.getElementById("specimen-card");
    if (platen) {
      platen.addEventListener("mousemove", (e) => {
        const rect = platen.getBoundingClientRect();
        const rx = (e.clientX - rect.left) / rect.width;
        const ry = (e.clientY - rect.top) / rect.height;
        const tiltY = (rx - 0.5) * 9;
        const tiltX = (0.5 - ry) * 9;
        platen.style.transform = `perspective(900px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
        platen.style.setProperty("--px", Math.round(rx * 100) + "%");
        platen.style.setProperty("--py", Math.round(ry * 100) + "%");
      });
      platen.addEventListener("mouseenter", () => {
        clearInterval(specTimer);
        platen.classList.add("platen-paused");
      });
      platen.addEventListener("mouseleave", () => {
        platen.style.transform = "";
        platen.classList.remove("platen-paused");
        startSpecimenCycle();
      });
    }

    document.getElementById("spec-copy-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const spec = SPECIMENS[specIdx];
      const ch = String.fromCodePoint(spec.cp);
      const msg = window.I18n?.t("toast_copied", { text: `${ch} (${spec.name})` }) || `已复制 ${ch}`;
      window.UnicodeApp?.copyTextWithFeedback(ch, e.clientX, e.clientY, msg, ch);
    });

    document.querySelectorAll("[data-spec-font]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        specFont = btn.dataset.specFont || "default";
        document.querySelectorAll("[data-spec-font]").forEach((b) => b.classList.toggle("active", b === btn));
        renderSpecimen(specIdx, true);
      });
    });

    document.getElementById("spec-fontwall-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const spec = SPECIMENS[specIdx];
      window.UnicodeTools?.openFontWall?.({ c: spec.cp, n: spec.name });
    });

    document.getElementById("landing-atlas-btn")?.addEventListener("click", () => {
      window.UnicodeTools?.openBlockAtlas?.();
    });

    document.getElementById("spec-prev-btn")?.addEventListener("click", () => {
      specIdx = (specIdx - 1 + SPECIMENS.length) % SPECIMENS.length;
      renderSpecimen(specIdx);
      startSpecimenCycle();
    });
    document.getElementById("spec-next-btn")?.addEventListener("click", () => {
      specIdx = (specIdx + 1) % SPECIMENS.length;
      renderSpecimen(specIdx);
      startSpecimenCycle();
    });
    document.getElementById("spec-jump-btn")?.addEventListener("click", () => {
      const spec = SPECIMENS[specIdx];
      window.UnicodeApp?.enterWorkspace({ blockId: spec.blockId, selectCp: spec.cp });
    });

    document.getElementById("hero-search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = document.getElementById("hero-search-input")?.value.trim() || "";
      window.UnicodeApp?.enterWorkspace({ query: q });
    });

    document.getElementById("enter-workspace-btn")?.addEventListener("click", () => {
      window.UnicodeApp?.enterWorkspace({});
    });

    document.getElementById("hero-random-btn")?.addEventListener("click", () => {
      window.UnicodeApp?.enterWorkspace({ randomBlock: true });
    });

    window.I18n?.onChange(() => {
      renderSpecimen(specIdx, true);
      renderQuickTags();
      renderCuratedStrips();
    });

    refreshSafeGlyphPool();
    renderSpecimen(0, true);
    renderQuickTags();
    renderCuratedStrips();
    animateCounters();
    startSpecimenCycle();
    startLoop();
  }

  window.LandingCanvas = {
    init: initLanding,
    resume: startLoop,
    setBgMode,
    getBgMode,
    triggerRipple,
    refreshSafeGlyphPool,
  };
})();
