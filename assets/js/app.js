/* Editor de tarjetas */
(function () {
  "use strict";
  var TV = window.TV;
  var B = TV.bible;
  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };
  var isMobile = function () {
    return matchMedia("(max-width: 959px)").matches;
  };

  /* ---------- Estado ---------- */
  var LS_PREFS = "tv.prefs.v2";
  var DEFAULTS = {
    lang: "spa",
    version: "bolls_NTV",
    format: "1:1",
    style: "blanco",
    template: "simple",
    font: "Cormorant Garamond",
    align: "center",
    radius: 24,
    numbers: false,
    showVersion: true,
    brand: "",
    defNTV: true,
  };
  var prefs = Object.assign({}, DEFAULTS);
  try {
    var saved = JSON.parse(localStorage.getItem(LS_PREFS) || "null");
    if (saved) {
      Object.assign(prefs, saved);
      /* Una sola vez: quien tenía el antiguo default (RV 1909) pasa a NTV */
      if (!saved.defNTV) {
        if (saved.version === "spa_r09") prefs.version = DEFAULTS.version;
        prefs.defNTV = true;
      }
    } else if (isMobile()) prefs.radius = 0;
  } catch (e) {}

  function savePrefs() {
    try {
      localStorage.setItem(LS_PREFS, JSON.stringify(prefs));
    } catch (e) {}
  }

  var S = {
    translations: [],
    tr: null, // traducción actual
    books: [],
    passage: null, // { bookId, bookName, ch, from, to, verses:[{n,text}], count }
    text: "",
    textEdited: false,
    photo: null,
    userPhoto: null,
    loading: false,
  };

  var el = {
    card: $("#card"),
    cardWrap: $("#cardWrap"),
    cardLoading: $("#cardLoading"),
    meta: $("#meta"),
    tooLong: $("#tooLong"),
    q: $("#q"),
    ghost: $("#ghost"),
    searchField: $("#searchField"),
    status: $("#qStatus"),
    ac: $("#ac"),
    acList: $("#acList"),
    qMsg: $("#qMsg"),
    net: $("#netError"),
    lang: $("#lang"),
    version: $("#version"),
    vtag: $("#vtag"),
    text: $("#text"),
    skeleton: $("#textSkeleton"),
    numbers: $("#numbers"),
    showVersion: $("#showVersion"),
    templates: $("#templates"),
    tplHint: $("#tplHint"),
    swatches: $("#swatches"),
    fontChips: $("#fontChips"),
    fontBtn: $("#fontBtn"),
    fontPop: $("#fontPop"),
    fontQ: $("#fontQ"),
    fontList: $("#fontList"),
    fontSample: $("#fontSample"),
    fontValue: $("#fontValue"),
    radius: $("#radius"),
    radiusHint: $("#radiusHint"),
    radiusNote: $("#radiusNote"),
    panel: $("#panel"),
    toasts: $("#toasts"),
    photoInput: $("#photoInput"),
    brandField: $("#brandField"),
    brand: $("#brand"),
  };

  /* ---------- Íconos ---------- */
  function paintIcons(root) {
    $$("[data-icon]", root).forEach(function (n) {
      if (n.__ic) return;
      n.__ic = true;
      n.insertAdjacentHTML("afterbegin", TV.icon(n.dataset.icon, +n.dataset.size || 16));
    });
  }

  /* ---------- Toasts ---------- */
  function toast(msg) {
    var t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = TV.icon("check", 16) + "<span></span>";
    t.lastChild.textContent = msg;
    el.toasts.appendChild(t);
    setTimeout(function () {
      t.classList.add("out");
      setTimeout(function () {
        t.remove();
      }, 220);
    }, 2200);
  }

  /* ---------- Controles: construcción ---------- */
  function buildFormats() {
    $$("[data-formats]").forEach(function (box) {
      box.setAttribute("role", "radiogroup");
      box.setAttribute("aria-label", "Formato");
      box.innerHTML = Object.keys(TV.FORMATS)
        .map(function (k) {
          return '<button type="button" class="chip" role="radio" data-format="' + k + '">' + TV.FORMATS[k].chip + "</button>";
        })
        .join("");
    });
  }

  var THUMBS = {
    simple: '<i style="left:11px;top:24px;width:30px;background:#161616"></i><i style="left:15px;top:30px;width:22px;background:#161616"></i>',
    comillas: '<span class="q">“</span><i style="left:13px;top:30px;width:26px;background:#161616"></i>',
    foto: '<i style="left:11px;top:38px;width:30px;background:#fff"></i>',
    horizonte: '<span class="sun"></span><i style="left:11px;top:16px;width:30px;background:#fff8f2"></i>',
    arco: '<span class="arch"></span><i style="left:17px;top:30px;width:18px;background:#22211f"></i>',
    luz: '<i style="left:11px;top:27px;width:30px;background:#f2f4f7"></i>',
    capitular: '<span class="cap">T</span><i style="left:28px;top:22px;width:20px;background:#161616"></i><i style="left:28px;top:29px;width:16px;background:#161616"></i>',
    cita: '<span class="ref">3:16</span><i style="left:10px;top:14px;width:30px;background:#f3f3f1"></i>',
    marco: '<span class="frame"></span><i style="left:12px;top:26px;width:28px;background:#f1efe6"></i>',
    tufoto: TV.icon("upload", 20),
  };

  function buildTemplates() {
    el.templates.innerHTML = TV.TEMPLATES.map(function (t) {
      return (
        '<button type="button" class="tpl" role="radio" data-tpl="' + t.id + '" aria-label="Plantilla ' + t.name + '">' +
        '<span class="tpl-ring"><span class="th th-' + t.id + '">' + THUMBS[t.id] + "</span></span>" +
        "<span>" + t.name + "</span></button>"
      );
    }).join("");
  }

  function buildSwatches() {
    el.swatches.innerHTML = TV.STYLE_ORDER.map(function (k) {
      var s = TV.STYLES[k];
      return '<button type="button" class="sw" role="radio" data-style="' + k + '" aria-label="Estilo ' + s.name + '" title="' + s.name + '"><span style="background:' + s.bg + '"></span></button>';
    }).join("");
  }

  function buildFontChips() {
    var list = ["Cormorant Garamond", "Lora", "Inter"];
    if (list.indexOf(prefs.font) === -1) list[2] = prefs.font;
    el.fontChips.innerHTML = list
      .map(function (f) {
        var info = TV.fontInfo(f);
        return '<button type="button" class="chip" data-font="' + f + '" style="font-family:\'' + f + "'\">Aa " + (info.short || f) + "</button>";
      })
      .join("");
  }

  function buildFontList(filter) {
    var q = B.norm(filter || "");
    var html = "";
    var cats = ["Serif", "Sans", "Manuscrita"];
    var any = false;
    cats.forEach(function (c) {
      var items = TV.FONTS.filter(function (f) {
        return f.cat === c && (!q || B.norm(f.name).indexOf(q) > -1);
      });
      if (!items.length) return;
      any = true;
      html += '<div class="font-group">' + c + "</div>";
      items.forEach(function (f) {
        html += fontOpt(f.name, f.w);
      });
    });
    if (q && !TV.FONTS.some(function (f) { return B.norm(f.name) === q; })) {
      var name = filter.trim().replace(/\s+/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); });
      html += '<div class="font-group">Google Fonts</div>' + fontOpt(name, 400, true);
      any = true;
    }
    el.fontList.innerHTML = any ? html : "";
    paintIcons(el.fontList);
    TV.FONTS.forEach(function (f) {
      TV.ensureFont(f.name);
    });
  }
  function fontOpt(name, w, remote) {
    return (
      '<button type="button" class="font-opt" role="option" data-font="' + name.replace(/"/g, "") + '" aria-selected="' + (prefs.font === name) + '">' +
      '<span style="font-family:\'' + name.replace(/'/g, "") + "',var(--sans);font-weight:" + (w === 500 && name === "Cormorant Garamond" ? 600 : w) + '">' + (remote ? "Usar “" + name + "”" : name) + "</span>" +
      TV.icon("check", 16) + "</button>"
    );
  }

  /* ---------- Sincronizar interfaz con el estado ---------- */
  function syncUI() {
    $$("[data-format]").forEach(function (b) {
      b.setAttribute("aria-checked", b.dataset.format === prefs.format);
    });
    $$("[data-tpl]").forEach(function (b) {
      b.setAttribute("aria-checked", b.dataset.tpl === prefs.template);
    });
    $$("[data-style]").forEach(function (b) {
      b.setAttribute("aria-checked", b.dataset.style === prefs.style);
    });
    var photoTpl = prefs.template === "foto" || prefs.template === "tufoto";
    el.swatches.classList.toggle("is-disabled", photoTpl);
    var t = TV.TEMPLATES.filter(function (x) {
      return x.id === prefs.template;
    })[0];
    el.tplHint.textContent = t ? t.name : "";
    el.brandField.hidden = prefs.template !== "marco";
    if (document.activeElement !== el.brand) el.brand.value = prefs.brand;

    $$("[data-align]").forEach(function (b) {
      b.setAttribute("aria-checked", b.dataset.align === prefs.align);
    });
    var fixedAlign = prefs.template === "capitular" || prefs.template === "cita";
    $(".segmented").classList.toggle("is-disabled", fixedAlign);

    el.radius.value = prefs.radius;
    el.radius.style.setProperty("--p", (prefs.radius / 48) * 100 + "%");
    el.radiusHint.textContent = prefs.radius + " px";
    el.radiusNote.hidden = !prefs.radius;
    el.numbers.checked = prefs.numbers;
    el.showVersion.checked = prefs.showVersion;

    var info = TV.fontInfo(prefs.font);
    el.fontSample.style.fontFamily = "'" + prefs.font + "', var(--serif)";
    el.fontValue.textContent = prefs.font;
    buildFontChips();
    $$("#fontChips [data-font]").forEach(function (b) {
      b.setAttribute("aria-checked", b.dataset.font === prefs.font);
      b.setAttribute("role", "radio");
    });
    if (S.tr) el.vtag.textContent = S.tr.shortName || S.tr.id;
    var f = TV.FORMATS[prefs.format];
    el.meta.textContent = f.label + " · " + f.w + " × " + f.h;
    void info;
  }

  function setPref(patch) {
    Object.assign(prefs, patch);
    savePrefs();
    syncUI();
    sizePreview();
    scheduleDraw();
  }

  /* ---------- Tamaño de la vista previa ---------- */
  function sizePreview() {
    var f = TV.FORMATS[prefs.format];
    var stage = $(".stage");
    var w, h;
    if (isMobile()) {
      var avail = stage.clientWidth - 40;
      var maxH = Math.max(320, window.innerHeight * 0.6);
      w = avail;
      h = (w * f.h) / f.w;
      if (h > maxH) {
        h = maxH;
        w = (h * f.w) / f.h;
      }
    } else {
      var boxW = Math.min(stage.clientWidth, 800);
      var boxH = stage.clientHeight - 170 - (el.tooLong.hidden ? 0 : 40);
      var sc = Math.min(boxW / f.w, boxH / f.h, 640 / Math.min(f.w, f.h));
      w = f.w * sc;
      h = f.h * sc;
    }
    el.cardWrap.style.width = Math.round(w) + "px";
    el.cardWrap.style.height = Math.round(h) + "px";
  }

  /* ---------- Texto y cita ---------- */
  function bookName(id) {
    var b = S.books.filter(function (x) {
      return x.id === id;
    })[0];
    return b ? b.commonName || b.name : id;
  }

  function citation() {
    var p = S.passage;
    if (!p) return "";
    var c = B.refLabel(p.bookName, p.ch, p.from, p.to);
    if (prefs.showVersion && S.tr) c += " · " + (S.tr.shortName || S.tr.id);
    return c;
  }

  function segments() {
    var p = S.passage;
    if (!p) return [{ n: null, text: S.text }];
    if (!S.textEdited) return p.verses.map(function (v) { return { n: v.n, text: v.text }; });
    if (!prefs.numbers || p.verses.length < 2) return [{ n: p.verses.length === 1 ? p.verses[0].n : null, text: S.text }];
    /* Texto editado: ubica el inicio de cada versículo para conservar los números */
    var txt = S.text;
    var norm = B.norm(txt);
    var cuts = [];
    var pos = 0;
    p.verses.forEach(function (v) {
      var probe = B.norm(v.text).slice(0, 14);
      var i = probe ? norm.indexOf(probe, pos) : -1;
      if (i > -1) {
        cuts.push({ n: v.n, i: i });
        pos = i + probe.length;
      }
    });
    if (!cuts.length) return [{ n: null, text: txt }];
    var out = [];
    if (cuts[0].i > 0) out.push({ n: null, text: txt.slice(0, cuts[0].i) });
    cuts.forEach(function (c, j) {
      out.push({ n: c.n, text: txt.slice(c.i, j + 1 < cuts.length ? cuts[j + 1].i : undefined) });
    });
    return out;
  }

  function cardOptions(fmt) {
    var f = TV.FORMATS[fmt || prefs.format];
    var tpl = prefs.template;
    var p = S.passage;
    return {
      w: f.w,
      h: f.h,
      template: tpl,
      style: prefs.style,
      font: prefs.font,
      align: prefs.align,
      radius: prefs.radius,
      numbers: prefs.numbers,
      segments: segments(),
      citation: citation(),
      photo: tpl === "tufoto" ? S.userPhoto : S.photo,
      brand: prefs.brand,
      rtl: S.tr && S.tr.textDirection === "rtl",
      bigRef: p ? p.ch + (p.from ? ":" + p.from : "") : "",
    };
  }

  /* ---------- Dibujo ---------- */
  var drawQueued = false;
  function scheduleDraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(function () {
      drawQueued = false;
      draw();
    });
  }
  var fontReady = {};
  function draw() {
    var font = prefs.font;
    if (!fontReady[font]) {
      TV.ensureFont(font).then(function (ok) {
        fontReady[font] = true;
        if (!ok && TV.FONTS.every(function (f) { return f.name !== font; })) {
          toast("No se encontró esa fuente en Google Fonts");
          setPref({ font: DEFAULTS.font });
          return;
        }
        scheduleDraw();
      });
      if (!el.card.width) return;
    }
    var r = TV.drawCard(el.card, cardOptions());
    var wasHidden = el.tooLong.hidden;
    el.tooLong.hidden = !r.tooLong;
    if (wasHidden !== el.tooLong.hidden && !isMobile()) sizePreview();
    el.card.setAttribute("aria-label", "Tarjeta: " + S.text.slice(0, 120) + " — " + citation());
  }

  /* ---------- Estados de búsqueda ---------- */
  function setStatus(kind, msg) {
    el.searchField.classList.toggle("is-error", kind === "error");
    el.searchField.classList.toggle("is-warn", kind === "warn");
    el.status.className = "status" + (kind ? " on " + kind : "");
    el.status.innerHTML = kind === "loading" ? TV.icon("loader", 18) : kind === "error" ? TV.icon("alert", 18) : kind === "warn" ? TV.icon("bookX", 18) : "";
    if (msg) {
      el.qMsg.hidden = false;
      el.qMsg.className = "msg" + (kind === "warn" ? " warn" : "");
      el.qMsg.innerHTML = TV.icon(kind === "warn" ? "warn" : "alertSm", 16) + "<span></span>";
      el.qMsg.lastChild.textContent = msg;
    } else el.qMsg.hidden = true;
    $(".kbd.d-only").style.display = kind ? "none" : "";
  }

  var lastAction = null;
  function showNetError(retry) {
    lastAction = retry;
    el.net.hidden = false;
    setStatus(null);
  }

  function setLoading(on) {
    S.loading = on;
    el.skeleton.hidden = !on;
    if (on) setStatus("loading");
    else if (el.status.classList.contains("loading")) setStatus(null);
  }

  /* ---------- Carga de datos ---------- */
  var KNOWN = {
    spa_r09: { shortName: "R09", language: "spa", textDirection: "ltr", englishName: "Reina Valera 1909" },
    spa_rvg: { shortName: "RVG", language: "spa", textDirection: "ltr", englishName: "Reina Valera Gómez" },
    spa_v2p: { shortName: "V2P", language: "spa", textDirection: "ltr", englishName: "Valera 1602 Purificada" },
    eng_kjv: { shortName: "KJV", language: "eng", textDirection: "ltr", englishName: "King James Version" },
    bolls_RV1960: { shortName: "RVR1960", language: "spa", textDirection: "ltr", englishName: "Reina-Valera 1960" },
    bolls_NTV: { shortName: "NTV", language: "spa", textDirection: "ltr", englishName: "Nueva Traducción Viviente" },
    bolls_LBLA: { shortName: "LBLA", language: "spa", textDirection: "ltr", englishName: "La Biblia de las Américas" },
    BSB: { shortName: "BSB", language: "eng", textDirection: "ltr", englishName: "Berean Standard Bible" },
  };
  function loadTranslations() {
    return B.translations().then(function (list) {
      S.translations = list;
      fillLanguages();
      selectTranslation(prefs.version, true);
    });
  }

  function fillLanguages() {
    var langs = {};
    S.translations.forEach(function (t) {
      if (!langs[t.language]) langs[t.language] = { code: t.language, name: t.languageName || t.language, n: 0 };
      langs[t.language].n++;
    });
    var pri = ["spa", "eng", "por"];
    var arr = Object.keys(langs).map(function (k) {
      return langs[k];
    });
    arr.sort(function (a, b) {
      var pa = pri.indexOf(a.code),
        pb = pri.indexOf(b.code);
      if (pa > -1 || pb > -1) return (pa > -1 ? pa : 99) - (pb > -1 ? pb : 99);
      return a.name.localeCompare(b.name, "es");
    });
    var fixName = { spa: "Español", eng: "English", por: "Português" };
    el.lang.innerHTML = arr
      .map(function (l, i) {
        var nm = fixName[l.code] || l.name.charAt(0).toUpperCase() + l.name.slice(1);
        return (i === 3 ? '<option disabled>──────────</option>' : "") + '<option value="' + l.code + '">' + escapeHtml(nm) + "</option>";
      })
      .join("");
  }

  function versionShortLabel(t) {
    var map = { spa_r09: "RV 1909", spa_rvg: "RV Gómez", spa_v2p: "Valera 1602", eng_kjv: "KJV", ENGWEBP: "WEB" };
    return map[t.id] || t.shortName || t.englishName || t.name;
  }

  function fillVersions(lang) {
    var list = S.translations.filter(function (t) {
      return t.language === lang;
    });
    if (lang === "spa") {
      var order = ["bolls_NTV", "bolls_RV1960", "bolls_LBLA", "spa_r09", "spa_rvg", "spa_v2p", "spa_onbv", "spa_pdt", "spa_bes", "spa_bll", "spa_blm", "spa_vbl"];
      list.sort(function (a, b) {
        var ia = order.indexOf(a.id),
          ib = order.indexOf(b.id);
        return (ia > -1 ? ia : 99) - (ib > -1 ? ib : 99);
      });
    }
    var html = list
      .map(function (t) {
        return '<option value="' + t.id + '">' + escapeHtml(t.englishName || t.name) + " · " + escapeHtml(t.shortName || t.id) + "</option>";
      })
      .join("");
    if (lang === "spa")
      html += '<optgroup label="Próximamente"><option disabled>NVI</option></optgroup>';
    el.version.innerHTML = html;
    return list;
  }

  function selectTranslation(id, initial) {
    var t = S.translations.filter(function (x) {
      return x.id === id;
    })[0];
    if (!t) t = S.translations.filter(function (x) { return x.id === DEFAULTS.version; })[0] || S.translations[0];
    S.tr = t;
    prefs.lang = t.language;
    prefs.version = t.id;
    savePrefs();
    fillVersions(t.language);
    el.lang.value = t.language;
    el.version.value = t.id;
    // Mostrar sólo la sigla dentro del select (cerrado)
    labelSelectedVersion();
    el.version.title = (t.name || "") + (t.copyright ? " · " + t.copyright : t.license ? " · Licencia: " + t.license : "");
    updateCredits(t);
    el.text.dir = t.textDirection === "rtl" ? "rtl" : "ltr";
    syncUI();
    return B.books(t.id).then(function (books) {
      S.books = books;
      fillManualBooks();
      updateVOD();
      if (!initial && S.passage) {
        var has = books.some(function (b) {
          return b.id === S.passage.bookId;
        });
        if (has) return loadPassage({ bookId: S.passage.bookId, ch: S.passage.ch, from: S.passage.from, to: S.passage.to });
        bookUnavailable(S.passage.bookName);
      }
    });
  }

  var CREDITS_DEFAULT = null;
  function updateCredits(t) {
    var c = $(".stage .credits");
    if (!c) return;
    if (CREDITS_DEFAULT === null) CREDITS_DEFAULT = c.innerHTML;
    c.innerHTML = t && t.copyright
      ? escapeHtml(t.copyright) + ' Texto vía <a href="https://bolls.life" target="_blank" rel="noopener">bolls.life</a>'
      : CREDITS_DEFAULT;
  }

  function labelSelectedVersion() {
    $$("option", el.version).forEach(function (o) {
      if (!o.dataset.full) o.dataset.full = o.textContent;
      o.textContent = o.dataset.full;
    });
    var o = el.version.selectedOptions[0];
    if (o && S.tr) o.textContent = versionShortLabel(S.tr);
  }

  function bookUnavailable(name) {
    var nt = S.books.length && S.books.length <= 27;
    setStatus(
      "warn",
      nt
        ? "Esta versión solo incluye el Nuevo Testamento (" + S.books.length + " libros). Prueba NTV o RVR1960."
        : "Este libro no está disponible en esta versión. Prueba NTV o RVR1960."
    );
    void name;
  }

  var loadSeq = 0;
  function loadPassage(ref, opts) {
    opts = opts || {};
    var book = S.books.filter(function (b) {
      return b.id === ref.bookId;
    })[0];
    if (!book) {
      bookUnavailable(ref.bookId);
      return Promise.resolve();
    }
    if (ref.ch < book.first || ref.ch > book.last) {
      setStatus("error", "Ese capítulo no existe. " + (book.commonName || book.name) + " tiene " + book.chapters + " capítulos.");
      return Promise.resolve();
    }
    var seq = ++loadSeq;
    el.net.hidden = true;
    setLoading(true);
    return B.chapter(S.tr.id, book.id, ref.ch).then(
      function (c) {
        if (seq !== loadSeq) return;
        setLoading(false);
        var from = ref.from,
          to = ref.to;
        if (from && from > c.count) {
          setStatus("error", "Ese versículo no existe. " + (book.commonName || book.name) + " " + ref.ch + " tiene " + c.count + " versículos.");
          return;
        }
        if (to && to > c.count) to = c.count;
        var verses = c.verses.filter(function (v) {
          return !from || (v.n >= from && v.n <= (to || from));
        });
        S.passage = {
          bookId: book.id,
          bookName: book.commonName || book.name,
          ch: ref.ch,
          from: from || null,
          to: from ? to || from : null,
          verses: verses,
          count: c.count,
        };
        S.text = verses.map(function (v) {
          return v.text;
        }).join(" ");
        S.textEdited = false;
        el.text.value = S.text;
        setStatus(null);
        if (!opts.keepQuery) el.q.value = B.refLabel(S.passage.bookName, S.passage.ch, S.passage.from, S.passage.to).replace("–", "-");
        syncManual();
        pushRecent();
        scheduleDraw();
      },
      function (err) {
        if (seq !== loadSeq) return;
        setLoading(false);
        if (err.code === "notfound") bookUnavailable(ref.bookId);
        else
          showNetError(function () {
            loadPassage(ref, opts);
          });
      }
    );
  }

  /* ---------- Selección manual ---------- */
  function opts(n0, n1, sel) {
    var h = "";
    for (var i = n0; i <= n1; i++) h += '<option value="' + i + '"' + (i === sel ? " selected" : "") + ">" + i + "</option>";
    return h;
  }
  function fillManualBooks() {
    $("#mBook").innerHTML = S.books
      .map(function (b) {
        return '<option value="' + b.id + '">' + escapeHtml(b.commonName || b.name) + "</option>";
      })
      .join("");
    syncManual();
  }
  function syncManual() {
    var p = S.passage;
    if (!p || !S.books.length) return;
    var b = S.books.filter(function (x) { return x.id === p.bookId; })[0];
    if (!b) return;
    $("#mBook").value = b.id;
    $("#mCh").innerHTML = opts(b.first, b.last, p.ch);
    $("#mFrom").innerHTML = '<option value="">Todo</option>' + opts(1, p.count, p.from);
    $("#mTo").innerHTML = '<option value="">—</option>' + opts(p.from || 1, p.count, p.to);
    $("#mTo").disabled = !p.from;
  }

  /* ---------- Recientes / historial ---------- */
  function getLS(k, d) {
    try {
      return JSON.parse(localStorage.getItem(k) || "null") || d;
    } catch (e) {
      return d;
    }
  }
  function setLS(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  function pushRecent() {
    var p = S.passage;
    var label = B.refLabel(p.bookName, p.ch, p.from, p.to);
    var list = getLS("tv.recent", []).filter(function (r) {
      return r.label !== label;
    });
    list.unshift({ label: label, bookId: p.bookId, ch: p.ch, from: p.from, to: p.to, v: S.tr.shortName || S.tr.id });
    setLS("tv.recent", list.slice(0, 8));
  }

  /* ---------- Autocompletado ---------- */
  var ac = { mode: null, items: [], active: 0, grid: null, sel: null };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function boldPrefix(name, q) {
    var n = B.norm(name),
      nq = B.norm(q);
    var i = n.indexOf(nq);
    if (!nq || i === -1) {
      var w = n.split(" ").findIndex(function (x) { return x.indexOf(nq) === 0; });
      return escapeHtml(name);
    }
    return escapeHtml(name.slice(0, i)) + "<b>" + escapeHtml(name.slice(i, i + nq.length)) + "</b>" + escapeHtml(name.slice(i + nq.length));
  }

  function openAC(html) {
    el.acList.innerHTML = html;
    paintIcons(el.acList);
    el.ac.hidden = false;
    el.q.setAttribute("aria-expanded", "true");
  }
  function closeAC() {
    el.ac.hidden = true;
    ac.mode = null;
    el.ghost.innerHTML = "";
    el.q.setAttribute("aria-expanded", "false");
  }

  var acSeq = 0;
  function updateAC() {
    var v = el.q.value;
    el.ghost.innerHTML = "";
    if (!v.trim() || !S.books.length) return closeAC();
    var p = B.splitRef(v);
    var seq = ++acSeq;

    if (!p || !p.ch) {
      var books = B.matchBooks(S.books, p ? p.book : v).slice(0, 5);
      var rec = getLS("tv.recent", []).filter(function (r) {
        return B.norm(r.label).indexOf(B.norm(v)) === 0;
      }).slice(0, 3);
      ac.mode = "books";
      ac.items = books.map(function (b) {
        return { type: "book", book: b };
      }).concat(rec.map(function (r) {
        return { type: "recent", r: r };
      }));
      ac.active = 0;
      if (!ac.items.length) {
        openAC('<div class="ac-empty">No encontré ese libro en ' + escapeHtml(S.tr.shortName || "") + ".</div>");
        return;
      }
      var first = books[0];
      if (first) {
        var nm = first.commonName || first.name;
        if (B.norm(nm).indexOf(B.norm(v)) === 0 && v.length < nm.length) {
          el.ghost.innerHTML = '<span style="color:transparent">' + escapeHtml(v) + "</span><b>" + escapeHtml(nm.slice(v.length)) + "</b>";
          ac.ghostFull = nm;
        } else ac.ghostFull = null;
      }
      renderListAC();
      return;
    }

    var bk = B.matchBooks(S.books, p.book)[0];
    if (!bk) {
      openAC('<div class="ac-empty">No encontré ese libro en ' + escapeHtml(S.tr.shortName || "") + ".</div>");
      ac.mode = null;
      return;
    }
    if (p.ch < bk.first || p.ch > bk.last) {
      openAC('<div class="ac-empty">' + escapeHtml(bk.commonName || bk.name) + " tiene " + bk.chapters + " capítulos.</div>");
      ac.mode = null;
      return;
    }
    B.chapter(S.tr.id, bk.id, p.ch).then(
      function (c) {
        if (seq !== acSeq) return;
        if (!p.from) renderGridAC(bk, p.ch, c);
        else renderVersesAC(bk, p, c);
      },
      function () {
        if (seq !== acSeq) return;
        closeAC();
      }
    );
    if (!B.chapter.cached) {
      /* indicador sutil mientras llega el capítulo */
      if (el.ac.hidden) openAC('<div class="ac-empty">Cargando ' + escapeHtml((bk.commonName || bk.name) + " " + p.ch) + "…</div>");
    }
  }

  function renderListAC() {
    var html = "";
    var lastType = null;
    var v = el.q.value;
    ac.items.forEach(function (it, i) {
      if (it.type !== lastType) {
        html += '<div class="ac-group">' + (it.type === "book" ? "Libros" : "Recientes") + "</div>";
        lastType = it.type;
      }
      var cls = "ac-opt" + (i === ac.active ? " is-active" : "");
      if (it.type === "book") {
        var nm = it.book.commonName || it.book.name;
        html +=
          '<button type="button" role="option" class="' + cls + '" data-i="' + i + '" aria-selected="' + (i === ac.active) + '">' +
          TV.icon("book", 16) + '<span class="ac-text"><span class="ac-line">' + boldPrefix(nm, v) + "</span></span>" +
          '<span class="ac-meta">' + it.book.chapters + " cap.</span><kbd class=\"kbd\">↵</kbd></button>";
      } else {
        html +=
          '<button type="button" role="option" class="' + cls + '" data-i="' + i + '">' +
          TV.icon("clock", 16) + '<span class="ac-text"><span class="ac-line">' + boldPrefix(it.r.label, v) + "</span></span>" +
          '<span class="ac-meta">' + escapeHtml(it.r.v) + "</span></button>";
      }
    });
    openAC(html);
  }

  function renderGridAC(bk, ch, c) {
    ac.mode = "grid";
    var sel = ac.grid && ac.grid.bookId === bk.id && ac.grid.ch === ch ? ac.sel : null;
    ac.grid = { bookId: bk.id, ch: ch, count: c.count, name: bk.commonName || bk.name };
    ac.sel = sel;
    var cells = "";
    for (var i = 1; i <= c.count; i++) cells += '<button type="button" data-v="' + i + '">' + i + "</button>";
    openAC(
      '<div class="vg-head"><span class="ac-group" style="padding:0">' + escapeHtml(ac.grid.name + " " + ch) + ' · Elige versículo</span><span class="vg-hint">Arrastra para un rango</span></div>' +
        '<div class="vg" id="vg">' + cells + "</div>" +
        '<div class="ac-foot"><span id="vgLabel"></span><button type="button" class="use-btn" id="vgUse">Usar</button></div>'
    );
    paintGridSel();
  }

  function paintGridSel() {
    var g = ac.grid;
    var s = ac.sel;
    $$("#vg button").forEach(function (b) {
      var n = +b.dataset.v;
      b.classList.toggle("is-sel", !!s && n >= s[0] && n <= s[1]);
    });
    var lab = $("#vgLabel");
    if (lab) lab.textContent = s ? B.refLabel(g.name, g.ch, s[0], s[1]) : g.name + " " + g.ch + " completo";
  }

  function renderVersesAC(bk, p, c) {
    ac.mode = "verses";
    var name = bk.commonName || bk.name;
    var to = p.to && p.to >= p.from ? Math.min(p.to, c.count) : p.from;
    var items = [];
    if (p.from <= c.count) {
      items.push({ bookId: bk.id, name: name, ch: p.ch, from: p.from, to: to, c: c });
      if (to === p.from && p.from + 1 <= c.count) items.push({ bookId: bk.id, name: name, ch: p.ch, from: p.from, to: p.from + 1, c: c });
    }
    /* Libros "hermanos" (Juan → 1 Juan) con la misma cita */
    var sib = B.matchBooks(S.books, p.book).filter(function (b) {
      return b.id !== bk.id;
    }).slice(0, 1);
    ac.items = items;
    ac.active = 0;
    var tag = escapeHtml(S.tr.shortName || "");
    function row(it, i) {
      var vs = it.c.verses.filter(function (v) {
        return v.n >= it.from && v.n <= it.to;
      }).map(function (v) {
        return v.text;
      }).join(" ");
      return (
        '<button type="button" role="option" class="ac-opt' + (i === ac.active ? " is-active" : "") + '" data-i="' + i + '">' +
        TV.icon("verses", 16) +
        '<span class="ac-text"><span class="ac-line"><b>' + escapeHtml(it.name + " " + it.ch) + "</b>:" + it.from + (it.to !== it.from ? "–" + it.to : "") + "</span>" +
        '<span class="ac-prev">' + escapeHtml(vs) + "</span></span>" +
        '<span class="ac-meta">' + tag + "</span></button>"
      );
    }
    var draw = function () {
      var html = '<div class="ac-group">Versículos</div>' + ac.items.map(row).join("");
      if (!ac.items.length) html += '<div class="ac-empty">' + escapeHtml(name + " " + p.ch) + " tiene " + c.count + " versículos.</div>";
      html += '<button type="button" class="ac-foot muted" id="acWhole">' + TV.icon("bookOpen", 13) + escapeHtml(name + " " + p.ch) + " completo · " + c.count + " versículos</button>";
      openAC(html);
      ac.whole = { bookId: bk.id, ch: p.ch };
    };
    draw();
    if (sib.length) {
      var sb = sib[0];
      var seq = acSeq;
      if (p.ch <= sb.last)
        B.chapter(S.tr.id, sb.id, p.ch).then(function (c2) {
          if (seq !== acSeq || ac.mode !== "verses") return;
          if (p.from <= c2.count) {
            ac.items.push({ bookId: sb.id, name: sb.commonName || sb.name, ch: p.ch, from: p.from, to: Math.min(to, c2.count), c: c2 });
            draw();
          }
        }, function () {});
    }
  }

  function chooseItem(i) {
    var it = ac.items[i];
    if (!it) return;
    if (ac.mode === "books") {
      if (it.type === "book") {
        el.q.value = (it.book.commonName || it.book.name) + " ";
        el.q.focus();
        updateAC();
      } else {
        closeAC();
        loadPassage(it.r);
      }
    } else if (ac.mode === "verses") {
      closeAC();
      loadPassage({ bookId: it.bookId, ch: it.ch, from: it.from, to: it.to });
    }
  }

  function useGrid() {
    var g = ac.grid;
    var s = ac.sel;
    closeAC();
    loadPassage({ bookId: g.bookId, ch: g.ch, from: s ? s[0] : null, to: s ? s[1] : null });
  }

  function submitQuery() {
    var v = el.q.value.trim();
    if (!v) return;
    if (!el.ac.hidden && ac.mode === "books" && ac.items.length) return chooseItem(ac.active);
    if (!el.ac.hidden && ac.mode === "grid") return useGrid();
    if (!el.ac.hidden && ac.mode === "verses" && ac.items.length) return chooseItem(ac.active);
    var r = B.parse(v, S.books);
    closeAC();
    if (!r) {
      var id = B.bookIdFromAny(v);
      if (id && !S.books.some(function (b) { return b.id === id; })) return bookUnavailable(id);
      return setStatus("error", "No reconocí la cita. Ej.: Juan 3:16-17");
    }
    loadPassage({ bookId: r.bookId, ch: r.ch, from: r.from, to: r.to });
  }

  function bindSearch() {
    el.q.addEventListener("input", function () {
      if (el.status.classList.contains("error") || el.status.classList.contains("warn")) setStatus(null);
      updateAC();
    });
    el.q.addEventListener("focus", function () {
      if (el.q.value.trim() && document.activeElement === el.q) {
        el.q.select();
      }
    });
    el.q.addEventListener("keydown", function (e) {
      var open = !el.ac.hidden && (ac.mode === "books" || ac.mode === "verses");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!open) return;
        e.preventDefault();
        ac.active = (ac.active + (e.key === "ArrowDown" ? 1 : -1) + ac.items.length) % ac.items.length;
        $$(".ac-opt[data-i]", el.acList).forEach(function (b) {
          var on = +b.dataset.i === ac.active;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", on);
          if (on) b.scrollIntoView({ block: "nearest" });
        });
      } else if (e.key === "Enter") {
        e.preventDefault();
        submitQuery();
      } else if (e.key === "Tab" && ac.mode === "books" && ac.ghostFull && el.ghost.textContent) {
        e.preventDefault();
        el.q.value = ac.ghostFull + " ";
        updateAC();
      } else if (e.key === "Escape") {
        closeAC();
      }
    });
    el.acList.addEventListener("mousedown", function (e) {
      e.preventDefault(); // mantener el foco en el input
    });
    el.acList.addEventListener("click", function (e) {
      var o = e.target.closest("[data-i]");
      if (o) return chooseItem(+o.dataset.i);
      if (e.target.closest("#vgUse")) return useGrid();
      if (e.target.closest("#acWhole")) {
        var w = ac.whole;
        closeAC();
        return loadPassage({ bookId: w.bookId, ch: w.ch });
      }
    });
    /* Rejilla de versículos: clic o arrastre para rango */
    var dragFrom = null;
    el.acList.addEventListener("pointerdown", function (e) {
      var b = e.target.closest("#vg button");
      if (!b) return;
      var n = +b.dataset.v;
      if (e.shiftKey && ac.sel) ac.sel = [Math.min(ac.sel[0], n), Math.max(ac.sel[1], n)];
      else ac.sel = [n, n];
      dragFrom = e.shiftKey ? null : n;
      paintGridSel();
      setQueryFromGrid();
    });
    el.acList.addEventListener("pointermove", function (e) {
      if (dragFrom == null) return;
      var t = document.elementFromPoint(e.clientX, e.clientY);
      var b = t && t.closest && t.closest("#vg button");
      if (!b) return;
      var n = +b.dataset.v;
      ac.sel = [Math.min(dragFrom, n), Math.max(dragFrom, n)];
      paintGridSel();
      setQueryFromGrid();
    });
    window.addEventListener("pointerup", function () {
      dragFrom = null;
    });
    document.addEventListener("mousedown", function (e) {
      if (!e.target.closest("#search")) closeAC();
      if (!e.target.closest(".font-select")) closeFontPop();
    });
    $("#shuffle").addEventListener("click", randomVerse);
    el.q.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement !== el.q && !el.acList.contains(document.activeElement)) closeAC();
      }, 120);
    });
  }

  function setQueryFromGrid() {
    var g = ac.grid,
      s = ac.sel;
    var keep = el.q.value;
    void keep;
    el.q.value = g.name + " " + g.ch + ":" + s[0] + (s[1] !== s[0] ? "-" + s[1] : "");
  }

  function randomVerse() {
    var list = TV.POPULAR.filter(function (r) {
      return S.books.some(function (b) {
        return b.id === r[0];
      });
    });
    if (!list.length) return bookUnavailable();
    var cur = S.passage;
    var r;
    do {
      r = list[Math.floor(Math.random() * list.length)];
    } while (list.length > 1 && cur && cur.bookId === r[0] && cur.ch === r[1] && cur.from === r[2]);
    closeAC();
    loadPassage({ bookId: r[0], ch: r[1], from: r[2], to: r[3] || r[2] });
  }

  /* ---------- Versículo del día ---------- */
  function vodRef() {
    var d = new Date();
    var day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
    var list = TV.POPULAR;
    return list[((day % list.length) + list.length) % list.length];
  }
  function updateVOD() {
    var r = vodRef();
    $("#vodRef").textContent = B.refLabel(bookName(r[0]), r[1], r[2], r[3]);
  }

  /* ---------- Fuente: popover ---------- */
  function openFontPop() {
    el.fontPop.hidden = false;
    el.fontBtn.setAttribute("aria-expanded", "true");
    el.fontQ.value = "";
    buildFontList("");
    if (!isMobile()) el.fontQ.focus();
    var sel = $('.font-opt[aria-selected="true"]', el.fontList);
    if (sel) sel.scrollIntoView({ block: "nearest" });
  }
  function closeFontPop() {
    if (el.fontPop.hidden) return;
    el.fontPop.hidden = true;
    el.fontBtn.setAttribute("aria-expanded", "false");
  }
  function chooseFont(name) {
    closeFontPop();
    TV.ensureFont(name).then(function (ok) {
      if (!ok && TV.FONTS.every(function (f) { return f.name !== name; })) {
        toast("No se encontró “" + name + "” en Google Fonts");
        return;
      }
      fontReady[name] = true;
      setPref({ font: name });
    });
  }

  /* ---------- Exportación ---------- */
  /* square: WhatsApp y similares convierten a JPG y rellenan las esquinas
     transparentes de blanco, así que al copiar o compartir se exporta recta. */
  function exportBlob(fmt, square) {
    var c = document.createElement("canvas");
    var o = cardOptions(fmt);
    if (square) o.radius = 0;
    TV.drawCard(c, o);
    return new Promise(function (res, rej) {
      try {
        c.toBlob(function (b) {
          b ? res(b) : rej(new Error("blob"));
        }, "image/png");
      } catch (e) {
        rej(e);
      }
    });
  }
  function fileName() {
    var p = S.passage;
    var base = p ? B.refLabel(p.bookName, p.ch, p.from, p.to) : "tarjeta";
    return (B.norm(base + " " + (S.tr ? S.tr.shortName || "" : "")).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tarjeta") + ".png";
  }
  function downloadBlob(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 4000);
  }
  function exportError(e) {
    console.error(e);
    toast(e && e.name === "SecurityError" ? "La foto no permite exportar. Prueba con otra imagen." : "No se pudo generar la imagen");
  }

  var actions = {
    download: function () {
      exportBlob().then(function (b) {
        downloadBlob(b, fileName());
        toast("Imagen descargada");
        saveHistory();
      }, exportError);
    },
    copyImage: function () {
      if (!navigator.clipboard || !window.ClipboardItem) return toast("Tu navegador no permite copiar imágenes");
      var p = exportBlob(null, true);
      navigator.clipboard.write([new ClipboardItem({ "image/png": p })]).then(
        function () {
          toast("Imagen copiada");
          saveHistory();
        },
        function () {
          toast("No se pudo copiar la imagen");
        }
      );
    },
    copyText: function () {
      var t = S.text.trim() + "\n— " + citation();
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
        function () {
          toast("Texto copiado");
        },
        function () {
          toast("No se pudo copiar el texto");
        }
      );
    },
    share: function () {
      exportBlob(null, true).then(function (b) {
        var file = new File([b], fileName(), { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], text: citation() }).then(saveHistory, function () {});
        } else {
          downloadBlob(b, fileName());
          toast("Imagen descargada");
          saveHistory();
        }
      }, exportError);
    },
  };

  function saveHistory() {
    try {
      var c = document.createElement("canvas");
      var o = cardOptions();
      TV.drawCard(c, o);
      var t = document.createElement("canvas");
      var sc = 360 / Math.max(o.w, o.h);
      t.width = Math.round(o.w * sc);
      t.height = Math.round(o.h * sc);
      t.getContext("2d").drawImage(c, 0, 0, t.width, t.height);
      var p = S.passage;
      var item = {
        img: t.toDataURL("image/webp", 0.8),
        label: citation(),
        prefs: Object.assign({}, prefs),
        ref: p ? { bookId: p.bookId, ch: p.ch, from: p.from, to: p.to } : null,
        text: S.textEdited ? S.text : null,
      };
      var list = getLS("tv.history", []).filter(function (h) {
        return h.label !== item.label || h.prefs.template !== item.prefs.template || h.prefs.style !== item.prefs.style;
      });
      list.unshift(item);
      setLS("tv.history", list.slice(0, 12));
    } catch (e) {}
  }

  function renderFavs() {
    var list = getLS("tv.history", []);
    $("#favEmpty").hidden = list.length > 0;
    $("#favGrid").innerHTML = list
      .map(function (h, i) {
        return '<button type="button" class="fav" data-h="' + i + '"><img alt="" src="' + h.img + '" /><span>' + escapeHtml(h.label) + "</span></button>";
      })
      .join("");
  }

  /* ---------- Vistas ---------- */
  function showView(v) {
    $("#viewCrear").hidden = v !== "crear";
    $(".m-actions").style.display = v === "crear" ? "" : "none";
    $("#viewFavoritos").hidden = v !== "favoritos";
    $("#viewSeries").hidden = v !== "series";
    $$(".tab").forEach(function (t) {
      var on = t.dataset.view === v;
      t.classList.toggle("is-active", on);
      if (on) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
    if (v === "favoritos") renderFavs();
    if (v === "crear") {
      sizePreview();
      scheduleDraw();
    }
    window.scrollTo(0, 0);
  }

  /* ---------- Series (lote) ---------- */
  function runSeries(e) {
    e.preventDefault();
    var lines = $("#seriesRefs").value.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var msg = $("#seriesMsg");
    if (!lines.length) return;
    var bad = [];
    var refs = lines.map(function (l) {
      var r = B.parse(l, S.books);
      if (!r) bad.push(l);
      return r;
    }).filter(Boolean);
    var i = 0;
    var keep = { passage: S.passage, text: S.text, edited: S.textEdited };
    function next() {
      if (i >= refs.length) {
        S.passage = keep.passage;
        S.text = keep.text;
        S.textEdited = keep.edited;
        msg.hidden = !bad.length;
        msg.className = "msg warn";
        msg.textContent = bad.length ? "No reconocí: " + bad.join(", ") : "";
        toast(refs.length + (refs.length === 1 ? " tarjeta descargada" : " tarjetas descargadas"));
        return;
      }
      var r = refs[i++];
      B.chapter(S.tr.id, r.bookId, r.ch).then(function (c) {
        var verses = c.verses.filter(function (v) {
          return !r.from || (v.n >= r.from && v.n <= (r.to || r.from));
        });
        S.passage = { bookId: r.bookId, bookName: r.book.commonName || r.book.name, ch: r.ch, from: r.from, to: r.to, verses: verses, count: c.count };
        S.text = verses.map(function (v) { return v.text; }).join(" ");
        S.textEdited = false;
        return exportBlob().then(function (b) {
          downloadBlob(b, fileName());
        });
      }).then(function () {
        setTimeout(next, 400);
      }, function () {
        bad.push(lines[i - 1]);
        next();
      });
    }
    next();
  }

  /* ---------- Fotos ---------- */
  function loadDefaultPhoto() {
    var img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = scheduleDraw;
    img.src = "https://images.unsplash.com/photo-1656355691828-5f56cb726437?auto=format&fit=crop&w=1600&q=80";
    S.photo = img;
  }
  function onPhotoFile(file) {
    if (!file || !/^image\//.test(file.type)) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      S.userPhoto = img;
      var th = $(".th-tufoto");
      th.style.backgroundImage = "linear-gradient(rgba(0,0,0,.33),rgba(0,0,0,.33)),url(" + url + ")";
      th.classList.add("has-photo");
      setPref({ template: "tufoto" });
    };
    img.src = url;
  }

  /* ---------- Eventos ---------- */
  function bind() {
    document.addEventListener("click", function (e) {
      var t;
      if ((t = e.target.closest("[data-format]"))) return setPref({ format: t.dataset.format });
      if ((t = e.target.closest("[data-style]"))) return setPref({ style: t.dataset.style });
      if ((t = e.target.closest("[data-tpl]"))) {
        var id = t.dataset.tpl;
        if (id === "tufoto" && (!S.userPhoto || prefs.template === "tufoto")) {
          el.photoInput.click();
          if (!S.userPhoto) return;
        }
        var def = TV.TEMPLATES.filter(function (x) { return x.id === id; })[0];
        var patch = { template: id };
        if (def.style && prefs.template !== id) patch.style = def.style;
        return setPref(patch);
      }
      if ((t = e.target.closest("[data-align]"))) return setPref({ align: t.dataset.align });
      if ((t = e.target.closest(".font-opt"))) return chooseFont(t.dataset.font);
      if ((t = e.target.closest("#fontChips [data-font]"))) return chooseFont(t.dataset.font);
      if ((t = e.target.closest("[data-act]"))) return actions[t.dataset.act]();
      if ((t = e.target.closest(".tab"))) return showView(t.dataset.view);
      if ((t = e.target.closest(".fav"))) {
        var h = getLS("tv.history", [])[+t.dataset.h];
        if (!h) return;
        Object.assign(prefs, h.prefs);
        savePrefs();
        showView("crear");
        var go = h.prefs.version !== (S.tr && S.tr.id) ? selectTranslation(h.prefs.version, true) : Promise.resolve();
        go.then(function () {
          syncUI();
          if (h.ref) return loadPassage(h.ref);
        }).then(function () {
          if (h.text) {
            S.text = h.text;
            S.textEdited = true;
            el.text.value = h.text;
            scheduleDraw();
          }
        });
      }
    });

    // Navegación con flechas dentro de grupos de radio
    document.addEventListener("keydown", function (e) {
      var g = e.target.closest && e.target.closest('[role="radiogroup"]');
      if (g && /Arrow(Left|Right|Up|Down)/.test(e.key)) {
        var items = $$('[role="radio"]', g);
        var i = items.indexOf(e.target);
        if (i < 0) return;
        e.preventDefault();
        var n = items[(i + (/Right|Down/.test(e.key) ? 1 : -1) + items.length) % items.length];
        n.focus();
        n.click();
      }
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault();
        el.q.focus();
      }
      if (e.key === "Escape") closeFontPop();
    });

    el.text.addEventListener("input", function () {
      S.text = el.text.value;
      S.textEdited = true;
      scheduleDraw();
    });
    el.numbers.addEventListener("change", function () {
      setPref({ numbers: el.numbers.checked });
    });
    el.showVersion.addEventListener("change", function () {
      setPref({ showVersion: el.showVersion.checked });
    });
    el.radius.addEventListener("input", function () {
      setPref({ radius: +el.radius.value });
    });
    el.brand.addEventListener("input", function () {
      prefs.brand = el.brand.value;
      savePrefs();
      scheduleDraw();
    });
    el.lang.addEventListener("change", function () {
      var list = fillVersions(el.lang.value);
      var pick = list.filter(function (t) { return /r09|kjv|bsb|blj/i.test(t.id); })[0] || list[0];
      if (pick) selectTranslation(pick.id).catch(netFail(function () { el.lang.dispatchEvent(new Event("change")); }));
    });
    el.version.addEventListener("change", function () {
      selectTranslation(el.version.value).catch(netFail(function () { el.version.dispatchEvent(new Event("change")); }));
    });
    $("#manualToggle").addEventListener("click", function () {
      var m = $("#manual");
      m.hidden = !m.hidden;
      this.setAttribute("aria-expanded", String(!m.hidden));
    });
    $("#mBook").addEventListener("change", function () {
      loadPassage({ bookId: this.value, ch: S.books.filter(function (b) { return b.id === $("#mBook").value; })[0].first, from: 1, to: 1 });
    });
    $("#mCh").addEventListener("change", function () {
      loadPassage({ bookId: $("#mBook").value, ch: +this.value, from: 1, to: 1 });
    });
    $("#mFrom").addEventListener("change", function () {
      var f = +this.value || null;
      var to = +$("#mTo").value || f;
      loadPassage({ bookId: $("#mBook").value, ch: +$("#mCh").value, from: f, to: f && to >= f ? to : f });
    });
    $("#mTo").addEventListener("change", function () {
      var f = +$("#mFrom").value || null;
      loadPassage({ bookId: $("#mBook").value, ch: +$("#mCh").value, from: f, to: +this.value || f });
    });
    $("#retry").addEventListener("click", function () {
      el.net.hidden = true;
      if (lastAction) lastAction();
    });
    $("#vod").addEventListener("click", function () {
      var r = vodRef();
      showView("crear");
      loadPassage({ bookId: r[0], ch: r[1], from: r[2], to: r[3] || r[2] });
    });
    el.fontBtn.addEventListener("click", function () {
      el.fontPop.hidden ? openFontPop() : closeFontPop();
    });
    el.fontQ.addEventListener("input", function () {
      buildFontList(el.fontQ.value);
    });
    el.fontQ.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        var first = $(".font-opt", el.fontList);
        if (first) chooseFont(first.dataset.font);
      }
    });
    el.photoInput.addEventListener("change", function () {
      onPhotoFile(this.files[0]);
      this.value = "";
    });
    $("#moreToggle").addEventListener("click", function () {
      var on = !el.panel.classList.contains("is-expanded");
      el.panel.classList.toggle("is-expanded", on);
      this.setAttribute("aria-expanded", String(on));
    });
    $("#mHistory").addEventListener("click", function () {
      showView($("#viewFavoritos").hidden ? "favoritos" : "crear");
    });
    function toggleTheme() {
      var dark = document.documentElement.dataset.theme !== "dark";
      if (dark) document.documentElement.dataset.theme = "dark";
      else delete document.documentElement.dataset.theme;
      try {
        localStorage.setItem("tv.theme", dark ? "dark" : "light");
      } catch (e) {}
      $('meta[name="theme-color"]').content = dark ? "#141414" : "#f4f4f2";
      $("#themeBtn").setAttribute("aria-label", dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
    }
    $("#themeBtn").addEventListener("click", toggleTheme);
    $("#seriesForm").addEventListener("submit", runSeries);

    var rT;
    window.addEventListener("resize", function () {
      clearTimeout(rT);
      rT = setTimeout(sizePreview, 60);
    });
    bindSearch();
  }

  function netFail(retry) {
    return function (err) {
      setLoading(false);
      showNetError(retry);
      void err;
    };
  }

  /* ---------- Arranque ---------- */
  function start() {
    paintIcons(document);
    buildFormats();
    buildTemplates();
    buildSwatches();
    syncUI();
    sizePreview();
    bind();
    loadDefaultPhoto();
    if (document.documentElement.dataset.theme === "dark") {
      $('meta[name="theme-color"]').content = "#141414";
      $("#themeBtn").setAttribute("aria-label", "Cambiar a modo claro");
    }
    var params = new URLSearchParams(location.search);
    var q = params.get("q");
    if (params.get("view")) showView(params.get("view"));

    S.text = "";
    setLoading(true);
    Promise.all([TV.ensureFont(prefs.font), TV.ensureFont("Inter")]).then(function () {
      fontReady[prefs.font] = true;
      scheduleDraw();
    });

    function boot() {
      setLoading(true);
      el.net.hidden = true;
      /* El pasaje no espera a la lista completa de traducciones (~500 KB) */
      var known = KNOWN[prefs.version];
      if (known && !S.tr) {
        S.tr = Object.assign({ id: prefs.version }, known);
        el.vtag.textContent = known.shortName;
      }
      var trP = loadTranslations();
      var booksP = known ? B.books(prefs.version).then(function (b) { S.books = b; updateVOD(); return b; }) : trP.then(function () { return B.books(S.tr.id); });
      booksP
        .then(function () {
          var r = q && B.parse(q, S.books);
          var ref = r ? { bookId: r.bookId, ch: r.ch, from: r.from, to: r.to } : { bookId: "JHN", ch: 3, from: 16, to: 16 };
          return loadPassage(ref).then(function () {
            if (q && !r) {
              el.q.value = q;
              setStatus("error", "No reconocí la cita. Ej.: Juan 3:16-17");
            }
          });
        })
        .catch(function () {
          setLoading(false);
          showNetError(boot);
        });
      trP.catch(function () {});
    }
    boot();
  }

  start();
})();
