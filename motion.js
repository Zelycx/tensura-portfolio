/* =========================================================================
   MOTION — motion.js

   Restrained, isolated animation system. Does NOT rewrite existing markup,
   styles, or scripts; adds scoped classes only. No animation library, no
   extra animation loop (IntersectionObserver + CSS transitions only).

   Goals (intentional, not "animate everything"):
     - smooth page entrance,
     - subtle section reveal on scroll.
   Existing hovers/transitions, navigation, buttons, links, profile toggle,
   scrolling, and the Earth/Clock/Raphael Three.js scenes are untouched and
   never blocked. 

   Safety / accessibility:
     - Progressive enhancement: content is VISIBLE by default. Hiding is
       applied only after JS adds `html.js-reveal-ready`; if JS fails or is
       off, nothing is hidden.
     - prefers-reduced-motion: reduce => no hiding, no motion; everything
       stays visible. Reacts to changes at runtime.
     - Only existing `<section>`s in <main> are targeted; nothing added.
     - No layout shift caused by us; no scroll locking; no interference.
   ========================================================================= */

(function () {
  "use strict";

  var html = document.documentElement;

  // Existing sections inside main (do NOT touch header / etc.).
  var SECTION_SELECTOR = "main > section";

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var observer = null;
  var revealedTargets = [];
  var titleTimer = 0;
  var titleSwapTimer = 0;
  var titleObserver = null;
  var brandObserver = null;
  var heroVisibilityObserver = null;
  var loaderVisibilityObserver = null;
  var titleVisibilityHandler = null;

  /* ------------------------- reduced motion ------------------------- */

  // Read the current accessibility preference before starting an animation.
  function reducedMotion() {
    return !!(motionQuery && motionQuery.matches);
  }

  /* ---------------------------- reveal ------------------------------ */

  var HERO_LEFT_SELECTOR = [
    "#hero .hero__eyebrow",
    "#hero .hero__title",
    "#hero .hero__role",
    "#hero .hero__affiliation",
    "#hero .hero__intro",
    "#hero .hero__expertise",
    "#hero .hero__actions",
    "#hero .hero__social"
  ].join(",");

  /* Left-side Hero entrance only; right profile untouched. Content remains
     visible without JS. Transform+opacity no layout shifts. Phone remains
     interactive immediately in source/focus/keyboard; motion never gates click. */
  function setupHeroLeftEntrance() {
    if (reducedMotion()) return;
    var targets = Array.from(document.querySelectorAll(HERO_LEFT_SELECTOR));
    if (!targets.length) return;
    targets.forEach(function (el, index) {
      el.classList.add("hero__left-enter");
      el.style.transitionDelay = (index * 160) + "ms"; // relaxed cascade; phone remains interactive
    });
    // One shared two-frame reveal; no loop, no delayed interaction.
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        targets.forEach(function (el) { el.classList.add("is-visible"); });
      });
    });
  }

  /* Rotate the professional title while Home is active; pause off-view. */
  function setupHeroTitleRotation() {
    var hero = document.getElementById("hero");
    var title = document.getElementById("hero-title-current");
    if (!hero || !title) return;

    var roles = ["AI Engineer", "Software Engineer", "Web Designer", "UI/UX Designer", "BSIT Student", "FullStack Developer"];
    var index = -1; // The complete opening headline is present in the source HTML.

    function tick() {
      titleTimer = 0;
      index = (index + 1) % roles.length;
      if (!reducedMotion()) title.classList.add("is-changing");
      titleSwapTimer = window.setTimeout(function () {
        title.textContent = roles[index];
        title.classList.remove("is-changing");
        titleSwapTimer = 0;
      }, reducedMotion() ? 0 : 230);
      scheduleNext();
    }

    function scheduleNext() {
      if (titleTimer) window.clearTimeout(titleTimer);
      titleTimer = 0;
      var loaderPresent = document.documentElement.classList.contains("has-site-loader") || !!document.getElementById("site-loader");
      if (!document.hidden && !hero.hidden && !loaderPresent) titleTimer = window.setTimeout(tick, 3900);
    }

    if (typeof MutationObserver !== "undefined") {
      heroVisibilityObserver = new MutationObserver(scheduleNext);
      heroVisibilityObserver.observe(hero, { attributes: true, attributeFilter: ["hidden"] });
      loaderVisibilityObserver = new MutationObserver(scheduleNext);
      loaderVisibilityObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      if (document.body) loaderVisibilityObserver.observe(document.body, { childList: true });
    }
    titleVisibilityHandler = scheduleNext;
    document.addEventListener("visibilitychange", titleVisibilityHandler);
    scheduleNext();
  }

  /* Brand text and portrait enter once, on the first actual visit to About. */
  function setupBrandIntroduction() {
    var brand = document.querySelector("#about .about-brand");
    if (!brand) return;

    function enter() {
      if (brand.classList.contains("is-entered")) return;
      brand.classList.add("is-entered");
      if (brandObserver) {
        brandObserver.disconnect();
        brandObserver = null;
      }
    }

    if (reducedMotion() || typeof IntersectionObserver === "undefined") {
      enter();
      return;
    }
    brandObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) enter();
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
    brandObserver.observe(brand);
  }

  // Reveal sections as they enter view, then stop observing each one.
  function onIntersect(entries, obs) {
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      }
    }
  }

  // Make every observed section visible when reduced motion is enabled.
  function revealAll() {
    for (var i = 0; i < revealedTargets.length; i++) {
      revealedTargets[i].classList.add("is-visible");
    }
  }

  // Stop the observer when preferences change or the page unloads.
  function teardownReveal() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  // Add scroll reveals only when motion is allowed and IntersectionObserver exists.
  function setupReveal() {
    // Nothing to reveal / respect reduced motion: keep everything visible.
    if (reducedMotion()) {
      return;
    }

    var targets = document.querySelectorAll(SECTION_SELECTOR);
    if (!targets.length) {
      return;
    }

    // Enable scoped hiding ONLY now that JS is running.
    html.classList.add("js-reveal-ready");

    revealedTargets = [];

    if (typeof IntersectionObserver === "undefined") {
      // No observer support: show everything, no hiding.
      html.classList.remove("js-reveal-ready");
      return;
    }

    observer = new IntersectionObserver(onIntersect, {
      root: null,
      rootMargin: "0px 0px -8% 0px",
      threshold: 0.04,
    });

    for (var i = 0; i < targets.length; i++) {
      var el = targets[i];
      // Hero is above the fold: treat as entrance, reveal immediately.
      if (el.id === "hero") {
        el.classList.add("is-visible");
        continue;
      }
      el.classList.add("reveal");
      revealedTargets.push(el);
      observer.observe(el);
    }
  }

  /* ---------------------- react to pref changes ---------------------- */

  // Rebuild or remove section reveals when the OS motion setting changes.
  function onMotionPreferenceChange() {
    if (reducedMotion()) {
      teardownReveal();
      revealAll();
      html.classList.remove("js-reveal-ready");
    } else {
      // Re-run a clean setup for the new preference.
      teardownReveal();
      html.classList.remove("js-reveal-ready");
      var targets = document.querySelectorAll(SECTION_SELECTOR);
      for (var i = 0; i < targets.length; i++) {
        targets[i].classList.remove("reveal");
        targets[i].classList.remove("is-visible");
      }
      revealedTargets = [];
      setupReveal();
    }
  }

  /* ------------------------------ setup ------------------------------ */

  // Wait until the page sections exist before selecting animation targets.
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  ready(function () {
    setupReveal();
    setupHeroLeftEntrance();
    setupHeroTitleRotation();
    setupBrandIntroduction();

    if (motionQuery) {
      if (typeof motionQuery.addEventListener === "function") {
        motionQuery.addEventListener("change", onMotionPreferenceChange);
      } else if (typeof motionQuery.addListener === "function") {
        motionQuery.addListener(onMotionPreferenceChange);
      }
    }
  });

  // Cleanup if the page is unloaded.
  window.addEventListener("pagehide", teardownReveal, { once: true });
  window.addEventListener("pagehide", function () {
    if (titleTimer) window.clearTimeout(titleTimer);
    if (titleSwapTimer) window.clearTimeout(titleSwapTimer);
    if (titleObserver) titleObserver.disconnect();
    if (brandObserver) brandObserver.disconnect();
    if (heroVisibilityObserver) heroVisibilityObserver.disconnect();
    if (loaderVisibilityObserver) loaderVisibilityObserver.disconnect();
    if (titleVisibilityHandler) document.removeEventListener("visibilitychange", titleVisibilityHandler);
  }, { once: true });
})();
