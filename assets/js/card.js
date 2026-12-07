/* Renderizador de tarjetas en <canvas>. La vista previa y el PNG usan el mismo dibujo. */
(function () {
  "use strict";
  var TV = (window.TV = window.TV || {});

  TV.FORMATS = {
    "1:1": { w: 1080, h: 1080, label: "Cuadrado", chip: "1:1" },
    "4:5": { w: 1080, h: 1350, label: "Vertical 4:5", chip: "4:5" },
    story: { w: 1080, h: 1920, label: "Historia", chip: "Historia" },
    "16:9": { w: 1600, h: 900, label: "Horizontal", chip: "16:9" },
  };

  TV.STYLES = {
    blanco: { name: "Blanco", bg: "#ffffff", text: "#161616", sec: "#7a7a7a", accent: "#b5654a", quote: "#efefec", arch: "#e4e1da", sun: "#f1efea", glow: "#ffffff", ref: "#f0f0ee" },
    piedra: { name: "Piedra", bg: "#e9e7e2", text: "#22211f", sec: "#77736b", accent: "#b5654a", quote: "#dfdcd5", arch: "#dcd8d0", sun: "#dedad2", glow: "#f6f5f2", ref: "#dedbd4" },
    carbon: { name: "Carbón", bg: "#151515", text: "#f3f3f1", sec: "#9b9b98", accent: "#c4785d", quote: "#202020", arch: "#222222", sun: "#232323", glow: "#3a3a39", ref: "#222221" },
    bosque: { name: "Bosque", bg: "#1f3a2e", text: "#f1efe6", sec: "#a9b9a9", accent: "#c9a98a", quote: "#284536", arch: "#284536", sun: "#2b4a3b", glow: "#3d6450", ref: "#27443a" },
    mar: { name: "Mar", bg: "#14304d", text: "#f2f4f7", sec: "#9fb3c8", accent: "#e0a98f", quote: "#1c3a59", arch: "#1d3b5a", sun: "#21405f", glow: "#2f5a85", ref: "#1b3755" },
    arcilla: { name: "Arcilla", bg: "#b5654a", text: "#fff8f2", sec: "#f3d2c3", accent: "#fff8f2", quote: "#bd6f54", arch: "#bf7257", sun: "#c4785d", glow: "#cf8a6e", ref: "#bc6c51" },
  };
  TV.STYLE_ORDER = ["blanco", "piedra", "carbon", "bosque", "mar", "arcilla"];

  TV.TEMPLATES = [
    { id: "simple", name: "Simple" },
    { id: "comillas", name: "Comillas", style: "blanco" },
    { id: "foto", name: "Foto" },
    { id: "horizonte", name: "Horizonte", style: "arcilla" },
    { id: "arco", name: "Arco", style: "piedra" },
    { id: "luz", name: "Luz", style: "mar" },
    { id: "capitular", name: "Capitular", style: "blanco" },
    { id: "cita", name: "Cita", style: "carbon" },
    { id: "marco", name: "Marco", style: "bosque" },
    { id: "tufoto", name: "Tu foto" },
  ];

  TV.FONTS = [
    { name: "Cormorant Garamond", cat: "Serif", w: 500, lh: 1.27, short: "Cormorant" },
    { name: "Lora", cat: "Serif", w: 400, lh: 1.42 },
    { name: "Playfair Display", cat: "Serif", w: 400, lh: 1.3 },
    { name: "EB Garamond", cat: "Serif", w: 400, lh: 1.3 },
    { name: "DM Serif Display", cat: "Serif", w: 400, lh: 1.25 },
    { name: "Inter", cat: "Sans", w: 400, lh: 1.35 },
    { name: "Manrope", cat: "Sans", w: 500, lh: 1.38 },
    { name: "Montserrat", cat: "Sans", w: 500, lh: 1.38 },
    { name: "Caveat", cat: "Manuscrita", w: 500, lh: 1.2 },
    { name: "Dancing Script", cat: "Manuscrita", w: 500, lh: 1.25 },
  ];

  TV.fontInfo = function (name) {
    for (var i = 0; i < TV.FONTS.length; i++) if (TV.FONTS[i].name === name) return TV.FONTS[i];
    return { name: name, cat: "Google Fonts", w: 400, lh: 1.32 };
  };

  /* Carga cualquier fuente de Google Fonts antes de dibujar */
  var loadedCss = {};
  TV.ensureFont = function (name, weights) {
    var info = TV.fontInfo(name);
    var w = info.w;
    if (!loadedCss[name] && !document.querySelector('link[data-font="' + name + '"]')) {
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.dataset.font = name;
      l.href =
        "https://fonts.googleapis.com/css2?family=" +
        encodeURIComponent(name).replace(/%20/g, "+") +
        ":ital,wght@0,400;0,500;0,600;1,400;1,500&display=swap";
      document.head.appendChild(l);
      loadedCss[name] = new Promise(function (res) {
        l.onload = res;
        l.onerror = res;
      });
    }
    return Promise.resolve(loadedCss[name]).then(function () {
      return Promise.all([
        document.fonts.load(w + ' 40px "' + name + '"'),
        document.fonts.load("italic " + w + ' 40px "' + name + '"'),
      ]).then(function (r) {
        return r[0].length > 0;
      });
    });
  };

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function setLS(ctx, px) {
    if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px";
  }

  /* ---------- Maquetación del texto ---------- */
  /* segments: [{n: número|null, text}] → tokens de palabras con superíndices */
  function tokenize(segments) {
    var tokens = [];
    segments.forEach(function (seg) {
      var words = seg.text.split(/\s+/).filter(Boolean);
      words.forEach(function (w, i) {
        tokens.push({ word: w, sup: i === 0 && seg.n != null ? String(seg.n) : null });
      });
    });
    return tokens;
  }

  function layout(ctx, tokens, font, size, maxW, firstIndent) {
    var info = TV.fontInfo(font);
    var main = info.w + " " + size + 'px "' + font + '"';
    var supF = "500 " + Math.round(size * 0.48) + 'px "Inter"';
    var italic = ctx.__italic ? "italic " : "";
    ctx.font = italic + main;
    var space = ctx.measureText(" ").width;
    var lines = [];
    var line = [];
    var lw = 0;
    tokens.forEach(function (t) {
      ctx.font = italic + main;
      var ww = ctx.measureText(t.word).width;
      var sw = 0;
      if (t.sup) {
        ctx.font = supF;
        sw = ctx.measureText(t.sup).width + size * 0.12;
      }
      var tw = sw + ww;
      var avail = maxW - (lines.length === 0 ? firstIndent || 0 : 0);
      if (line.length && lw + space + tw > avail) {
        lines.push({ items: line, w: lw });
        line = [];
        lw = 0;
      }
      line.push({ t: t, ww: ww, sw: sw });
      lw += (line.length > 1 ? space : 0) + tw;
    });
    if (line.length) lines.push({ items: line, w: lw });
    return { lines: lines, space: space, main: italic + main, supF: supF, lh: size * info.lh, size: size };
  }

  function fit(ctx, tokens, font, maxSize, minSize, maxW, budgetH, fullH, indentFn) {
    var size = maxSize;
    var info = TV.fontInfo(font);
    var L;
    var step = Math.max(1, maxSize / 60);
    function heightOf(s) {
      L = layout(ctx, tokens, font, s, indentFn ? maxW - indentFn(s) : maxW, 0);
      return L.lines.length * s * info.lh;
    }
    while (size > minSize && heightOf(size) > budgetH) size -= step;
    var tooLong = false;
    if (size <= minSize) {
      size = Math.max(minSize, size);
      if (heightOf(size) > fullH) tooLong = true;
    } else heightOf(size);
    return { L: L, size: size, tooLong: tooLong };
  }

  function drawLines(ctx, L, x, y, maxW, align, color, supColor, rtl) {
    ctx.textBaseline = "alphabetic";
    var ascent = L.size * 0.78;
    L.lines.forEach(function (line, i) {
      var ly = y + i * L.lh + (L.lh - L.size) / 2 + ascent;
      var lx = align === "center" ? x + (maxW - line.w) / 2 : rtl ? x + maxW - line.w : x;
      var items = rtl ? line.items.slice().reverse() : line.items;
      items.forEach(function (it, j) {
        if (it.t.sup) {
          ctx.font = L.supF;
          ctx.fillStyle = supColor;
          ctx.fillText(it.t.sup, lx, ly - L.size * 0.36);
          lx += it.sw;
        }
        ctx.font = L.main;
        ctx.fillStyle = color;
        ctx.fillText(it.t.word, lx, ly);
        lx += it.ww + (j < items.length - 1 ? L.space : 0);
      });
    });
    return L.lines.length * L.lh;
  }

  function measureCite(ctx, text, size, ls) {
    ctx.font = "400 " + size + 'px "Inter"';
    setLS(ctx, ls);
    var w = ctx.measureText(text).width;
    setLS(ctx, 0);
    return w;
  }

  function drawCite(ctx, text, x, y, size, ls, color, align, boxW) {
    ctx.font = "400 " + size + 'px "Inter"';
    setLS(ctx, ls);
    ctx.fillStyle = color;
    ctx.textBaseline = "alphabetic";
    var w = ctx.measureText(text).width;
    var tx = align === "center" ? x + (boxW - w) / 2 : x;
    ctx.fillText(text, tx, y + size * 0.85);
    setLS(ctx, 0);
  }

  /* Dibuja la tarjeta completa. opts:
     w,h, template, style (clave), font, align, radius (px de referencia 640), segments,
     citation, numbers, photo (HTMLImageElement), brand, rtl */
  TV.drawCard = function (canvas, o) {
    var W = o.w,
      H = o.h;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.direction = o.rtl ? "rtl" : "ltr";
    ctx.direction = "ltr";

    var S = Math.min(W, H);
    var k = S / 380;
    var tpl = o.template;
    var st = TV.STYLES[o.style] || TV.STYLES.blanco;
    var isPhoto = tpl === "foto" || tpl === "tufoto";
    var colText = isPhoto ? "#ffffff" : st.text;
    var colSec = isPhoto ? "rgba(255,255,255,0.7)" : st.sec;
    var align = tpl === "capitular" || tpl === "cita" ? "left" : o.align;

    ctx.save();
    roundRect(ctx, 0, 0, W, H, ((o.radius || 0) * S) / 640);
    ctx.clip();

    /* ----- Fondo ----- */
    ctx.fillStyle = isPhoto ? "#2a2a2a" : st.bg;
    ctx.fillRect(0, 0, W, H);

    if (tpl === "luz") {
      var g = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 1);
      ctx.save();
      ctx.translate(W / 2, 0);
      ctx.scale(W * 0.8, H * 0.7);
      g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, st.glow);
      g.addColorStop(1, st.bg);
      ctx.fillStyle = g;
      ctx.fillRect(-1, 0, 2, 2);
      ctx.restore();
    }

    if (isPhoto && o.photo && o.photo.complete && o.photo.naturalWidth) {
      var iw = o.photo.naturalWidth,
        ih = o.photo.naturalHeight;
      var sc = Math.max(W / iw, H / ih);
      ctx.drawImage(o.photo, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc);
    }
    if (isPhoto) {
      var vg = ctx.createLinearGradient(0, 0, 0, H);
      vg.addColorStop(0, "rgba(0,0,0,0.2)");
      vg.addColorStop(1, "rgba(0,0,0,0.65)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    if (tpl === "horizonte") {
      var d = 300 * k;
      ctx.fillStyle = st.sun;
      ctx.beginPath();
      ctx.arc(W / 2, H - 130 * k + d / 2, d / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hexA(st.sec, 0.33);
      ctx.fillRect(0, H - 80 * k, W, Math.max(1, k));
    }

    var archW = 260 * k;
    if (tpl === "arco") {
      var ax = (W - archW) / 2,
        ay = 40 * k;
      ctx.fillStyle = st.arch;
      ctx.beginPath();
      ctx.moveTo(ax, H + 2);
      ctx.lineTo(ax, ay + archW / 2);
      ctx.arc(W / 2, ay + archW / 2, archW / 2, Math.PI, 0);
      ctx.lineTo(ax + archW, H + 2);
      ctx.closePath();
      ctx.fill();
    }

    if (tpl === "comillas") {
      ctx.fillStyle = st.quote;
      ctx.font = '600 ' + 300 * k + 'px "Cormorant Garamond"';
      ctx.textBaseline = "top";
      ctx.fillText("“", 18 * k, -70 * k + 300 * k * 0.08);
    }

    if (tpl === "marco") {
      ctx.strokeStyle = hexA(st.sec, 0.4);
      ctx.lineWidth = Math.max(1, k);
      var ins = 16 * k + ctx.lineWidth / 2;
      ctx.strokeRect(ins, ins, W - ins * 2, H - ins * 2);
    }

    if (tpl === "cita" && o.bigRef) {
      ctx.fillStyle = st.ref;
      ctx.font = '600 ' + 250 * k + 'px "Cormorant Garamond"';
      ctx.textBaseline = "alphabetic";
      ctx.fillText(o.bigRef, -14 * k, H - 230 * k + 250 * k * 0.95);
    }

    /* ----- Caja de contenido por plantilla ----- */
    var P;
    var vAlign = "center";
    var maxR = 0.068;
    var gap = 16 * k;
    var citeSize = 10 * k;
    var citeLS = 1.4 * k;
    var upper = true;
    var divW = 22 * k;
    var divH = Math.max(1, k);
    switch (tpl) {
      case "simple":
        var p = 0.1125 * S;
        P = { t: p, r: p, b: p, l: p };
        maxR = 0.097;
        gap = 0.053 * S;
        citeSize = 0.026 * S;
        citeLS = 0.094 * citeSize;
        upper = false;
        divW = 0.058 * S;
        divH = Math.max(1, 0.0024 * S);
        break;
      case "comillas":
        P = { t: 46 * k, r: 46 * k, b: 46 * k, l: 46 * k };
        maxR = 0.079;
        break;
      case "foto":
      case "tufoto":
        P = { t: 46 * k, r: 46 * k, b: 46 * k, l: 46 * k };
        vAlign = "bottom";
        break;
      case "horizonte":
        P = { t: 60 * k, r: 46 * k, b: 140 * k, l: 46 * k };
        vAlign = "top";
        maxR = 0.071;
        break;
      case "arco":
        var side = (W - archW) / 2 + 20 * k;
        P = { t: 70 * k, r: side, b: 40 * k, l: side };
        break;
      case "luz":
        P = { t: 46 * k, r: 46 * k, b: 46 * k, l: 46 * k };
        break;
      case "capitular":
        P = { t: 44 * k, r: 44 * k, b: 44 * k, l: 44 * k };
        maxR = 0.074;
        gap = 18 * k;
        break;
      case "cita":
        P = { t: 50 * k, r: 46 * k, b: 46 * k, l: 46 * k };
        vAlign = "top";
        maxR = 0.074;
        break;
      case "marco":
        P = { t: 40 * k, r: 52 * k, b: (o.brand ? 70 : 40) * k, l: 52 * k };
        break;
      default:
        P = { t: 46 * k, r: 46 * k, b: 46 * k, l: 46 * k };
    }
    var boxW = W - P.l - P.r;
    var boxH = H - P.t - P.b;

    var citeText = upper ? o.citation.toUpperCase() : o.citation;
    var hasDivider = tpl !== "capitular";
    var tailH = (hasDivider ? gap + divH + gap : gap) + citeSize * 1.2;
    if (!o.citation) tailH = 0;

    /* Texto */
    var segs = o.segments.filter(function (s) {
      return s.text && s.text.trim();
    });
    if (!o.numbers)
      segs = [{ n: null, text: segs.map(function (s) { return s.text; }).join(" ") }];
    var dropCap = null;
    if (tpl === "capitular" && segs.length) {
      var first = segs[0].text.trim();
      var m = first.match(/^([«"“¿¡]*)(\p{L})/u);
      if (m) {
        dropCap = m[2];
        segs = segs.slice();
        segs[0] = { n: segs[0].n, text: m[1] + first.slice(m[0].length) };
      }
    }
    var tokens = tokenize(segs);
    ctx.__italic = tpl === "cita";

    var budget = (boxH - tailH) * 0.66;
    var minSize = 0.026 * S;
    var capW = 0;
    var indentFn = null;
    if (dropCap) {
      indentFn = function (s) {
        ctx.font = "500 " + s * 4 + 'px "Cormorant Garamond"';
        return ctx.measureText(dropCap).width + 10 * k * (s / (28 * k));
      };
    }
    var F = fit(ctx, tokens, o.font, maxR * S, minSize, boxW, budget, boxH - tailH, indentFn);
    if (dropCap) {
      capW = indentFn(F.size);
      var capH = F.size * 4 * (92 / 112);
      F.textH = Math.max(F.L.lines.length * F.L.lh, capH);
    } else F.textH = F.L.lines.length * F.L.lh;

    var blockH = F.textH + tailH;
    var y0 = P.t;
    if (vAlign === "center") y0 = P.t + Math.max(0, (boxH - blockH) / 2);
    if (vAlign === "bottom") y0 = P.t + Math.max(0, boxH - blockH);

    if (dropCap) {
      ctx.font = "500 " + F.size * 4 + 'px "Cormorant Garamond"';
      ctx.fillStyle = st.accent;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(dropCap, P.l, y0 + F.size * 4 * 0.66);
      drawLines(ctx, F.L, P.l + capW, y0, boxW - capW, "left", colText, colSec, false);
    } else {
      drawLines(ctx, F.L, P.l, y0, boxW, align, colText, colSec, o.rtl && align !== "center");
    }

    var y = y0 + F.textH;
    if (o.citation) {
      if (hasDivider) {
        y += gap;
        ctx.fillStyle = colSec;
        var dx = align === "center" ? P.l + (boxW - divW) / 2 : P.l;
        ctx.fillRect(dx, y, divW, divH);
        y += divH;
      }
      y += gap;
      drawCite(ctx, citeText, P.l, y, citeSize, citeLS, colSec, align, boxW);
    }

    if (tpl === "marco" && o.brand) {
      var bs = 9 * k;
      var label = o.brand.toUpperCase();
      var lw = measureCite(ctx, label, bs, 2 * k);
      ctx.font = "600 " + bs + 'px "Inter"';
      setLS(ctx, 2 * k);
      lw = ctx.measureText(label).width;
      var iconS = 13 * k;
      var total = iconS + 6 * k + lw;
      var bx = (W - total) / 2;
      var by = H - 58 * k + 1 * k;
      if (TV.ICONS && TV.ICONS.logo) {
        ctx.save();
        ctx.translate(bx, by - iconS / 2 + bs * 0.4);
        ctx.scale(iconS / 13, iconS / 13);
        ctx.fillStyle = st.sec;
        ctx.fill(new Path2D(TV.ICONS.logo[1]));
        ctx.restore();
      }
      ctx.fillStyle = st.sec;
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + iconS + 6 * k, by + bs * 0.45);
      setLS(ctx, 0);
    }

    ctx.restore();
    ctx.__italic = false;
    return { tooLong: F.tooLong, fontSize: F.size };
  };
})();
