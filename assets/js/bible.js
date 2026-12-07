/* Datos bíblicos: Free Use Bible API (bible.helloao.org) + bolls.life (RVR1960, NTV, LBLA) + parser de citas */
(function () {
  "use strict";
  var TV = (window.TV = window.TV || {});
  var API = "https://bible.helloao.org/api";

  var cache = { translations: null, books: {}, chapters: {} };

  /* ---------- Versiones con derechos vía bolls.life ----------
     La Free Use Bible API solo trae versiones libres. Estas se piden a bolls.life,
     que no tiene licencia de las editoriales: pueden dejar de estar disponibles. */
  var BOLLS = "https://bolls.life";
  var USFM = ("GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM " +
    "EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH " +
    "2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV").split(" ");
  var EXTRA = [
    { code: "RV1960", shortName: "RVR1960", name: "Reina-Valera 1960",
      copyright: "Reina-Valera © 1960 Sociedades Bíblicas en América Latina; © renovado 1988 Sociedades Bíblicas Unidas." },
    { code: "NTV", shortName: "NTV", name: "Nueva Traducción Viviente",
      copyright: "Santa Biblia, Nueva Traducción Viviente © Tyndale House Foundation, 2010." },
    { code: "LBLA", shortName: "LBLA", name: "La Biblia de las Américas",
      copyright: "La Biblia de las Américas © 1986, 1995, 1997 The Lockman Foundation." },
  ].map(function (x) {
    return {
      id: "bolls_" + x.code, source: "bolls", code: x.code, name: x.name, englishName: x.name,
      shortName: x.shortName, language: "spa", languageName: "Español", languageEnglishName: "Spanish",
      textDirection: "ltr", numberOfBooks: 66, license: "", copyright: x.copyright, website: BOLLS,
    };
  });
  function extra(tid) {
    for (var i = 0; i < EXTRA.length; i++) if (EXTRA[i].id === tid) return EXTRA[i];
    return null;
  }
  function withExtra(list) {
    return EXTRA.concat(list.filter(function (t) { return !extra(t.id); }));
  }

  function cleanBolls(text, code, n) {
    var t = String(text || "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/•/g, "")
      .replace(/&nbsp;/g, " ");
    if (code === "NTV" && n === 1) t = t.replace(/^\s*Salmo\s+\d+\s+/, "");
    /* "»" al inicio marca continuación de diálogo: en una tarjeta suelta sobra */
    t = t.replace(/^\s*»\s*/, "");
    return t.replace(/\s+/g, " ").replace(/\s([,.;:!?»”’)])/g, "$1").trim();
  }

  function NetworkError(msg) {
    var e = new Error(msg || "No se pudo conectar con bible.helloao.org");
    e.code = "network";
    return e;
  }

  function getJSON(url) {
    return fetch(url).then(
      function (r) {
        if (r.status === 404) {
          var e = new Error("not found");
          e.code = "notfound";
          throw e;
        }
        if (!r.ok) throw NetworkError();
        return r.json();
      },
      function () {
        throw NetworkError();
      }
    );
  }

  var LS_TR = "tv.translations.v1";
  var DAY = 864e5;

  function translations() {
    if (cache.translations) return Promise.resolve(cache.translations);
    try {
      var saved = JSON.parse(localStorage.getItem(LS_TR) || "null");
      if (saved && Date.now() - saved.t < 7 * DAY) {
        cache.translations = withExtra(saved.list);
        return Promise.resolve(cache.translations);
      }
    } catch (e) {}
    return getJSON(API + "/available_translations.json").then(function (d) {
      var list = (d.translations || []).map(function (t) {
        return {
          id: t.id,
          name: t.name,
          englishName: t.englishName,
          shortName: t.shortName,
          language: t.language,
          languageName: t.languageName || t.languageEnglishName || t.language,
          languageEnglishName: t.languageEnglishName,
          textDirection: t.textDirection,
          numberOfBooks: t.numberOfBooks,
          license: t.licenseUrl || "",
          website: t.website || "",
        };
      });
      try {
        localStorage.setItem(LS_TR, JSON.stringify({ t: Date.now(), list: list }));
      } catch (e) {}
      cache.translations = withExtra(list);
      return cache.translations;
    });
  }

  function books(tid) {
    if (cache.books[tid]) return Promise.resolve(cache.books[tid]);
    var x = extra(tid);
    if (x)
      return getJSON(BOLLS + "/get-books/" + x.code + "/").then(function (d) {
        var list = (d || [])
          .filter(function (b) { return USFM[b.bookid - 1]; })
          .map(function (b) {
            return { id: USFM[b.bookid - 1], num: b.bookid, name: b.name, commonName: b.name, chapters: b.chapters, first: 1, last: b.chapters };
          });
        cache.books[tid] = list;
        return list;
      });
    return getJSON(API + "/" + tid + "/books.json").then(function (d) {
      var list = (d.books || []).map(function (b) {
        return {
          id: b.id,
          name: b.name,
          commonName: b.commonName || b.name,
          chapters: b.numberOfChapters,
          first: b.firstChapterNumber || 1,
          last: b.lastChapterNumber || b.numberOfChapters,
        };
      });
      cache.books[tid] = list;
      return list;
    });
  }

  function cleanPart(p) {
    if (typeof p === "string") return p;
    if (p && typeof p.text === "string") return p.text;
    if (p && p.lineBreak) return " ";
    return "";
  }

  function chapter(tid, bookId, n) {
    var key = tid + "/" + bookId + "/" + n;
    if (cache.chapters[key]) return Promise.resolve(cache.chapters[key]);
    var x = extra(tid);
    if (x) {
      var num = USFM.indexOf(bookId) + 1;
      if (!num) return Promise.reject(Object.assign(new Error("not found"), { code: "notfound" }));
      return getJSON(BOLLS + "/get-text/" + x.code + "/" + num + "/" + n + "/").then(function (d) {
        var verses = (d || [])
          .map(function (v) { return { n: v.verse, text: cleanBolls(v.text, x.code, v.verse) }; })
          .filter(function (v) { return v.text; });
        if (!verses.length) throw Object.assign(new Error("not found"), { code: "notfound" });
        var res = { verses: verses, count: verses[verses.length - 1].n };
        cache.chapters[key] = res;
        return res;
      });
    }
    return getJSON(API + "/" + tid + "/" + bookId + "/" + n + ".json").then(function (d) {
      var verses = [];
      ((d.chapter && d.chapter.content) || []).forEach(function (item) {
        if (item.type !== "verse") return;
        var text = (item.content || []).map(cleanPart).join(" ");
        text = text.replace(/\s+/g, " ").replace(/\s([,.;:!?»”’)])/g, "$1").trim();
        if (text) verses.push({ n: item.number, text: text });
      });
      var res = { verses: verses, count: verses.length ? verses[verses.length - 1].n : 0 };
      cache.chapters[key] = res;
      return res;
    });
  }

  /* ---------- Parser de citas ---------- */
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/\./g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* Abreviaturas comunes (es / en / pt) → código USFM */
  var ABBR = {
    gn: "GEN", gen: "GEN", ex: "EXO", exo: "EXO", lv: "LEV", lev: "LEV", nm: "NUM", num: "NUM",
    dt: "DEU", deut: "DEU", jos: "JOS", jue: "JDG", jc: "JDG", rt: "RUT", "1s": "1SA", "1sam": "1SA",
    "2s": "2SA", "2sam": "2SA", "1r": "1KI", "1re": "1KI", "2r": "2KI", "2re": "2KI", "1cr": "1CH",
    "2cr": "2CH", esd: "EZR", neh: "NEH", est: "EST", job: "JOB", sal: "PSA", sl: "PSA", ps: "PSA",
    psa: "PSA", pr: "PRO", prov: "PRO", ec: "ECC", ecl: "ECC", cnt: "SNG", cant: "SNG", is: "ISA",
    isa: "ISA", jer: "JER", jr: "JER", lm: "LAM", lam: "LAM", ez: "EZK", eze: "EZK", dn: "DAN",
    dan: "DAN", os: "HOS", jl: "JOL", am: "AMO", abd: "OBA", jon: "JON", mi: "MIC", miq: "MIC",
    nah: "NAM", hab: "HAB", sof: "ZEP", hag: "HAG", zac: "ZEC", mal: "MAL", mt: "MAT", mat: "MAT",
    mc: "MRK", mr: "MRK", mar: "MRK", mk: "MRK", lc: "LUK", luc: "LUK", lk: "LUK", jn: "JHN",
    jhn: "JHN", hch: "ACT", hech: "ACT", act: "ACT", ro: "ROM", rom: "ROM", rm: "ROM", "1co": "1CO",
    "1cor": "1CO", "2co": "2CO", "2cor": "2CO", ga: "GAL", gal: "GAL", ef: "EPH", eph: "EPH",
    fil: "PHP", flp: "PHP", php: "PHP", phil: "PHP", col: "COL", "1ts": "1TH", "1tes": "1TH",
    "2ts": "2TH", "2tes": "2TH", "1ti": "1TI", "1tim": "1TI", "2ti": "2TI", "2tim": "2TI", tit: "TIT",
    flm: "PHM", film: "PHM", he: "HEB", heb: "HEB", stg: "JAS", sant: "JAS", jas: "JAS", "1p": "1PE",
    "1pe": "1PE", "1ped": "1PE", "2p": "2PE", "2pe": "2PE", "2ped": "2PE", "1jn": "1JN", "2jn": "2JN",
    "3jn": "3JN", jud: "JUD", ap: "REV", apoc: "REV", rev: "REV",
  };

  /* Separa "1 cor 13:4-7" → { book: "1 cor", ch, from, to } */
  function splitRef(input) {
    var s = norm(input).replace(/[;,]/g, ":").replace(/\s*:\s*/g, ":").replace(/\s*[-–—]\s*/g, "-");
    var m = s.match(/^([1-3]?\s?[a-zñ][a-zñ ]*?)\s*(\d+)?(?::(\d+)?(?:-(\d+))?)?\s*$/);
    if (!m) return null;
    return {
      book: m[1].trim(),
      ch: m[2] ? +m[2] : null,
      colon: s.indexOf(":") > -1,
      from: m[3] ? +m[3] : null,
      to: m[4] ? +m[4] : null,
    };
  }

  function bookKeys(b) {
    var keys = [norm(b.name), norm(b.commonName)];
    return keys.filter(function (k, i) {
      return k && keys.indexOf(k) === i;
    });
  }

  /* Libros que coinciden con un texto (por prefijo, sin tildes) */
  function matchBooks(list, q) {
    q = norm(q);
    if (!q) return [];
    var compact = q.replace(/\s/g, "");
    var out = [];
    var abbr = ABBR[compact];
    list.forEach(function (b) {
      var score = -1;
      bookKeys(b).forEach(function (k) {
        var kc = k.replace(/\s/g, "");
        if (k === q || kc === compact) score = Math.max(score, 3);
        else if (k.indexOf(q) === 0 || kc.indexOf(compact) === 0) score = Math.max(score, 2);
        else if (k.split(" ").some(function (w) { return w.indexOf(q) === 0; })) score = Math.max(score, 1);
      });
      if (abbr === b.id) score = Math.max(score, 3);
      if (score < 0 && b.id.toLowerCase() === compact) score = 2.5;
      if (score >= 0) out.push({ book: b, score: score });
    });
    out.sort(function (a, b) {
      return b.score - a.score || list.indexOf(a.book) - list.indexOf(b.book);
    });
    return out.map(function (o) {
      return o.book;
    });
  }

  function parse(input, list) {
    var p = splitRef(input);
    if (!p || !p.ch) return null;
    var found = matchBooks(list, p.book);
    if (!found.length) return null;
    var b = found[0];
    var to = p.to && p.from && p.to >= p.from ? p.to : p.from;
    return { book: b, bookId: b.id, ch: p.ch, from: p.from, to: to };
  }

  function bookIdFromAny(q) {
    var p = splitRef(q);
    if (!p) return null;
    return ABBR[p.book.replace(/\s/g, "")] || null;
  }

  function refLabel(bookName, ch, from, to) {
    if (!from) return bookName + " " + ch;
    return bookName + " " + ch + ":" + from + (to && to !== from ? "–" + to : "");
  }

  /* Versículos populares (~28) */
  TV.POPULAR = [
    ["JHN", 3, 16], ["PSA", 23, 1, 4], ["PHP", 4, 13], ["JER", 29, 11], ["ROM", 8, 28],
    ["ISA", 41, 10], ["1CO", 13, 4, 7], ["PRO", 3, 5, 6], ["JOS", 1, 9], ["MAT", 11, 28],
    ["PSA", 46, 10], ["LAM", 3, 22, 23], ["MAT", 6, 33], ["PSA", 119, 105], ["ISA", 40, 31],
    ["ROM", 12, 2], ["PHP", 4, 6, 7], ["2TI", 1, 7], ["PSA", 121, 1, 2], ["JHN", 14, 6],
    ["GAL", 2, 20], ["HEB", 11, 1], ["MAT", 5, 14], ["PSA", 37, 4], ["ROM", 15, 13],
    ["1JN", 4, 19], ["ZEP", 3, 17], ["JHN", 16, 33],
  ];

  TV.bible = {
    extra: extra,
    translations: translations,
    books: books,
    chapter: chapter,
    parse: parse,
    splitRef: splitRef,
    matchBooks: matchBooks,
    bookIdFromAny: bookIdFromAny,
    norm: norm,
    refLabel: refLabel,
  };
})();
