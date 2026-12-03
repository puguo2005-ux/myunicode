/* ==========================================================================
   活字标本志 · On-Demand Unicode Web Font Loader
   Maps Unicode blocks to Google Fonts Noto families (with loli.net mirror
   fallback) and jsDelivr chunked CJK extension fonts (Plangothic / BabelStone).
   ========================================================================== */

(function () {
  const NOTO_EXACT = {
    "Tangut": ["Noto Serif Tangut"],
    "Tangut Components": ["Noto Serif Tangut"],
    "Tangut Supplement": ["Noto Serif Tangut"],
    "Tangut Components Supplement": ["Noto Serif Tangut"],
    "Nushu": ["Noto Traditional Nushu"],
    "Egyptian Hieroglyphs": ["Noto Sans Egyptian Hieroglyphs"],
    "Egyptian Hieroglyphs Extended-A": ["Noto Sans Egyptian Hieroglyphs"],
    "Egyptian Hieroglyph Format Controls": ["Noto Sans Egyptian Hieroglyphs"],
    "Anatolian Hieroglyphs": ["Noto Sans Anatolian Hieroglyphs"],
    "Cuneiform": ["Noto Sans Cuneiform"],
    "Cuneiform Numbers and Punctuation": ["Noto Sans Cuneiform"],
    "Early Dynastic Cuneiform": ["Noto Sans Cuneiform"],
    "Mayan Numerals": ["Noto Sans Mayan Numerals"],
    "Kaktovik Numerals": ["Noto Sans Kaktovik Numerals"],
    "Indic Siyaq Numbers": ["Noto Sans Indic Siyaq Numbers"],
    "Ottoman Siyaq Numbers": ["Noto Sans Arabic"],
    "Nag Mundari": ["Noto Sans Nag Mundari"],
    "Kawi": ["Noto Sans Kawi"],
    "Musical Symbols": ["Noto Music"],
    "Byzantine Musical Symbols": ["Noto Music"],
    "Ancient Greek Musical Notation": ["Noto Music"],
    "Znamenny Musical Notation": ["Noto Music"],
    "Emoticons": ["Noto Color Emoji"],
    "Miscellaneous Symbols and Pictographs": ["Noto Color Emoji", "Noto Sans Symbols 2"],
    "Supplemental Symbols and Pictographs": ["Noto Color Emoji", "Noto Sans Symbols 2"],
    "Symbols and Pictographs Extended-A": ["Noto Color Emoji", "Noto Sans Symbols 2"],
    "Transport and Map Symbols": ["Noto Color Emoji", "Noto Sans Symbols 2"],
    "Mathematical Operators": ["Noto Sans Math"],
    "Supplemental Mathematical Operators": ["Noto Sans Math"],
    "Miscellaneous Mathematical Symbols-A": ["Noto Sans Math"],
    "Miscellaneous Mathematical Symbols-B": ["Noto Sans Math"],
    "Mathematical Alphanumeric Symbols": ["Noto Sans Math"],
    "Arabic Mathematical Alphabetic Symbols": ["Noto Sans Math"],
    "Arrows": ["Noto Sans Symbols 2", "Noto Sans Math"],
    "Supplemental Arrows-A": ["Noto Sans Symbols 2", "Noto Sans Math"],
    "Supplemental Arrows-B": ["Noto Sans Symbols 2", "Noto Sans Math"],
    "Supplemental Arrows-C": ["Noto Sans Symbols 2", "Noto Sans Math"],
    "Miscellaneous Symbols and Arrows": ["Noto Sans Symbols 2", "Noto Sans Symbols"],
    "Miscellaneous Symbols": ["Noto Sans Symbols", "Noto Sans Symbols 2"],
    "Miscellaneous Technical": ["Noto Sans Symbols", "Noto Sans Symbols 2"],
    "Dingbats": ["Noto Sans Symbols", "Noto Sans Symbols 2"],
    "Ornamental Dingbats": ["Noto Sans Symbols 2"],
    "Geometric Shapes": ["Noto Sans Symbols 2", "Noto Sans Symbols"],
    "Geometric Shapes Extended": ["Noto Sans Symbols 2"],
    "Box Drawing": ["Noto Sans Mono"],
    "Block Elements": ["Noto Sans Mono"],
    "Symbols for Legacy Computing": ["Noto Sans Symbols 2"],
    "Symbols for Legacy Computing Supplement": ["Noto Sans Symbols 2"],
    "Alchemical Symbols": ["Noto Sans Symbols 2"],
    "Chess Symbols": ["Noto Sans Symbols 2"],
    "Mahjong Tiles": ["Noto Sans Symbols 2"],
    "Domino Tiles": ["Noto Sans Symbols 2"],
    "Playing Cards": ["Noto Sans Symbols 2"],
    "Braille Patterns": ["Noto Sans Symbols 2"],
    "Control Pictures": ["Noto Sans Symbols 2"],
    "Optical Character Recognition": ["Noto Sans Symbols 2"],
    "Enclosed Alphanumerics": ["Noto Sans Symbols 2"],
    "Enclosed Alphanumeric Supplement": ["Noto Sans Symbols 2"],
    "Yijing Hexagram Symbols": ["Noto Sans Symbols 2"],
    "Tai Xuan Jing Symbols": ["Noto Sans Symbols 2"],
    "Counting Rod Numerals": ["Noto Sans Symbols 2"],
    "Yi Syllables": ["Noto Sans Yi"],
    "Yi Radicals": ["Noto Sans Yi"],
    "Lisu": ["Noto Sans Lisu"],
    "Lisu Supplement": ["Noto Sans Lisu"],
    "Miao": ["Noto Sans Miao"],
    "Phags-pa": ["Noto Sans PhagsPa"],
    "Mongolian": ["Noto Sans Mongolian"],
    "Mongolian Supplement": ["Noto Sans Mongolian"],
    "Tibetan": ["Noto Serif Tibetan"],
    "Runic": ["Noto Sans Runic"],
    "Gothic": ["Noto Sans Gothic"],
    "Ogham": ["Noto Sans Ogham"],
    "Phoenician": ["Noto Sans Phoenician"],
    "Linear A": ["Noto Sans Linear A"],
    "Linear B Syllabary": ["Noto Sans Linear B"],
    "Linear B Ideograms": ["Noto Sans Linear B"],
    "Aegean Numbers": ["Noto Sans Linear B"],
    "Cypriot Syllabary": ["Noto Sans Cypriot"],
    "Cypro-Minoan": ["Noto Sans Cypro Minoan"],
    "Old Italic": ["Noto Sans Old Italic"],
    "Old Turkic": ["Noto Sans Old Turkic"],
    "Old Hungarian": ["Noto Sans Old Hungarian"],
    "Old Permic": ["Noto Sans Old Permic"],
    "Old Persian": ["Noto Sans Old Persian"],
    "Old South Arabian": ["Noto Sans Old South Arabian"],
    "Old North Arabian": ["Noto Sans Old North Arabian"],
    "Old Sogdian": ["Noto Sans Old Sogdian"],
    "Sogdian": ["Noto Sans Sogdian"],
    "Imperial Aramaic": ["Noto Sans Imperial Aramaic"],
    "Palmyrene": ["Noto Sans Palmyrene"],
    "Nabataean": ["Noto Sans Nabataean"],
    "Hatran": ["Noto Sans Hatran"],
    "Meroitic Hieroglyphs": ["Noto Sans Meroitic"],
    "Meroitic Cursive": ["Noto Sans Meroitic"],
    "Ugaritic": ["Noto Sans Ugaritic"],
    "Brahmi": ["Noto Sans Brahmi"],
    "Kharoshthi": ["Noto Sans Kharoshthi"],
    "Siddham": ["Noto Sans Siddham"],
    "Grantha": ["Noto Sans Grantha"],
    "Sharada": ["Noto Sans Sharada"],
    "Modi": ["Noto Sans Modi"],
    "Takri": ["Noto Sans Takri"],
    "Multani": ["Noto Sans Multani"],
    "Khudawadi": ["Noto Sans Khudawadi"],
    "Mahajani": ["Noto Sans Mahajani"],
    "Soyombo": ["Noto Sans Soyombo"],
    "Zanabazar Square": ["Noto Sans Zanabazar Square"],
    "Marchen": ["Noto Sans Marchen"],
    "Bhaiksuki": ["Noto Sans Bhaiksuki"],
    "Nandinagari": ["Noto Sans Nandinagari"],
    "Dives Akuru": ["Noto Sans Dives Akuru"],
    "Vithkuqi": ["Noto Sans Vithkuqi"],
    "Chorasmian": ["Noto Sans Chorasmian"],
    "Elymaic": ["Noto Sans Elymaic"],
    "Avestan": ["Noto Sans Avestan"],
    "Manichaean": ["Noto Sans Manichaean"],
    "Inscriptional Parthian": ["Noto Sans Inscriptional Parthian"],
    "Inscriptional Pahlavi": ["Noto Sans Inscriptional Pahlavi"],
    "Psalter Pahlavi": ["Noto Sans Psalter Pahlavi"],
    "Lycian": ["Noto Sans Lycian"],
    "Carian": ["Noto Sans Carian"],
    "Lydian": ["Noto Sans Lydian"],
    "Glagolitic": ["Noto Sans Glagolitic"],
    "Glagolitic Supplement": ["Noto Sans Glagolitic"],
    "Coptic": ["Noto Sans Coptic"],
    "Tifinagh": ["Noto Sans Tifinagh"],
    "Cherokee": ["Noto Sans Cherokee"],
    "Cherokee Supplement": ["Noto Sans Cherokee"],
    "Deseret": ["Noto Sans Deseret"],
    "Osage": ["Noto Sans Osage"],
    "Adlam": ["Noto Sans Adlam"],
    "Unified Canadian Aboriginal Syllabics": ["Noto Sans Canadian Aboriginal"],
    "Unified Canadian Aboriginal Syllabics Extended": ["Noto Sans Canadian Aboriginal"],
    "Unified Canadian Aboriginal Syllabics Extended-A": ["Noto Sans Canadian Aboriginal"],
    "Ethiopic": ["Noto Sans Ethiopic"],
    "Ethiopic Supplement": ["Noto Sans Ethiopic"],
    "Ethiopic Extended": ["Noto Sans Ethiopic"],
    "Ethiopic Extended-A": ["Noto Sans Ethiopic"],
    "Ethiopic Extended-B": ["Noto Sans Ethiopic"],
    "Armenian": ["Noto Sans Armenian"],
    "Georgian": ["Noto Sans Georgian"],
    "Georgian Supplement": ["Noto Sans Georgian"],
    "Georgian Extended": ["Noto Sans Georgian"],
    "Hebrew": ["Noto Sans Hebrew"],
    "Arabic": ["Noto Sans Arabic"],
    "Arabic Supplement": ["Noto Sans Arabic"],
    "Arabic Extended-A": ["Noto Sans Arabic"],
    "Arabic Extended-B": ["Noto Sans Arabic"],
    "Arabic Extended-C": ["Noto Sans Arabic"],
    "Arabic Presentation Forms-A": ["Noto Sans Arabic"],
    "Arabic Presentation Forms-B": ["Noto Sans Arabic"],
    "Syriac": ["Noto Sans Syriac"],
    "Syriac Supplement": ["Noto Sans Syriac"],
    "Thaana": ["Noto Sans Thaana"],
    "Devanagari": ["Noto Sans Devanagari"],
    "Devanagari Extended": ["Noto Sans Devanagari"],
    "Devanagari Extended-A": ["Noto Sans Devanagari"],
    "Bengali": ["Noto Sans Bengali"],
    "Gurmukhi": ["Noto Sans Gurmukhi"],
    "Gujarati": ["Noto Sans Gujarati"],
    "Oriya": ["Noto Sans Oriya"],
    "Tamil": ["Noto Sans Tamil"],
    "Tamil Supplement": ["Noto Sans Tamil Supplement"],
    "Telugu": ["Noto Sans Telugu"],
    "Kannada": ["Noto Sans Kannada"],
    "Malayalam": ["Noto Sans Malayalam"],
    "Sinhala": ["Noto Sans Sinhala"],
    "Sinhala Archaic Numbers": ["Noto Sans Sinhala"],
    "Thai": ["Noto Sans Thai"],
    "Lao": ["Noto Sans Lao"],
    "Myanmar": ["Noto Sans Myanmar"],
    "Myanmar Extended-A": ["Noto Sans Myanmar"],
    "Myanmar Extended-B": ["Noto Sans Myanmar"],
    "Khmer": ["Noto Sans Khmer"],
    "Khmer Symbols": ["Noto Sans Khmer"],
    "Javanese": ["Noto Sans Javanese"],
    "Balinese": ["Noto Sans Balinese"],
    "Sundanese": ["Noto Sans Sundanese"],
    "Sundanese Supplement": ["Noto Sans Sundanese"],
    "Cham": ["Noto Sans Cham"],
    "Tai Viet": ["Noto Sans Tai Viet"],
    "Tai Le": ["Noto Sans Tai Le"],
    "New Tai Lue": ["Noto Sans New Tai Lue"],
    "Tai Tham": ["Noto Sans Tai Tham"],
    "Buginese": ["Noto Sans Buginese"],
    "Batak": ["Noto Sans Batak"],
    "Rejang": ["Noto Sans Rejang"],
    "Kayah Li": ["Noto Sans Kayah Li"],
    "Lepcha": ["Noto Sans Lepcha"],
    "Ol Chiki": ["Noto Sans Ol Chiki"],
    "Vai": ["Noto Sans Vai"],
    "Bamum": ["Noto Sans Bamum"],
    "Bamum Supplement": ["Noto Sans Bamum"],
    "Meetei Mayek": ["Noto Sans Meetei Mayek"],
    "Meetei Mayek Extensions": ["Noto Sans Meetei Mayek"],
    "Saurashtra": ["Noto Sans Saurashtra"],
    "Syloti Nagri": ["Noto Sans Syloti Nagri"],
    "Samaritan": ["Noto Sans Samaritan"],
    "Mandaic": ["Noto Sans Mandaic"],
    "NKo": ["Noto Sans NKo"],
    "Osmanya": ["Noto Sans Osmanya"],
    "Shavian": ["Noto Sans Shavian"],
    "Greek and Coptic": ["Noto Sans"],
    "Greek Extended": ["Noto Sans"],
    "Cyrillic": ["Noto Sans"],
    "Cyrillic Supplement": ["Noto Sans"],
    "Cyrillic Extended-A": ["Noto Sans"],
    "Cyrillic Extended-B": ["Noto Sans"],
    "Cyrillic Extended-C": ["Noto Sans"],
    "Cyrillic Extended-D": ["Noto Sans"],
    "Latin Extended-C": ["Noto Sans"],
    "Latin Extended-D": ["Noto Sans"],
    "Latin Extended-E": ["Noto Sans"],
    "Latin Extended-F": ["Noto Sans"],
    "Latin Extended-G": ["Noto Sans"],
    "IPA Extensions": ["Noto Sans"],
    "Phonetic Extensions": ["Noto Sans"],
    "Phonetic Extensions Supplement": ["Noto Sans"],
    "Combining Diacritical Marks": ["Noto Sans"],
    "Combining Diacritical Marks Supplement": ["Noto Sans"],
    "Combining Diacritical Marks Extended": ["Noto Sans"],
    "Combining Diacritical Marks for Symbols": ["Noto Sans Symbols 2"],
    "Sutton SignWriting": ["Noto Sans SignWriting"],
    "Phaistos Disc": ["Noto Sans Symbols 2"],
    "Ancient Symbols": ["Noto Sans Symbols 2"],
    "Ancient Greek Numbers": ["Noto Sans Symbols 2"],
    "Carian": ["Noto Sans Carian"],
  };

  const CJK_BLOCKS = new Set([
    "CJK Unified Ideographs",
    "CJK Unified Ideographs Extension A",
    "CJK Unified Ideographs Extension B",
    "CJK Unified Ideographs Extension C",
    "CJK Unified Ideographs Extension D",
    "CJK Unified Ideographs Extension E",
    "CJK Unified Ideographs Extension F",
    "CJK Unified Ideographs Extension G",
    "CJK Unified Ideographs Extension H",
    "CJK Unified Ideographs Extension I",
    "CJK Unified Ideographs Extension J",
    "CJK Compatibility Ideographs",
    "CJK Compatibility Ideographs Supplement",
    "CJK Radicals Supplement",
    "Kangxi Radicals",
    "CJK Strokes",
  ]);

  const JSDELIVR_CSS = {
    plangothic: "https://cdn.jsdelivr.net/npm/@free-fonts/plangothic@latest/plangothic.css",
    babelstone: "https://cdn.jsdelivr.net/npm/@free-fonts/babelstone-han@1.1.0/babelstone-han.css",
  };

  const loadedUrls = new Map(); // url -> 'loading' | 'loaded' | 'error'
  const loadedFamilies = new Set();

  function getFontFamiliesForBlock(blockMeta) {
    if (!blockMeta) return [];
    const name = blockMeta.name || "";
    if (CJK_BLOCKS.has(name)) {
      return ["Plangothic", "BabelStone Han Basic", "BabelStone Han Extra"];
    }
    if (NOTO_EXACT[name]) {
      return NOTO_EXACT[name];
    }
    // Heuristic fallback by plane / name keywords
    if (/Tangut/i.test(name)) return ["Noto Serif Tangut"];
    if (/Hieroglyph/i.test(name)) return ["Noto Sans Egyptian Hieroglyphs"];
    if (/Cuneiform/i.test(name)) return ["Noto Sans Cuneiform"];
    if (/Math/i.test(name)) return ["Noto Sans Math"];
    if (/Music|Musical/i.test(name)) return ["Noto Music"];
    if (/Emoji|Pictograph|Emoticon/i.test(name)) return ["Noto Color Emoji", "Noto Sans Symbols 2"];
    if (/Arrow|Symbol|Shape|Dingbat/i.test(name)) return ["Noto Sans Symbols 2", "Noto Sans Symbols"];
    if (/Arabic/i.test(name)) return ["Noto Sans Arabic"];
    if (/Hangul/i.test(name)) return ["Noto Sans KR"];
    if (/Hiragana|Katakana|Kana|Kanbun/i.test(name)) return ["Noto Sans JP"];
    return [];
  }

  function injectStylesheet(url, fallbackUrl = null) {
    if (loadedUrls.has(url)) {
      return Promise.resolve(loadedUrls.get(url) === "loaded");
    }
    loadedUrls.set(url, "loading");
    return new Promise((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = url;
      link.onload = () => {
        loadedUrls.set(url, "loaded");
        resolve(true);
      };
      link.onerror = () => {
        loadedUrls.set(url, "error");
        if (fallbackUrl) {
          injectStylesheet(fallbackUrl, null).then(resolve);
        } else {
          resolve(false);
        }
      };
      document.head.appendChild(link);
    });
  }

  function googleFontsUrl(family, host = "fonts.googleapis.com") {
    const q = encodeURIComponent(family).replace(/%20/g, "+");
    return `https://${host}/css2?family=${q}&display=swap`;
  }

  async function ensureBlockFonts(blockMeta, onStatus, onLoaded) {
    const families = getFontFamiliesForBlock(blockMeta);
    if (!families.length) {
      document.documentElement.style.removeProperty("--block-font-family");
      onStatus?.("");
      return;
    }

    const quoted = families.map((f) => `"${f}"`).join(", ");
    document.documentElement.style.setProperty(
      "--block-font-family",
      `${quoted}, "Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", sans-serif`
    );

    const allReady = families.every((f) => loadedFamilies.has(f));
    if (allReady) {
      onStatus?.(`字体已就绪：${families[0]}`);
      return;
    }

    onStatus?.(`正在按需加载字体：${families[0]}…`);

    const tasks = [];
    const isCjk = CJK_BLOCKS.has(blockMeta?.name || "");
    if (isCjk) {
      tasks.push(injectStylesheet(JSDELIVR_CSS.plangothic));
      tasks.push(injectStylesheet(JSDELIVR_CSS.babelstone));
    } else {
      for (const fam of families) {
        const primary = googleFontsUrl(fam, "fonts.googleapis.com");
        const mirror = googleFontsUrl(fam, "fonts.loli.net");
        tasks.push(
          injectStylesheet(primary, mirror).then((ok) => {
            if (ok) loadedFamilies.add(fam);
            return ok;
          })
        );
      }
    }

    const results = await Promise.all(tasks);
    if (isCjk && results.some(Boolean)) {
      families.forEach((f) => loadedFamilies.add(f));
    }

    // Wait briefly for browser font face parsing
    if (document.fonts && document.fonts.ready) {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 2500)),
        ]);
      } catch {}
    }

    if (results.some(Boolean)) {
      onStatus?.(`已启用字体：${families[0]}`);
      onLoaded?.(families);
    } else {
      onStatus?.("");
    }
  }

  window.UnicodeFonts = {
    getFontFamiliesForBlock,
    ensureBlockFonts,
  };
})();
