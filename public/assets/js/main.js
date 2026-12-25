// Shared interactivity: mobile nav, language dropdown, theme toggle, FAQ, lightbox, portfolio.
(function () {
  "use strict";

  // ---- theme toggle (next-themes compatible: localStorage key "theme") ----
  var THEME_KEY = "theme";
  var THEME_LIGHT = "light";
  var THEME_DARK = "dark";
  var THEME_SYSTEM = "system";

  function getStoredTheme() {
    try {
      // Default: dark mode (unless the visitor picked light/dark themselves)
      return localStorage.getItem(THEME_KEY) || THEME_DARK;
    } catch (e) {
      return THEME_DARK;
    }
  }

  function resolveTheme(theme) {
    if (theme === THEME_SYSTEM) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? THEME_DARK
        : THEME_LIGHT;
    }
    return theme === THEME_DARK ? THEME_DARK : THEME_LIGHT;
  }

  function applyTheme(theme) {
    var resolved = resolveTheme(theme);
    var root = document.documentElement;
    root.classList.remove(THEME_LIGHT, THEME_DARK);
    root.classList.add(resolved);
    root.style.colorScheme = resolved;

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      var light = meta.getAttribute("data-theme-color-light") || "#1f7a93";
      var dark = meta.getAttribute("data-theme-color-dark") || "#0a1416";
      meta.setAttribute("content", resolved === THEME_DARK ? dark : light);
    }
  }

  function setTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) { /* private mode */ }
    applyTheme(theme);
  }

  // Keep in sync when OS preference changes and user is on "system"
  try {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      if (getStoredTheme() === THEME_SYSTEM) applyTheme(THEME_SYSTEM);
    });
  } catch (e) { /* older browsers */ }

  // Boot script in <head> already painted the theme. Writing the class again
  // invalidates styles and forces a layout read (Lighthouse forced reflow).
  var resolvedTheme = resolveTheme(getStoredTheme());
  if (!document.documentElement.classList.contains(resolvedTheme)) {
    applyTheme(getStoredTheme());
  }

  document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var current = resolveTheme(getStoredTheme());
      // Toggle light ↔ dark explicitly (same as Polsia / next-themes toggle)
      setTheme(current === THEME_DARK ? THEME_LIGHT : THEME_DARK);
    });
  });

  // ---- own line icons for menu items (not copied from other sites) ----
  (function addNavIcons() {
    var stroke = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
    function icon(paths) {
      return '<svg class="nav-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" ' + stroke + ">" + paths + "</svg>";
    }
    var icons = {
      "/": icon('<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10.5V20h11V10.5"/>'),
      "/#diensten": icon('<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>'),
      "/victron/": icon('<rect x="7" y="5" width="10" height="15" rx="1.5"/><path d="M10 5V3.5h4V5"/><path d="M12 9.2 10.2 13h3.6L12 16.8"/>'),
      "/camper/": icon('<path d="M3.5 15.5V10l3-4.5H16l4.5 4.5v5.5"/><path d="M3.5 15.5h17"/><circle cx="8" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/><path d="M8 10h5.5"/>'),
      "/boot/": icon('<path d="M4.2 16.2c1.7 2.1 4.3 3.2 7.8 3.2s6.1-1.1 7.8-3.2"/><path d="M3.6 16.2h16.8"/><path d="M12 4.2v12"/><path d="M12 5.1 18.4 15.1H12"/><path d="M12 7.4 7.1 15.1H12"/>'),
      "/zonnepanelen/": icon('<rect x="3.5" y="8" width="17" height="10" rx="1"/><path d="M3.5 13h17M9 8v10M15 8v10"/><path d="M12 3.2v2.2M8.2 4.4l1 1.6M15.8 4.4l-1 1.6"/>'),
      "/diy-kits/": icon('<path d="M14.5 6.2 17.8 9.5"/><path d="M4.5 19.5 13 11l2.2 2.2-8.5 8.5H4.5z"/><path d="M15.2 4.8a3.2 3.2 0 0 1 4 4L16.8 11 13 7.2z"/>'),
      "/offgrid/": icon('<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6.1 6.1l1.6 1.6M16.3 16.3l1.6 1.6M17.9 6.1l-1.6 1.6M7.7 16.3l-1.6 1.6"/>'),
      "/solararch/": icon('<path d="M4 18c0-6.2 3.6-11 8-11s8 4.8 8 11"/><path d="M7 18h10"/><path d="M9.5 12.5h5"/>'),
      "/installatie-service/": icon('<path d="M14.8 6.2a3.4 3.4 0 0 0-4.7 4.2L4.8 15.7 8.3 19.2l5.3-5.3a3.4 3.4 0 0 0 4.2-4.7l-2.2 2.2-1.8-1.8z"/>'),
      "/#contact": icon('<rect x="3.5" y="6" width="17" height="12" rx="1.4"/><path d="m4.2 7.2 7.8 6 7.8-6"/>')
    };
    document.querySelectorAll(".main-nav a, .mobile-nav a").forEach(function (link) {
      if (link.classList.contains("btn") || link.querySelector(".nav-icon")) return;
      var href = link.getAttribute("href") || "";
      var svg = icons[href];
      if (!svg) return;
      link.insertAdjacentHTML("afterbegin", svg);
    });
  })();

  // ---- mobile nav ----
  var navToggle = document.querySelector("[data-nav-toggle]");
  var mobileNav = document.querySelector("[data-mobile-nav]");
  if (navToggle && mobileNav) {
    function closeMobileNav() {
      navToggle.setAttribute("aria-expanded", "false");
      mobileNav.hidden = true;
    }
    navToggle.addEventListener("click", function () {
      var open = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!open));
      mobileNav.hidden = open;
    });
    mobileNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function (e) {
        closeMobileNav();
        var url;
        try {
          url = new URL(link.href, window.location.href);
        } catch (err) {
          return;
        }
        if (url.origin === window.location.origin && url.pathname === window.location.pathname && !url.hash) {
          e.preventDefault();
          window.scrollTo(0, 0);
        }
      });
    });
  }

  // ---- products nav submenu (desktop + mobile) ----
  document.querySelectorAll("[data-nav-sub]").forEach(function (wrap) {
    var toggle = wrap.querySelector("[data-nav-sub-toggle]");
    var list = wrap.querySelector("[data-nav-sub-list]");
    if (!toggle || !list) return;

    var desktopMq = window.matchMedia("(min-width: 960px)");
    var hideTimer = 0;

    function setOpen(open) {
      toggle.setAttribute("aria-expanded", String(open));
      list.hidden = !open;
      wrap.classList.toggle("is-open", open);
    }

    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    // Close after choosing a product (same-page link otherwise keeps the menu open)
    list.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false);
        if (navToggle && mobileNav && wrap.closest("[data-mobile-nav]")) {
          navToggle.setAttribute("aria-expanded", "false");
          mobileNav.hidden = true;
        }
      });
    });

    wrap.addEventListener("mouseenter", function () {
      if (!desktopMq.matches) return;
      window.clearTimeout(hideTimer);
      setOpen(true);
    });
    wrap.addEventListener("mouseleave", function () {
      if (!desktopMq.matches) return;
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(function () {
        setOpen(false);
      }, 200);
    });

    document.addEventListener("click", function (e) {
      if (!wrap.contains(e.target)) setOpen(false);
    });
  });

  // ---- language dropdown ----
  document.querySelectorAll("[data-lang-switch]").forEach(function (wrap) {
    var toggle = wrap.querySelector("[data-lang-toggle]");
    var list = wrap.querySelector("[data-lang-list]");
    if (!toggle || !list) return;
    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      list.hidden = open;
    });
    document.addEventListener("click", function () {
      toggle.setAttribute("aria-expanded", "false");
      list.hidden = true;
    });
  });

  // ---- FAQ accordion ----
  // Native <details>/<summary> (answers stay in the HTML for search engines); no JS needed.

  // ---- lightbox (same rolling-wave transitions as zeilenronddewereld) ----
  var lightbox = document.querySelector("[data-lightbox]");
  if (lightbox) {
    var lbStage = lightbox.querySelector("[data-lightbox-stage]");
    var lbFrame = lightbox.querySelector("[data-lightbox-frame]");
    var lbCaption = lightbox.querySelector("[data-lightbox-caption]");
    var lbClose = lightbox.querySelector("[data-lightbox-close]");
    var lbPrev = lightbox.querySelector("[data-lightbox-prev]");
    var lbNext = lightbox.querySelector("[data-lightbox-next]");
    var lastFocused = null;
    var lbItems = [];
    var lbIndex = -1;
    var LB_WIPE_MS = 1900;
    var lbWiping = false;
    var lbWipeRaf = 0;

    function isLightboxOpen() {
      return lightbox && !lightbox.hidden && lightbox.classList.contains("is-open");
    }

    function ensureLbFrame() {
      if (lbFrame && lbFrame.isConnected) return lbFrame;
      var frame = document.createElement("div");
      frame.className = "lb-frame";
      frame.setAttribute("data-lightbox-frame", "");
      if (lbStage) {
        lbStage.replaceChildren(frame);
      }
      lbFrame = frame;
      return frame;
    }

    function createLbMediaEl(item, extraClass) {
      var slot = document.createElement("div");
      slot.className = "lb-media" + (extraClass ? " " + extraClass : "");
      if (item.video) {
        var video = document.createElement("video");
        video.src = item.video;
        video.poster = item.src || "";
        video.muted = true;
        video.defaultMuted = true;
        video.loop = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.setAttribute("muted", "");
        video.preload = "auto";
        video.setAttribute("aria-label", item.title || "");
        var reduceMotion = false;
        try {
          reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        } catch (e) {}
        if (reduceMotion) {
          video.controls = true;
        } else {
          video.autoplay = true;
        }
        slot.appendChild(video);
        var playAttempt = video.play();
        if (playAttempt && playAttempt.catch) playAttempt.catch(function () {});
        appendMediaStamp(slot, item);
        return slot;
      }
      var img = document.createElement("img");
      img.src = item.src;
      img.alt = item.title || "";
      img.decoding = "async";
      slot.appendChild(img);
      appendMediaStamp(slot, item);
      return slot;
    }

    function appendMediaStamp(slot, item) {
      if (!item || !item.badge) return;
      var stamp = document.createElement("span");
      stamp.className = "media-stamp";
      stamp.setAttribute("aria-hidden", "true");
      stamp.textContent = item.badge;
      slot.appendChild(stamp);
    }

    function whenLbImageReady(media, cb) {
      if (!media) {
        cb();
        return;
      }
      if (media.tagName === "VIDEO") {
        if (media.readyState >= 1 || media.poster) {
          cb();
          return;
        }
        media.addEventListener("loadedmetadata", cb, { once: true });
        media.addEventListener("error", cb, { once: true });
        return;
      }
      if (media.complete && media.naturalWidth > 0) {
        cb();
        return;
      }
      media.addEventListener("load", cb, { once: true });
      media.addEventListener("error", cb, { once: true });
    }

    /** Fixed 16:9 lightbox frame — alle vergrote foto’s even groot. */
    function fitLbFrameToMedia(mediaEl) {
      var frame = ensureLbFrame();
      if (!frame) return;
      var maxW = Math.min(window.innerWidth * 0.92, 1100);
      var maxH = Math.min(window.innerHeight * 0.82, window.innerHeight - 7.5 * 16);
      var ar = 16 / 9;
      var w = maxW;
      var h = w / ar;
      if (h > maxH) {
        h = maxH;
        w = h * ar;
      }
      frame.style.width = Math.round(w) + "px";
      frame.style.height = Math.round(h) + "px";
    }

    function setLbCaption(item) {
      if (!lbCaption || !item) return;
      lbCaption.textContent =
        (item.title || "") + " (" + (lbIndex + 1) + "/" + lbItems.length + ")";
    }

    function sampleRollingWaveFront(progress, phase, direction) {
      var steps = 48;
      var amp1 = 0.14;
      var amp2 = 0.055;
      var lean = 0.04;
      var front = [];
      var dir = direction >= 0 ? 1 : -1;
      for (var i = 0; i <= steps; i++) {
        var t = i / steps;
        var y = t * 100;
        var swell = Math.sin(t * Math.PI * 2.5 + phase);
        var chop = Math.sin(t * Math.PI * 5.2 + phase * 1.7);
        var crest = swell * amp1 + chop * amp2;
        var roll = Math.cos(t * Math.PI * 2.5 + phase) * lean * dir;
        var x = (progress + crest + roll) * 100;
        front.push([x, y]);
      }
      return front;
    }

    function rollingWaveClipPath(progress, phase, direction) {
      var front = sampleRollingWaveFront(progress, phase, direction);
      var pts = [];
      if (direction >= 0) {
        pts.push("0% 0%");
        for (var i = 0; i < front.length; i++) {
          pts.push(front[i][0].toFixed(2) + "% " + front[i][1].toFixed(2) + "%");
        }
        pts.push("0% 100%");
      } else {
        pts.push("100% 0%");
        for (var j = 0; j < front.length; j++) {
          pts.push(front[j][0].toFixed(2) + "% " + front[j][1].toFixed(2) + "%");
        }
        pts.push("100% 100%");
      }
      return "polygon(" + pts.join(", ") + ")";
    }

    function rollingWaveFoamClipPath(progress, phase, direction) {
      var outer = sampleRollingWaveFront(progress, phase, direction);
      var band = direction >= 0 ? 0.07 : -0.07;
      var inner = sampleRollingWaveFront(progress - band, phase, direction);
      var pts = [];
      for (var i = 0; i < outer.length; i++) {
        pts.push(outer[i][0].toFixed(2) + "% " + outer[i][1].toFixed(2) + "%");
      }
      for (var k = inner.length - 1; k >= 0; k--) {
        pts.push(inner[k][0].toFixed(2) + "% " + inner[k][1].toFixed(2) + "%");
      }
      return "polygon(" + pts.join(", ") + ")";
    }

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function cancelLbWipe() {
      if (lbWipeRaf) {
        cancelAnimationFrame(lbWipeRaf);
        lbWipeRaf = 0;
      }
      lbWiping = false;
    }

    function runRollingWaveWipe(incoming, foam, direction, onDone) {
      var start = performance.now();
      var startP = direction >= 0 ? -0.24 : 1.24;
      var endP = direction >= 0 ? 1.24 : -0.24;

      function apply(progress, phase) {
        incoming.style.clipPath = rollingWaveClipPath(progress, phase, direction);
        if (foam) {
          foam.style.clipPath = rollingWaveFoamClipPath(progress, phase, direction);
        }
      }

      function tick(now) {
        var raw = Math.min(1, (now - start) / LB_WIPE_MS);
        var t = easeInOutCubic(raw);
        var progress = startP + (endP - startP) * t;
        var phase = raw * Math.PI * 3.6;
        apply(progress, phase);
        if (raw < 1) {
          lbWipeRaf = requestAnimationFrame(tick);
        } else {
          lbWipeRaf = 0;
          incoming.style.clipPath = "";
          if (foam) foam.style.clipPath = "";
          if (onDone) onDone();
        }
      }

      apply(startP, 0);
      lbWipeRaf = requestAnimationFrame(tick);
    }

    function renderLightbox() {
      var item = lbItems[lbIndex];
      if (!item) return;
      var frame = ensureLbFrame();
      frame.replaceChildren();
      var base = createLbMediaEl(item, "lb-media--base");
      frame.appendChild(base);
      setLbCaption(item);
      var media = base.querySelector("img, video");
      whenLbImageReady(media, function () {
        fitLbFrameToMedia(media);
      });
    }

    function openLightbox(items, index) {
      lbItems = items || [];
      lbIndex = index;
      if (!lbItems.length) return;
      lastFocused = document.activeElement;
      cancelLbWipe();
      renderLightbox();
      lightbox.classList.remove("lb-zoom-out");
      lightbox.classList.remove("lb-zoom-in");
      lightbox.hidden = false;
      lightbox.classList.add("is-open");
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          lightbox.classList.add("lb-zoom-in");
        });
      });
      document.body.style.overflow = "hidden";
    }

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      cancelLbWipe();
      function finish() {
        lightbox.hidden = true;
        lightbox.classList.remove("is-open", "lb-zoom-in", "lb-zoom-out");
        var frame = ensureLbFrame();
        frame.querySelectorAll("video").forEach(function (video) {
          video.pause();
        });
        frame.replaceChildren();
        frame.style.width = "";
        frame.style.height = "";
        document.body.style.overflow = "";
        lbIndex = -1;
        if (lastFocused) lastFocused.focus();
      }
      lightbox.classList.remove("lb-zoom-in");
      lightbox.classList.add("lb-zoom-out");
      window.setTimeout(finish, 280);
    }

    function stepLightbox(delta) {
      if (!lbItems.length || lbWiping) return;
      if (lbItems.length === 1) return;
      var frame = ensureLbFrame();
      var nextIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
      var nextItem = lbItems[nextIndex];
      if (!nextItem) return;

      var base = frame.querySelector(".lb-media--base");
      if (!base) {
        renderLightbox();
        base = frame.querySelector(".lb-media--base");
      }
      if (!base) return;

      frame.querySelectorAll(".lb-media--incoming, .lb-wave-foam").forEach(function (el) {
        el.remove();
      });

      var direction = delta >= 0 ? 1 : -1;
      var incoming = createLbMediaEl(nextItem, "lb-media--incoming");
      var foam = document.createElement("div");
      foam.className = "lb-wave-foam";
      foam.setAttribute("aria-hidden", "true");
      frame.appendChild(incoming);
      frame.appendChild(foam);

      lbIndex = nextIndex;
      setLbCaption(nextItem);

      var incomingMedia = incoming.querySelector("img, video");
      whenLbImageReady(incomingMedia, function () {
        if (!incoming.isConnected) return;
        fitLbFrameToMedia(incomingMedia);
        lbWiping = true;
        runRollingWaveWipe(incoming, foam, direction, function () {
          if (base.isConnected) base.remove();
          if (foam.isConnected) foam.remove();
          incoming.className = "lb-media lb-media--base";
          incoming.style.clipPath = "";
          lbWiping = false;
        });
      });
    }

    function collectGroupItems(trigger) {
      var group =
        trigger.closest("[data-lightbox-group]") ||
        trigger.closest("[data-portfolio-panel]") ||
        document;
      var nodes = group.querySelectorAll("[data-lightbox-trigger]");
      var items = [];
      var startIndex = 0;
      nodes.forEach(function (node, i) {
        var src = node.getAttribute("data-src");
        if (!src) return;
        if (node === trigger) startIndex = items.length;
        items.push({
          src: src,
          video: node.getAttribute("data-video") || "",
          badge: node.getAttribute("data-badge") || "",
          title: node.getAttribute("data-title") || "",
          text: node.getAttribute("data-text") || ""
        });
      });
      return { items: items, index: startIndex };
    }

    // Event delegation so late-unlocked portfolio photos also work
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-lightbox-trigger]");
      if (!trigger || !document.contains(trigger)) return;
      e.preventDefault();
      var pack = collectGroupItems(trigger);
      openLightbox(pack.items, pack.index);
    });

    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    if (lbPrev) lbPrev.addEventListener("click", function () { stepLightbox(-1); });
    if (lbNext) lbNext.addEventListener("click", function () { stepLightbox(1); });
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox || e.target === lbStage) closeLightbox();
    });
    document.addEventListener("keydown", function (e) {
      if (!isLightboxOpen()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
        return;
      }
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
    });
  }

  // ---- portfolio filters (legacy flat grid) ----
  var filterBar = document.querySelector("[data-filter-bar]");
  var filterGrid = document.querySelector("[data-filter-grid]");
  if (filterBar && filterGrid) {
    var chips = filterBar.querySelectorAll("[data-filter]");
    var items = filterGrid.querySelectorAll("[data-category]");
    filterBar.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-filter]");
      if (!chip) return;
      chips.forEach(function (c) { c.classList.toggle("is-active", c === chip); });
      var value = chip.getAttribute("data-filter");
      items.forEach(function (item) {
        var show = value === "all" || item.getAttribute("data-category") === value;
        item.hidden = !show;
      });
    });
  }

  // ---- portfolio groups (click a service type → customer photos) ----
  var portfolioRoot = document.querySelector("[data-portfolio-root]");
  if (portfolioRoot) {
    var overview = portfolioRoot.querySelector("[data-portfolio-overview]");
    var panels = portfolioRoot.querySelectorAll("[data-portfolio-panel]");
    var gate = portfolioRoot.querySelector("[data-portfolio-gate]");
    var gateForm = portfolioRoot.querySelector("[data-portfolio-gate-form]");
    var gateInput = portfolioRoot.querySelector("[data-portfolio-gate-input]");
    var gateError = portfolioRoot.querySelector("[data-portfolio-gate-error]");
    var pendingGroup = null;
    // In-memory only (never cookie / localStorage) — cleared when leaving the group
    var unlockTokens = Object.create(null);

    var pi18n = {};
    try {
      var i18nEl = document.getElementById("portfolio-i18n");
      if (i18nEl) pi18n = JSON.parse(i18nEl.textContent || "{}");
    } catch (e) { /* ignore */ }

    function fillGateLabels() {
      var title = portfolioRoot.querySelector("[data-portfolio-gate-title]");
      var lead = portfolioRoot.querySelector("[data-portfolio-gate-lead]");
      var label = portfolioRoot.querySelector("[data-portfolio-gate-label]");
      var submit = portfolioRoot.querySelector("[data-portfolio-gate-submit]");
      var cancel = portfolioRoot.querySelector("[data-portfolio-gate-cancel]");
      if (title) title.textContent = pi18n.passwordTitle || "Beveiligde map";
      if (lead) lead.textContent = pi18n.passwordLead || "";
      if (label) label.textContent = pi18n.passwordLabel || "Wachtwoord";
      if (submit) submit.textContent = pi18n.passwordSubmit || "Ontgrendelen";
      if (cancel) cancel.textContent = pi18n.passwordCancel || "Annuleren";
    }
    fillGateLabels();

    function withUnlockToken(src, token) {
      if (!src || !token) return src;
      try {
        var u = new URL(src, window.location.origin);
        u.searchParams.set("u", token);
        return u.pathname + u.search;
      } catch (err) {
        var sep = src.indexOf("?") === -1 ? "?" : "&";
        return src + sep + "u=" + encodeURIComponent(token);
      }
    }

    function stripUnlockToken(src) {
      if (!src) return src;
      try {
        var u = new URL(src, window.location.origin);
        u.searchParams.delete("u");
        return u.pathname + u.search + u.hash;
      } catch (err) {
        return src.replace(/([?&])u=[^&]*&?/g, "$1").replace(/[?&]$/, "");
      }
    }

    function clearUnlockTokens() {
      unlockTokens = Object.create(null);
    }

    // Put protected images back to deferred state so the next unlock is required
    function lockProtectedPanels() {
      panels.forEach(function (panel) {
        if (panel.getAttribute("data-portfolio-protected") !== "true") return;
        var placeholder =
          "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
        panel.querySelectorAll("img").forEach(function (img) {
          var src = img.getAttribute("data-src") || img.getAttribute("src");
          if (!src || src.indexOf("data:") === 0) return;
          img.setAttribute("data-src", stripUnlockToken(src));
          img.setAttribute("src", placeholder);
        });
        panel.querySelectorAll("[data-lightbox-trigger][data-src]").forEach(function (btn) {
          btn.setAttribute("data-src", stripUnlockToken(btn.getAttribute("data-src")));
          if (btn.getAttribute("data-video")) {
            btn.setAttribute("data-video", stripUnlockToken(btn.getAttribute("data-video")));
          }
        });
      });
    }

    function showOverview() {
      if (overview) overview.hidden = false;
      panels.forEach(function (panel) { panel.hidden = true; });
      // Forget unlock so the next open always asks for the password again
      clearUnlockTokens();
      lockProtectedPanels();
      hideGate();
      if (history.replaceState) {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } else {
        window.location.hash = "";
      }
      if (overview) overview.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function revealPanelImages(panel, token) {
      if (!panel) return;
      panel.querySelectorAll("img[data-src]").forEach(function (img) {
        var src = img.getAttribute("data-src");
        if (src) {
          img.setAttribute("src", withUnlockToken(src, token));
          img.removeAttribute("data-src");
        }
      });
      // Lightbox triggers also need the token on data-src
      if (token) {
        panel.querySelectorAll("[data-lightbox-trigger][data-src]").forEach(function (btn) {
          var src = stripUnlockToken(btn.getAttribute("data-src"));
          if (src) btn.setAttribute("data-src", withUnlockToken(src, token));
          var videoSrc = stripUnlockToken(btn.getAttribute("data-video"));
          if (videoSrc) btn.setAttribute("data-video", withUnlockToken(videoSrc, token));
        });
      }
    }

    function showPanel(id) {
      var panel = portfolioRoot.querySelector('[data-portfolio-panel="' + id + '"]');
      if (!panel) return;
      if (overview) overview.hidden = true;
      panels.forEach(function (p) { p.hidden = p !== panel; });
      revealPanelImages(panel, unlockTokens[id] || null);
      if (history.replaceState) {
        history.replaceState(null, "", "#" + id);
      } else {
        window.location.hash = id;
      }
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function hideGate() {
      if (!gate) return;
      gate.hidden = true;
      pendingGroup = null;
      if (gateError) {
        gateError.hidden = true;
        gateError.textContent = "";
      }
      if (gateForm) gateForm.reset();
      document.body.style.overflow = "";
    }

    function showGate(id) {
      if (!gate) {
        showPanel(id);
        return;
      }
      pendingGroup = id;
      gate.hidden = false;
      document.body.style.overflow = "hidden";
      if (gateError) {
        gateError.hidden = true;
        gateError.textContent = "";
      }
      if (gateInput) {
        gateInput.value = "";
        setTimeout(function () { gateInput.focus(); }, 50);
      }
    }

    function openGroup(id) {
      if (!id) return;
      var panel = portfolioRoot.querySelector('[data-portfolio-panel="' + id + '"]');
      if (!panel) return;

      var isProtected =
        panel.getAttribute("data-portfolio-protected") === "true" ||
        Boolean(
          portfolioRoot.querySelector(
            '[data-portfolio-open="' + id + '"][data-portfolio-protected="true"]'
          )
        );

      if (!isProtected) {
        showPanel(id);
        return;
      }

      // Always ask for password — never reuse cookies or prior session unlock
      delete unlockTokens[id];
      showGate(id);
    }

    if (gateForm) {
      gateForm.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!pendingGroup) return;
        var pwd = gateInput ? gateInput.value : "";
        if (gateError) {
          gateError.hidden = true;
          gateError.textContent = "";
        }
        fetch("/api/portfolio/unlock", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ group: pendingGroup, password: pwd })
        })
          .then(function (res) {
            return res.json().then(function (json) {
              return { ok: res.ok, json: json };
            });
          })
          .then(function (result) {
            if (!result.ok || !result.json.ok) {
              if (gateError) {
                gateError.textContent = pi18n.passwordError || "Onjuist wachtwoord.";
                gateError.hidden = false;
              }
              if (gateInput) {
                gateInput.select();
                gateInput.focus();
              }
              return;
            }
            var group = pendingGroup;
            // Keep token only in memory for this view (not cookie)
            if (result.json.token) {
              unlockTokens[group] = result.json.token;
            }
            hideGate();
            showPanel(group);
          })
          .catch(function () {
            if (gateError) {
              gateError.textContent = pi18n.passwordError || "Onjuist wachtwoord.";
              gateError.hidden = false;
            }
          });
      });
    }

    portfolioRoot.addEventListener("click", function (e) {
      var openBtn = e.target.closest("[data-portfolio-open]");
      if (openBtn) {
        e.preventDefault();
        openGroup(openBtn.getAttribute("data-portfolio-open"));
        return;
      }
      var backBtn = e.target.closest("[data-portfolio-back]");
      if (backBtn) {
        e.preventDefault();
        showOverview();
        return;
      }
      if (e.target.closest("[data-portfolio-gate-close]")) {
        e.preventDefault();
        hideGate();
      }
    });

    // Deep-link: /portfolio/#victron or #boattracking
    var hash = (window.location.hash || "").replace(/^#/, "");
    if (hash) openGroup(hash);
  }

  // ---- Hero photo viewer: boat and camper ----
  (function initHeroPhotoViewer() {
    var heroViewer = document.querySelector("[data-hero-photo-viewer]");
    if (!heroViewer) return;

    var heroImg = heroViewer.querySelector("[data-hero-photo-img]");
    var heroCaption = heroViewer.querySelector("[data-hero-photo-caption]");
    var heroClose = heroViewer.querySelector("[data-hero-photo-close]");

    function alignHeroCaption() {
      if (!heroImg || !heroCaption) return;
      var width = heroImg.getBoundingClientRect().width;
      heroCaption.style.width = width ? width + "px" : "";
    }

    function closeHeroPhoto() {
      heroViewer.hidden = true;
      if (heroImg) heroImg.removeAttribute("src");
      if (heroCaption) heroCaption.style.width = "";
    }

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-hero-photo]");
      if (!trigger) return;
      e.preventDefault();
      var src = trigger.getAttribute("data-hero-photo");
      var caption = trigger.getAttribute("data-hero-caption") || "";
      var captionHref = trigger.getAttribute("data-hero-caption-href") || "";
      if (!src || !heroImg) return;
      heroImg.src = src;
      heroImg.alt = caption;
      if (heroCaption) {
        heroCaption.textContent = "";
        if (captionHref) {
          var captionLink = document.createElement("a");
          captionLink.href = captionHref;
          captionLink.target = "_blank";
          captionLink.rel = "noopener noreferrer";
          captionLink.textContent = caption;
          heroCaption.appendChild(captionLink);
        } else {
          heroCaption.textContent = caption;
        }
      }
      heroViewer.hidden = false;
      if (heroImg.complete) alignHeroCaption();
      else heroImg.addEventListener("load", alignHeroCaption, { once: true });
    });

    window.addEventListener("resize", function () {
      if (!heroViewer.hidden) alignHeroCaption();
    });

    if (heroClose) heroClose.addEventListener("click", closeHeroPhoto);
    heroViewer.addEventListener("click", function (e) {
      if (e.target === heroViewer) closeHeroPhoto();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !heroViewer.hidden) closeHeroPhoto();
    });
  })();

  // ---- Black Friday side tab (dismissible, right edge) ----
  (function initPromoSideTab() {
    var tab = document.querySelector("[data-promo-side-tab]");
    if (!tab) return;

    var endsAt = tab.getAttribute("data-promo-ends") || "";
    var endMs = Date.parse(endsAt);
    var storageKey = "pointit-bf-side-tab:" + endsAt;
    if (Number.isFinite(endMs) && Date.now() >= endMs) {
      tab.remove();
      return;
    }
    try {
      if (localStorage.getItem(storageKey) === "1") {
        tab.remove();
        return;
      }
    } catch (e) { /* private mode */ }

    var closeBtn = tab.querySelector("[data-promo-side-close]");
    if (closeBtn) {
      closeBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        try {
          localStorage.setItem(storageKey, "1");
        } catch (err) { /* private mode */ }
        tab.hidden = true;
        tab.remove();
      }, true);
    }
  })();
})();
