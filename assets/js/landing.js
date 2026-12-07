/* Landing C — animaciones de scroll (ver "Guía de animación — Landing C" en el diseño) */
(function () {
  "use strict";
  var TV = window.TV;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };
  var clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v));
  };
  var isMobile = function () {
    return innerWidth <= 760;
  };

  $$("[data-icon]").forEach(function (n) {
    n.insertAdjacentHTML("afterbegin", TV.icon(n.dataset.icon, +n.dataset.size || 16));
  });

  $$("[data-year]").forEach(function (n) {
    n.textContent = new Date().getFullYear();
  });

  /* ---------- Buscadores: placeholder que se escribe solo ---------- */
  var PHRASES = ["Salmos 23", "Juan 3:16", "Fil 4:13", "Isaías 41:10", "Romanos 8:28", "1 Cor 13:4-7"];
  $$("[data-typewriter]").forEach(function (input, k) {
    var i = k % PHRASES.length,
      n = PHRASES[i].length,
      dir = 0,
      hold = 0;
    var show = function (txt) {
      input.placeholder = "Prueba “" + txt + "”";
    };
    show(PHRASES[i]);
    input.dataset.current = PHRASES[i];
    if (reduce.matches) return;
    setInterval(function () {
      if (document.activeElement === input || input.value) return;
      if (hold > 0) return hold--;
      var p = PHRASES[i];
      if (dir === 0) {
        if (n > 0) n--;
        else {
          i = (i + 1) % PHRASES.length;
          dir = 1;
        }
      } else {
        p = PHRASES[i];
        if (n < p.length) n++;
        else {
          dir = 0;
          hold = 28;
          input.dataset.current = p;
        }
      }
      show(PHRASES[i].slice(0, n) + (n < PHRASES[i].length ? "|" : ""));
    }, 60);
  });
  $$("[data-search]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = $("input", form);
      var q = input.value.trim() || input.dataset.current || "Salmos 23";
      location.href = "app.html?q=" + encodeURIComponent(q);
    });
  });

  /* ---------- Medidas ---------- */
  var hero = $("#hero"),
    stage = $("#parallax"),
    form = $(".hero .pill-search");
  var layers = $$(".layer", stage).map(function (l) {
    return {
      el: l,
      speed: +l.dataset.speed,
      cards: $$(".lc", l).map(function (c) {
        return { el: c, r: parseFloat(c.style.getPropertyValue("--r")) || 0 };
      }),
    };
  });
  var steps = $("#steps"),
    stepEls = $$(".step"),
    cardEls = $$("#stepsCard .lc"),
    pills = $$("[data-pill]");
  var marquee = $("#marquee"),
    row = $("#marqueeRow");
  var pq = $("#photoQuote"),
    pqPhoto = $("#pqPhoto"),
    pqVeil = $("#pqVeil");

  var M = { s: 1, heroH: 900, pqExtra: 120 };

  function measure() {
    var vw = document.documentElement.clientWidth;
    M.s = vw >= 1440 ? 1 : vw > 760 ? vw / 1440 : vw / 1000;
    var gapTop = vw > 760 ? 71 : 40;
    var formBottom = form.offsetTop + form.offsetHeight;
    var top = formBottom + gapTop;
    M.heroH = Math.round(top + 430 * M.s);
    hero.style.setProperty("--s", M.s);
    hero.style.setProperty("--stage-top", top + "px");
    hero.style.setProperty("--hero-h", M.heroH + "px");
    /* foto de la cita: margen suficiente para moverse a 0.5x sin dejar huecos */
    var h = pq.offsetHeight;
    M.pqExtra = Math.ceil((innerHeight + h) * 0.25) + 8;
    pqPhoto.style.top = -M.pqExtra + "px";
    pqPhoto.style.height = h + M.pqExtra * 2 + "px";
    M.rowW = row.scrollWidth;
  }

  /* ---------- 1 · Hero: parallax en 3 capas ---------- */
  function heroFrame(y) {
    if (y > M.heroH + 50) return;
    var p = clamp(y / (M.heroH * 0.7), 0, 1);
    layers.forEach(function (L) {
      var ty = (y * (1 - L.speed)) / M.s;
      L.el.style.transform = "translate3d(0," + ty.toFixed(1) + "px,0)";
      L.cards.forEach(function (c) {
        c.el.style.transform = "rotate(" + (c.r * (1 - p)).toFixed(2) + "deg)";
      });
    });
  }

  /* ---------- 2 · Pasos: sección fija ~3 pantallas ---------- */
  var curStep = -1,
    curTpl = "";
  function stepsProgress() {
    var r = steps.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
  }
  function setStep(i) {
    if (i === curStep) return;
    curStep = i;
    stepEls.forEach(function (s, k) {
      s.classList.toggle("is-active", k === i);
      s.setAttribute("aria-current", k === i ? "step" : "false");
    });
  }
  function setTpl(t) {
    if (t === curTpl) return;
    curTpl = t;
    cardEls.forEach(function (c) {
      c.classList.toggle("is-on", c.dataset.tpl === t);
    });
    pills.forEach(function (b) {
      b.setAttribute("aria-selected", String(b.dataset.pill === t));
    });
  }
  function stepsFrame() {
    var p = stepsProgress();
    setStep(Math.min(2, Math.floor(p * 3)));
    setTpl(pills[Math.min(pills.length - 1, Math.floor(p * pills.length))].dataset.pill);
  }
  function scrollToProgress(p) {
    var top = steps.getBoundingClientRect().top + scrollY;
    var span = steps.offsetHeight - innerHeight;
    window.scrollTo({ top: top + span * p + 2, behavior: reduce.matches ? "auto" : "smooth" });
  }
  stepEls.forEach(function (s, k) {
    s.addEventListener("click", function () {
      scrollToProgress((k + 0.5) / 3);
    });
  });
  pills.forEach(function (b, k) {
    b.addEventListener("click", function () {
      setTpl(b.dataset.pill);
      scrollToProgress((k + 0.5) / pills.length);
    });
  });

  /* ---------- 3 · Carrusel ligado al scroll (inercia lerp 0.1) ---------- */
  var mx = 0,
    mxTarget = 0;
  function marqueeTarget() {
    var r = marquee.getBoundingClientRect();
    var p = clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1);
    mxTarget = -p * 0.4 * M.rowW;
    return r.bottom > 0 && r.top < innerHeight;
  }

  /* ---------- 4 · Cita: foto a 0.5x y velo ---------- */
  function photoFrame() {
    var r = pq.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    var c = r.top + r.height / 2 - innerHeight / 2;
    var span = innerHeight / 2 + r.height / 2;
    var ty = clamp(-c * 0.5, -M.pqExtra + 2, M.pqExtra - 2);
    pqPhoto.style.transform = "translate3d(0," + ty.toFixed(1) + "px,0)";
    var d = clamp(Math.abs(c) / span, 0, 1);
    pqVeil.style.opacity = (0.3 + 0.2 * (1 - d)).toFixed(3);
  }

  /* Palabras: fundido escalonado 30ms */
  var quote = $("#pqQuote");
  var words = quote.textContent.trim().split(/\s+/);
  quote.setAttribute("aria-label", quote.textContent.trim());
  quote.innerHTML = words
    .map(function (w, i) {
      return '<span class="w" aria-hidden="true" style="--w:' + i + '">' + w + "</span>";
    })
    .join(" ");

  /* ---------- 5 · Apariciones simples (IntersectionObserver al 30%) ---------- */
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.3 }
  );
  $$(".reveal").forEach(function (el) {
    io.observe(el);
  });
  var ioQuote = new IntersectionObserver(
    function (entries) {
      if (entries[0].isIntersecting) {
        quote.classList.add("is-in");
        ioQuote.disconnect();
      }
    },
    { threshold: 0.5 }
  );
  ioQuote.observe(quote);

  /* ---------- Bucle ---------- */
  var ticking = false;
  var running = false;
  function frame() {
    ticking = false;
    var y = scrollY;
    var motion = !reduce.matches;
    if (motion) heroFrame(y);
    stepsFrame();
    if (motion) photoFrame();
    if (motion && !isMobile()) {
      var visible = marqueeTarget();
      if (visible && !running) {
        running = true;
        requestAnimationFrame(lerpLoop);
      }
    }
  }
  function lerpLoop() {
    mx += (mxTarget - mx) * 0.1;
    if (Math.abs(mxTarget - mx) < 0.2) mx = mxTarget;
    row.style.transform = "translate3d(" + mx.toFixed(1) + "px,0,0)";
    if (mx !== mxTarget) requestAnimationFrame(lerpLoop);
    else running = false;
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(frame);
    }
  }
  function reset() {
    measure();
    if (reduce.matches || isMobile()) {
      row.style.transform = "";
      mx = mxTarget = 0;
    } else {
      marqueeTarget();
      mx = mxTarget;
      row.style.transform = "translate3d(" + mx.toFixed(1) + "px,0,0)";
    }
    if (reduce.matches) {
      layers.forEach(function (L) {
        L.el.style.transform = "";
        L.cards.forEach(function (c) {
          c.el.style.transform = "";
        });
      });
      pqPhoto.style.transform = "";
      pqVeil.style.opacity = "";
    }
    frame();
  }

  addEventListener("scroll", onScroll, { passive: true });
  var rt;
  addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(reset, 80);
  });
  if (reduce.addEventListener) reduce.addEventListener("change", reset);
  reset();
  document.fonts && document.fonts.ready.then(reset);
})();
