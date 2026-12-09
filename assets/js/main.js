/* main.js — progressive enhancement only.
   Every feature below degrades to "content is already in the HTML".
   GitHub Pages serves files, nothing else, so the one genuinely live
   thing here is a runtime fetch of the GitHub API, which fails silently.
   ------------------------------------------------------------------ */
(function () {
  "use strict";

  var D = document, root = D.documentElement, W = window;
  var reduced = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function safe(fn) { try { fn(); } catch (e) { /* never break the page */ } }

  /* ---- 1. Theme ------------------------------------------------- */
  /* The inline <head> script already set data-theme before paint (dark is
     the default); this wires the toggle button and keeps the icon honest.
     An explicit toggle is the only thing that changes the theme — an OS
     preference alone no longer flips the page. */
  safe(function () {
    var KEY = "mr-theme";
    var btn = D.getElementById("theme-toggle");
    if (!btn) return;

    function current() { return root.dataset.theme === "light" ? "light" : "dark"; }

    function paint(t) {
      root.dataset.theme = t;
      var next = t === "dark" ? "light" : "dark";
      btn.title = "Switch to " + next + " theme (currently " + t + ")";
      btn.setAttribute("aria-label", btn.title);
      /* the half-filled icon rotates 180° as the theme flips */
      var icon = btn.querySelector("svg");
      if (icon) icon.style.transform = t === "light" ? "rotate(180deg)" : "none";
    }

    btn._stored = W.localStorage && W.localStorage.getItem(KEY);

    paint(current());

    btn.addEventListener("click", function () {
      var next = current() === "dark" ? "light" : "dark";
      paint(next);
      try { W.localStorage.setItem(KEY, next); } catch (e) {}
    });
  });

  /* ---- 2. Smooth scrolling ---------------------------------------- */
  safe(function () {
    if (!reduced) root.classList.add("smooth");
  });

  /* ---- 3. Reveal on scroll ---------------------------------------- */
  safe(function () {
    var items = D.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in W) || reduced) {
      for (var i = 0; i < items.length; i++) items[i].classList.add("in");
      return;
    }
    var io = new W.IntersectionObserver(function (entries) {
      for (var j = 0; j < entries.length; j++) {
        if (entries[j].isIntersecting) {
          entries[j].target.classList.add("in");
          io.unobserve(entries[j].target);
        }
      }
    }, { rootMargin: "300px 0px" });
    for (var k = 0; k < items.length; k++) io.observe(items[k]);
    /* belt and braces: nothing may stay invisible */
    W.setTimeout(function () {
      for (var n = 0; n < items.length; n++) items[n].classList.add("in");
    }, 2500);
  });

  /* ---- 4. Nav: highlight the section you are reading --------------- */
  safe(function () {
    var nav = D.querySelector(".site-nav");
    if (!nav) return;
    var links = [].slice.call(nav.querySelectorAll('a[href^="#"]'));
    if (!links.length) return;

    var targets = links.map(function (a) {
      var el = D.getElementById(a.getAttribute("href").slice(1));
      return el ? { link: a, el: el } : null;
    }).filter(Boolean);
    if (!targets.length) return;

    targets.sort(function (a, b) { return a.el.offsetTop - b.el.offsetTop; });

    var raf = 0, active = null;
    function update() {
      /* the reading line is the bottom edge of the sticky header */
      var line = nav.getBoundingClientRect().bottom + 8;
      var next = targets[0];
      for (var i = 0; i < targets.length; i++) {
        if (targets[i].el.getBoundingClientRect().top <= line) next = targets[i];
      }
      if (next === active) return;
      active = next;
      for (var k = 0; k < targets.length; k++) {
        var isIt = targets[k] === next;
        if (isIt) targets[k].link.setAttribute("aria-current", "true");
        else targets[k].link.removeAttribute("aria-current");
      }
    }

    W.addEventListener("scroll", function () {
      if (raf) return;
      raf = W.requestAnimationFrame(function () { raf = 0; update(); });
    }, { passive: true });
    W.addEventListener("resize", update, { passive: true });
    update();
  });

  /* ---- 5. Tenure durations, computed not typed --------------------- */
  safe(function () {
    var parse = function (s) {
      if (!s) return null;
      var m = /^(\d{4})(?:-(\d{2}))?/.exec(s);
      if (!m) return null;
      return { y: +m[1], m: +(m[2] || 1) };
    };
    var now = new Date();
    var nowIdx = now.getFullYear() * 12 + now.getMonth() + 1;

    [].forEach.call(D.querySelectorAll("[data-start]"), function (row) {
      var a = parse(row.getAttribute("data-start"));
      if (!a) return;
      var end = parse(row.getAttribute("data-end"));   /* null for open-ended roles */
      var bIdx = end ? end.y * 12 + end.m : nowIdx;    /* "present" ages by itself */
      var total = bIdx - (a.y * 12 + a.m);
      if (total < 0) total = 0;
      var y = (total / 12) | 0, m = total % 12, label;
      if (y && m) label = y + " yr " + m + " mo";
      else if (y) label = y + (y === 1 ? " yr" : " yrs");
      else label = m + (m === 1 ? " month" : " months");

      var when = row.querySelector(".when");
      if (when) {
        var dur = D.createElement("span");
        dur.className = "dur";
        dur.setAttribute("aria-label", "duration");
        dur.textContent = " · " + label;
        when.appendChild(dur);
      }
    });
  });

  /* ---- 6. Copy the citation, don't retype it ---------------------- */
  safe(function () {
    function copy(text) {
      if (W.navigator && W.navigator.clipboard && W.navigator.clipboard.writeText) {
        W.navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
        return true;
      }
      var ta = D.createElement("textarea");
      ta.value = text;
      ta.setAttribute("aria-hidden", "true");
      ta.style.cssText = "position:fixed;opacity:0";
      D.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = D.execCommand("copy"); } catch (e) { ok = false; }
      D.body.removeChild(ta);
      return ok;
    }

    [].forEach.call(D.querySelectorAll("button[data-copy]"), function (btn) {
      var src = D.querySelector(btn.getAttribute("data-copy"));
      if (!src) return;
      btn.addEventListener("click", function () {
        var text = src.textContent.replace(/[ \t]+\n/g, "\n").trim();
        var ok = copy(text);
        var note = btn.querySelector(".ok") || D.createElement("span");
        note.className = "ok";
        note.textContent = ok ? " ✓ copied" : " — select and copy instead";
        if (!note.parentNode) btn.appendChild(note);
        W.setTimeout(function () { if (ok) note.textContent = " ✓"; }, 1200);
      });
    });
  });

  /* ---- 7. The only dynamic bit: GitHub's public API ---------------- */
  safe(function () {
    var slots = [].slice.call(D.querySelectorAll("[data-live]"));
    if (!slots.length) return;

    function paint(data) {
      var wrote = false;
      for (var i = 0; i < slots.length; i++) {
        var key = slots[i].getAttribute("data-live");
        if (data && typeof data[key] === "number") {
          slots[i].textContent = data[key].toLocaleString();
          wrote = true;
        }
      }
      return wrote;
    }

    var cached = null;
    try {
      cached = JSON.parse(W.localStorage.getItem("mr-gh") || "null");
      if (cached && Date.now() - cached.t > 36e5) cached = null;   /* 1 h TTL */
    } catch (e) { cached = null; }

    if (cached && paint(cached)) return;
    if (!W.fetch) return;

    W.fetch("https://api.github.com/users/max-ruby", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && paint(data)) {
          try {
            W.localStorage.setItem("mr-gh", JSON.stringify({
              t: Date.now(), public_repos: data.public_repos, followers: data.followers
            }));
          } catch (e) {}
        }
      })
      .catch(function () { /* offline, blocked, rate limited: show the static chips only */ });
  });

  /* ---- 8. Copyright year ----------------------------------------- */
  /* ---- 9. A chip on a card finds its entry in Skills ---------- */
  safe(function () {
    var chips = [].slice.call(D.querySelectorAll("a.tag[data-tag]"));
    var entries = [].slice.call(D.querySelectorAll(".tags li"));
    if (!chips.length || !entries.length) return;

    var norm = function (s) {
      return String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase();
    };
    var index = {};
    entries.forEach(function (li) {
      var key = norm(li.textContent);
      if (!index[key]) index[key] = [];
      index[key].push(li);
    });

    var clear = function () {
      entries.forEach(function (li) { li.classList.remove("hit"); });
    };

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        clear();
        var hits = index[norm(chip.getAttribute("data-tag"))] || [];
        for (var i = 0; i < hits.length; i++) hits[i].classList.add("hit");
        W.setTimeout(clear, 2400);
      });
    });
  });

  /* ---- 10. Color Palette Designer modal ----------------------- */
  /* The tool lives in Color_Palette_Designer/index.html and is loaded
     into an iframe only the first time the modal is opened. */
  safe(function () {
    var modal = D.getElementById("palette-modal");
    if (!modal) return;
    var frame = D.getElementById("palette-frame");
    var openBtns = [].slice.call(D.querySelectorAll("[data-palette-open]"));
    var closeEls = [].slice.call(D.querySelectorAll("[data-palette-close]"));
    if (!openBtns.length) return;

    function open() {
      /* lazy-load on first use; a theme change is picked up on reload */
      if (frame && !frame.getAttribute("src") && frame.getAttribute("data-src")) {
        frame.setAttribute("src", frame.getAttribute("data-src"));
      }
      modal.hidden = false;
      D.body.classList.add("modal-open");
      var close = D.getElementById("palette-close");
      if (close) close.focus();
    }

    function close() {
      modal.hidden = true;
      D.body.classList.remove("modal-open");
      openBtns[0].focus();
    }

    openBtns.forEach(function (b) { b.addEventListener("click", open); });
    closeEls.forEach(function (b) { b.addEventListener("click", close); });
    D.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) close();
    });
  });

  /* ---- 11. Keep the copyright range current ----------------- */
  safe(function () {
    var y = new Date().getFullYear();
    [].forEach.call(D.querySelectorAll("[data-year]"), function (el) {
      el.textContent = y;
      var span = el.parentNode && el.parentNode.querySelector("[data-year-start]");
      if (span) {
        if (!span.textContent) span.textContent = "2018";
        /* collapse "2018–2026" if the start year has caught up */
        if (parseInt(span.textContent, 10) >= y) span.textContent = "";
      }
    });
  });

})();
