/* =========================================================================
   SINGLE-SECTION PORTFOLIO NAVIGATION — navigation.js

   Vanilla JavaScript; no routing dependency and no DOM reconstruction.

   - Existing main <section> elements are reused; inactive sections use
     native `hidden`, removing rendered layout and keyboard/pointer access.
   - One centralized showSection() updates visibility + active navigation.
   - Home maps to existing #hero; URL uses #home and existing hashes are
     accepted. Invalid hashes safely fall back to Home.
   - Nav + any internal section links share one click handler.
   - hashchange/popstate support Back/Forward, direct links, refresh.
   - `history.pushState` avoids scrolling to hidden sections; scroll resets
     after showing destination. Reduced-motion disables view transition.
   - Preserves profile, achievements, lightbox, skills, and projects
     handlers initialized elsewhere. No `applyShared`.
   ========================================================================= */

(function () {
  "use strict";

  var MAIN_SELECTOR = "main > section.main-section";
  var NAV_LINK_SELECTOR = ".site-nav__link";
  var INTERNAL_LINK_SELECTOR = 'a[href^="#"]';
  var HOME_SECTION_ID = "hero";
  var HOME_HASH = "home";
  var VIEW_ENTER_CLASS = "is-view-active";

  var sections = [];
  var navLinks = [];
  var currentSectionId = null;
  var enterFrame = null;
  var reducedMotionQuery = null;

  /* -------------------------- DOM readiness -------------------------- */

  // Start navigation after the main section elements have been parsed.
  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true });
    else fn();
  }

  /* ---------------------------- URL hashes ---------------------------- */

  // Decode a hash safely; malformed percent escapes should not stop navigation.
  function safeDecode(value) {
    try { return decodeURIComponent(value); } catch (e) { return value; }
  }

  // Read the current URL fragment as a normalized section key.
  function hashKey() {
    return safeDecode(String(window.location.hash || "").replace(/^#/, "")).trim().toLowerCase();
  }

  /* Resolve existing hashes + #home/#hero to a known main section. */
  function sectionForKey(key) {
    var normalized = String(key || "").trim().toLowerCase();
    if (normalized === HOME_HASH || normalized === "hero" || normalized === "") return HOME_SECTION_ID;

    for (var i = 0; i < sections.length; i++) {
      if (sections[i].id.toLowerCase() === normalized) return sections[i].id;
    }
    return HOME_SECTION_ID; // invalid hashes safely fall back Home
  }

  // Resolve the URL fragment to an existing main section.
  function requestedSection() { return sectionForKey(hashKey()); }

  // Use #home in the URL while the Home section keeps its existing #hero ID.
  function canonicalHash(sectionId) {
    return sectionId === HOME_SECTION_ID ? HOME_HASH : sectionId;
  }

  /* ------------------------ Section switching ------------------------ */

  // Return the page to the top after the next section becomes visible.
  function resetScroll() {
    // Reset after `hidden=false`; no smooth scrolling on section switching.
    var root = document.documentElement;
    var main = document.getElementById("main-content");
    window.scrollTo(0, 0);
    if (root) root.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    if (main) main.scrollTop = 0;
  }

  // Mark the link for the active section and clear the state from the others.
  function updateNavigation(sectionId) {
    navLinks.forEach(function (link) {
      var href = link.getAttribute("href") || "";
      var key = safeDecode(href.replace(/^#/, "")).trim().toLowerCase();
      var linkSection = sectionForKey(key);
      var active = linkSection === sectionId;
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
      link.classList.toggle("is-active", active); // existing active hook; CSS style unchanged
    });
  }

  /* Centralized section switching; does not clone/recreate existing DOM. */
  function showSection(sectionId, options) {
    options = options || {};
    var targetId = sectionForKey(sectionId);
    var target = document.getElementById(targetId);
    if (!target) return HOME_SECTION_ID;

    if (enterFrame !== null) {
      window.cancelAnimationFrame(enterFrame);
      enterFrame = null;
    }

    sections.forEach(function (section) {
      var active = section === target;
      section.hidden = !active; // native hidden removes layout + focus + pointer
      section.classList.toggle(VIEW_ENTER_CLASS, false);
      if (!active) section.setAttribute("aria-hidden", "true");
      else section.removeAttribute("aria-hidden");
    });

    currentSectionId = target.id;
    updateNavigation(currentSectionId);

    // Subtle restrained entrance only; hidden content never occupies space.
    target.classList.remove(VIEW_ENTER_CLASS);
    if (!reducedMotionQuery || !reducedMotionQuery.matches) {
      void target.offsetWidth; // restart animation without layout reconstruction
      target.classList.add(VIEW_ENTER_CLASS);
    }

    resetScroll();

    var hash = canonicalHash(target.id);
    if (options.updateHash !== false) {
      var newHash = "#" + hash;
      if (window.location.hash !== newHash) {
        if (options.replaceHistory) window.history.replaceState(null, "", newHash);
        else window.history.pushState(null, "", newHash);
      }
    }

    return target.id;
  }

  // Update the visible section after a direct link, hash, or history change.
  function syncFromLocation(options) {
    showSection(requestedSection(), options || { updateHash: false });
    // Normalize invalid/missing hashes and canonical Home without adding history.
    var canonical = "#" + canonicalHash(currentSectionId);
    if (window.location.hash.toLowerCase() !== canonical.toLowerCase()) {
      window.history.replaceState(null, "", canonical);
    }
  }

  /* --------------------------- User events --------------------------- */

  // Switch sections for internal links while leaving skip and external links alone.
  function onInternalClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    var link = event.target && event.target.closest ? event.target.closest(INTERNAL_LINK_SELECTOR) : null;
    if (!link) return;

    var href = link.getAttribute("href") || "";
    var key = safeDecode(href.replace(/^#/, "")).trim().toLowerCase();
    if (!key || key === "main-content") return; // skip-link untouched

    // Only switch when target is a known main section; external links unchanged.
    var targetId = sectionForKey(key);
    var target = document.getElementById(targetId);
    if (!target || !target.classList.contains("main-section")) return;
    // Unknown invalid hashes should fall back Home, not native-scroll.
    event.preventDefault();
    showSection(targetId);
  }

  // Keep the visible section aligned with a changed URL fragment.
  function onHashChange() { syncFromLocation({ updateHash: false }); }

  // Keep the visible section aligned when Back or Forward changes history.
  function onPopState() { syncFromLocation({ updateHash: false }); }

  /* --------------------------- Initialization --------------------------- */

  ready(function () {
    sections = Array.from(document.querySelectorAll(MAIN_SELECTOR));
    navLinks = Array.from(document.querySelectorAll(NAV_LINK_SELECTOR));
    if (!sections.length) return;

    reducedMotionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

    // Single-view initial state; no content reconstruction.
    sections.forEach(function (section) { section.hidden = true; });
    syncFromLocation({ updateHash: false, replaceHistory: true });

    document.addEventListener("click", onInternalClick);
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onPopState);
  });
})();
