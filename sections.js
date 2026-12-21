/* =========================================================================
   FOCUSED SECTION INTERACTIONS — sections.js

   Vanilla JavaScript only. No dependencies or extra animation loop.
   Feature groups below handle achievements, skills, projects, Contact
   backgrounds, the shared image viewer, and phone-number copying. Hero profile
   toggling, loading, title motion, and main-section navigation live in their
   own files.

   ACHIEVEMENTS
      - Keep the original achievement markup/content in HTML.
      - Build a left chapter selector + right selected-achievement panel.
      - Semantic buttons + W3C ARIA tabs keyboard behavior.
      - First available achievement selected by default.
      - Restrained CSS transition only; no invented content.

   SKILLS
      - Seven existing categories; no pie chart or ratings.
      - W3C ARIA tab keyboard behavior; one panel at a time.
      - Existing HTML skill entries plus the additions listed in initialization.

   CV
      - Check CV opens the existing local PDF in an accessible native dialog.
      - Download CV remains a direct download link.
   ========================================================================= */

(function () {
  "use strict";

  /* ------------------------------ utilities ------------------------------ */

  // Run a feature initializer after its HTML is available.
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  // Return an element's trimmed text, or an empty string when it is missing.
  function text(el) {
    return el ? el.textContent.trim() : "";
  }

  /* The CIEL project and #HACKLaguna card share this one evidence collection. */
  var CIEL_HACKLAGUNA_EVIDENCE = [
    { src: "Assets/Project%20Images/%23hack.png", alt: "CIEL at #HACKLaguna 2026, evidence photograph 1" },
    { src: "Assets/Project%20Images/%23hack2.jpg", alt: "CIEL at #HACKLaguna 2026, evidence photograph 2" },
    { src: "Assets/Project%20Images/%23hack3.jpeg", alt: "CIEL at #HACKLaguna 2026, evidence photograph 3" },
    { src: "Assets/Project%20Images/%23hack4.jpeg", alt: "CIEL at #HACKLaguna 2026, evidence photograph 4" },
    { src: "Assets/Project%20Images/%23hack5.jpg", alt: "CIEL at #HACKLaguna 2026, evidence photograph 5" }
  ];

  // Build keyboard-accessible image buttons for the shared lightbox.
  function makeEvidenceButton(source, className, caption) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.setAttribute("data-lightbox-trigger", "");
    button.setAttribute("data-lightbox-src", source.src);
    button.setAttribute("data-lightbox-alt", source.alt || "Project evidence");
    button.setAttribute("data-lightbox-caption", caption || source.alt || "Project evidence");
    button.setAttribute("aria-label", "Enlarge image: " + (source.alt || "Project evidence"));
    var image = document.createElement("img");
    image.src = source.src;
    image.alt = source.alt || "Project evidence";
    image.loading = "lazy";
    image.decoding = "async";
    button.appendChild(image);
    return button;
  }

  // Render the shared evidence once for the achievement; project details reuse the same data.
  function initSharedCielGallery() {
    var gallery = document.querySelector('[data-shared-gallery="ciel-hacklaguna"]');
    if (!gallery || gallery.dataset.sharedGalleryReady === "true") return;
    CIEL_HACKLAGUNA_EVIDENCE.forEach(function (source) {
      gallery.appendChild(makeEvidenceButton(source, "evidence-gallery__item", "#HACKLaguna 2026 · CIEL: Your Safe Space"));
    });
    gallery.dataset.sharedGalleryReady = "true";
  }

  /* About biography journey: SVG stars and path use the native scroll track. */
  function initAboutBiography() {
    var bio = document.querySelector("#about .about__bio");
    var scrollArea = bio && bio.querySelector(".timeline-scroll");
    var timeline = scrollArea && scrollArea.querySelector(".timeline");
    var route = scrollArea && scrollArea.querySelector(".timeline__route");
    var basePath = route && route.querySelector(".timeline__route-base");
    var progressPath = route && route.querySelector(".timeline__route-progress");
    var chapterNodes = scrollArea ? Array.from(scrollArea.querySelectorAll(".timeline__item")) : [];
    var chapters = chapterNodes.map(function (item, index) {
      var description = item.querySelector(".timeline__text");
      if (description && !description.id) description.id = "about-bio-description-" + (index + 1);
      return {
        item: item,
        heading: item.querySelector(".timeline__heading"),
        description: description,
        star: item.querySelector(".timeline__star")
      };
    }).filter(function (chapter) { return chapter.heading && chapter.description && chapter.star; });

    if (!bio || !scrollArea || !timeline || !route || !basePath || !progressPath || !chapters.length) return;

    var activeChapter = null;
    var updateQueued = false;
    var routeLength = 0;
    var routeStops = [];
    var timelineBuilt = false;
    var isBuildingTimeline = false;
    var buildStepIndex = 0;
    var buildTimers = [];
    var buildObserver = null;
    var routeResizeObserver = null;

    function stopTimelineBuild(clearLights) {
      buildTimers.forEach(function (timer) { window.clearTimeout(timer); });
      buildTimers = [];
      isBuildingTimeline = false;
      bio.classList.remove("is-building");
      if (clearLights) chapters.forEach(function (chapter) { chapter.item.classList.remove("is-build-lit"); });
    }

    function finishTimelineBuild() {
      stopTimelineBuild(false);
      updateScrollProgress();
    }

    function buildNextSegment(targetIndex) {
      if (targetIndex >= chapters.length) {
        buildTimers.push(window.setTimeout(finishTimelineBuild, 100));
        return;
      }

      buildStepIndex = targetIndex;
      var distance = routeStops[targetIndex] || routeLength;
      progressPath.style.strokeDashoffset = String(Math.max(0, routeLength - distance));
      buildTimers.push(window.setTimeout(function () {
        chapters[targetIndex].item.classList.add("is-build-lit");
        buildNextSegment(targetIndex + 1);
      }, 760));
    }

    function startTimelineBuild() {
      if (timelineBuilt) return;
      timelineBuilt = true;
      isBuildingTimeline = true;
      buildStepIndex = 0;
      bio.classList.add("is-building");
      updateRouteGeometry();
      chapters.forEach(function (chapter) { chapter.item.classList.remove("is-build-lit"); });
      chapters[0].item.classList.add("is-build-lit");
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        chapters.forEach(function (chapter) { chapter.item.classList.add("is-build-lit"); });
        finishTimelineBuild();
        return;
      }
      buildTimers.push(window.setTimeout(function () { buildNextSegment(1); }, 80));
    }

    function setActiveChapter(chapter) {
      if (!chapter || chapter === activeChapter) return;
      activeChapter = chapter;

      chapters.forEach(function (entry) {
        var isActive = entry === chapter;
        entry.item.classList.toggle("is-active", isActive);
        entry.description.setAttribute("aria-hidden", String(!isActive));
        if (isActive) {
          entry.heading.setAttribute("aria-current", "step");
          entry.heading.setAttribute("aria-describedby", entry.description.id);
        } else {
          entry.heading.removeAttribute("aria-current");
          entry.heading.removeAttribute("aria-describedby");
        }
      });
    }

    // Rebuild the SVG from rendered star centers so the path stays aligned on resize.
    function updateRouteGeometry() {
      var areaRect = scrollArea.getBoundingClientRect();
      var points = chapters.map(function (chapter) {
        var rect = chapter.star.getBoundingClientRect();
        return {
          x: rect.left - areaRect.left + scrollArea.scrollLeft + rect.width / 2,
          y: rect.top - areaRect.top + scrollArea.scrollTop + rect.height / 2
        };
      });
      var width = Math.max(timeline.scrollWidth, Math.ceil(points[points.length - 1].x));
      var height = Math.max(timeline.scrollHeight, scrollArea.clientHeight);
      var pathData = points.map(function (point, index) {
        return (index === 0 ? "M " : "L ") + point.x.toFixed(1) + " " + point.y.toFixed(1);
      }).join(" ");
      routeStops = [0];
      for (var pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
        var previousPoint = points[pointIndex - 1];
        var currentPoint = points[pointIndex];
        routeStops.push(routeStops[pointIndex - 1] + Math.hypot(currentPoint.x - previousPoint.x, currentPoint.y - previousPoint.y));
      }

      route.setAttribute("width", String(width));
      route.setAttribute("height", String(height));
      route.setAttribute("viewBox", "0 0 " + width + " " + height);
      route.style.width = width + "px";
      route.style.height = height + "px";
      basePath.setAttribute("d", pathData);
      progressPath.setAttribute("d", pathData);
      routeLength = progressPath.getTotalLength();
      progressPath.style.strokeDasharray = routeLength + " " + routeLength;
      if (isBuildingTimeline) {
        var distance = routeStops[buildStepIndex] || 0;
        progressPath.style.strokeDashoffset = String(Math.max(0, routeLength - distance));
      } else {
        progressPath.style.strokeDashoffset = String(routeLength);
        updateScrollProgress();
      }
    }

    // Scroll position controls both the SVG dash and active chapter.
    function updateScrollProgress() {
      updateQueued = false;
      if (isBuildingTimeline) return;
      var maxScroll = Math.max(0, scrollArea.scrollWidth - scrollArea.clientWidth);
      var progress = maxScroll ? Math.max(0, Math.min(1, scrollArea.scrollLeft / maxScroll)) : 0;
      progressPath.style.strokeDashoffset = timelineBuilt ? "0" : String(routeLength * (1 - progress));
      var chapterIndex = Math.min(chapters.length - 1, Math.floor(progress * (chapters.length - 1) + 0.00001));
      setActiveChapter(chapters[chapterIndex]);
    }

    function queueScrollUpdate() {
      if (updateQueued) return;
      updateQueued = true;
      window.requestAnimationFrame(updateScrollProgress);
    }

    // Horizontal arrows and page keys move along the route without moving the page.
    function scrollWithKeyboard(event) {
      var amount = Math.max(40, Math.round(scrollArea.clientWidth * 0.82));
      var nextPosition;

      if (event.key === "ArrowRight") nextPosition = scrollArea.scrollLeft + 48;
      else if (event.key === "ArrowLeft") nextPosition = scrollArea.scrollLeft - 48;
      else if (event.key === "PageDown" || (event.key === " " && !event.shiftKey)) nextPosition = scrollArea.scrollLeft + amount;
      else if (event.key === "PageUp" || (event.key === " " && event.shiftKey)) nextPosition = scrollArea.scrollLeft - amount;
      else if (event.key === "Home") nextPosition = 0;
      else if (event.key === "End") nextPosition = scrollArea.scrollWidth;
      else return;

      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      scrollArea.scrollLeft = nextPosition;
      updateScrollProgress();
    }

    // A vertical wheel gesture over the track becomes horizontal travel.
    function scrollWithWheel(event) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (scrollArea.scrollWidth <= scrollArea.clientWidth) return;
      event.preventDefault();
      scrollArea.scrollLeft += event.deltaY;
    }

    bio.classList.add("is-enhanced");
    chapters.forEach(function (chapter) {
      chapter.description.setAttribute("aria-hidden", "true");
    });
    setActiveChapter(chapters[0]);

    scrollArea.addEventListener("scroll", queueScrollUpdate, { passive: true });
    scrollArea.addEventListener("keydown", scrollWithKeyboard);
    scrollArea.addEventListener("wheel", scrollWithWheel, { passive: false });
    if (typeof ResizeObserver !== "undefined") {
      routeResizeObserver = new ResizeObserver(function () {
        if (scrollArea.clientWidth) updateRouteGeometry();
      });
      // Re-align the route whenever its viewport changes size.
      routeResizeObserver.observe(scrollArea);
    } else {
      window.addEventListener("resize", updateRouteGeometry);
      if (scrollArea.clientWidth) updateRouteGeometry();
    }

    if (typeof IntersectionObserver === "undefined") {
      startTimelineBuild();
    } else {
      buildObserver = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) {
          startTimelineBuild();
          buildObserver.disconnect();
          buildObserver = null;
        }
      }, { threshold: 0.18 });
      buildObserver.observe(bio);
    }
    window.addEventListener("pagehide", function () {
      if (buildObserver) buildObserver.disconnect();
      if (routeResizeObserver) routeResizeObserver.disconnect();
      stopTimelineBuild(true);
    }, { once: true });
  }

  /* Load the public contribution calendar for the named GitHub profile. */
  function initGithubContributions() {
    var section = document.querySelector(".github-contributions");
    var status = document.getElementById("github-contributions-status");
    var total = document.getElementById("github-contributions-total");
    var chart = document.getElementById("github-contributions-scroll");
    var months = document.getElementById("github-contributions-months");
    var grid = document.getElementById("github-contributions-grid");
    var errorMessage = document.getElementById("github-contributions-error");
    if (!section || !status || !total || !chart || !months || !grid || !errorMessage) return;

    var username = "Zelycx";
    var endpoint = "https://github-contributions-api.jogruber.de/v4/" + encodeURIComponent(username) + "?y=last";
    var dayMilliseconds = 24 * 60 * 60 * 1000;

    function showFailure() {
      status.hidden = true;
      chart.hidden = true;
      total.textContent = "";
      errorMessage.textContent = "Live contribution data is temporarily unavailable. ";
      var profileLink = document.createElement("a");
      profileLink.href = "https://github.com/" + username;
      profileLink.target = "_blank";
      profileLink.rel = "noopener noreferrer";
      profileLink.textContent = "View " + username + " on GitHub.";
      errorMessage.appendChild(profileLink);
      errorMessage.hidden = false;
    }

    function renderCalendar(payload) {
      if (!payload || !Array.isArray(payload.contributions) || !payload.contributions.length) throw new Error("Invalid contribution response");
      var contributions = payload.contributions.filter(function (item) {
        return item && /^\d{4}-\d{2}-\d{2}$/.test(item.date) && Number.isFinite(Number(item.count));
      }).sort(function (a, b) { return a.date.localeCompare(b.date); });
      if (!contributions.length) throw new Error("No contribution days returned");

      var byDate = new Map();
      contributions.forEach(function (item) { byDate.set(item.date, item); });
      var firstDate = new Date(contributions[0].date + "T00:00:00Z");
      var lastDate = new Date(contributions[contributions.length - 1].date + "T00:00:00Z");
      var firstSunday = new Date(firstDate);
      firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());
      var weekCount = Math.ceil((lastDate.getTime() - firstSunday.getTime() + dayMilliseconds) / (7 * dayMilliseconds));
      var formatter = new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" });
      var lastMonth = -1;

      months.replaceChildren();
      grid.replaceChildren();
      grid.style.gridTemplateColumns = "repeat(" + weekCount + ", var(--github-cell-size))";

      for (var week = 0; week < weekCount; week += 1) {
        var weekStart = new Date(firstSunday.getTime() + week * 7 * dayMilliseconds);
        for (var weekday = 0; weekday < 7; weekday += 1) {
          var date = new Date(weekStart.getTime() + weekday * dayMilliseconds);
          var dateKey = date.toISOString().slice(0, 10);
          var contribution = byDate.get(dateKey);

          if (contribution && date.getUTCMonth() !== lastMonth) {
            var monthLabel = document.createElement("span");
            monthLabel.textContent = formatter.format(date);
            monthLabel.style.gridColumn = String(week + 1);
            months.appendChild(monthLabel);
            lastMonth = date.getUTCMonth();
          }

          var cell = document.createElement("span");
          cell.className = "github-contributions__day";
          cell.dataset.level = contribution ? String(Math.max(0, Math.min(4, Number(contribution.level) || 0))) : "empty";
          cell.style.gridColumn = String(week + 1);
          cell.style.gridRow = String(weekday + 1);
          cell.setAttribute("aria-hidden", "true");
          if (contribution) {
            var count = Number(contribution.count);
            cell.title = dateKey + ": " + count + " contribution" + (count === 1 ? "" : "s");
          }
          grid.appendChild(cell);
        }
      }

      var yearlyTotal = payload.total && (payload.total.lastYear !== undefined ? payload.total.lastYear : payload.total["lastYear"]);
      if (!Number.isFinite(Number(yearlyTotal))) yearlyTotal = contributions.reduce(function (sum, item) { return sum + Number(item.count); }, 0);
      total.textContent = Number(yearlyTotal).toLocaleString() + " contributions in the last year";
      status.hidden = true;
      errorMessage.hidden = true;
      chart.hidden = false;
    }

    // The API reads the public profile calendar; it requires no browser token.
    fetch(endpoint, { headers: { Accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error("Contribution service returned " + response.status);
        return response.json();
      })
      .then(renderCalendar)
      .catch(showFailure)
      .finally(function () { section.setAttribute("aria-busy", "false"); });
  }

  /* Shared keyboard model for tab lists. Horizontal orientation is used on
     desktop and mobile; Arrow keys wrap, Home/End jump. Selection activation
     is automatic and focus stays on the selected tab. */
  function handleTabKeydown(event, tabs, activate) {
    var target = event.target && event.target.closest ? event.target.closest('[role="tab"]') : event.target;
    var current = tabs.indexOf(target);
    if (current < 0) return;

    var next = current;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;

    event.preventDefault();
    activate(next, true);
  }

  /* Achievement trophy icons. Actual local `Assets/Icons` artwork; correct
     placement only. `2nd Runner-Up` supported; no `3rd Runner-Up`;
     no placement invented. No emoji/generated substitutes/original edits. */
  function achievementTrophy(card) {
    var placementNode = card.querySelector(".achievement-card__placement");
    var placementText = (text(placementNode) || "").toLowerCase();
    var hasClass = function (className) { return placementNode ? placementNode.classList.contains(className) : false; };

    if (/\bchampion\b/.test(placementText) || hasClass("placement-badge--champion")) return { kind: "Champion", src: "Assets/Icons/violet.ico" }; // violet trophy
    if (/\b1st runner-up\b/.test(placementText) || hasClass("placement-badge--first")) return { kind: "1st Runner-Up", src: "Assets/Icons/gold.ico" }; // gold trophy
    if (/\b2nd runner-up\b/.test(placementText) || hasClass("placement-badge--second")) return { kind: "2nd Runner-Up", src: "Assets/Icons/silver.ico" }; // silver trophy
    return null;
  }

  /* Image-backed game-style selection. Prefer each card's own evidence image;
     otherwise use the documented related project/event asset. No unrelated image. */
  var ACHIEVEMENT_CIEL_LOGO = "Assets/Project%20Images/Project%20Logos/ciel%20logo.png"; // #HACKLaguna selection card (also CIEL project thumbnail)
  var ACHIEVEMENT_PAYPAL_LOGO_REQUESTED = "Assets/Project%20Images/Project%20Logos/paypal%20logo.png"; // PayPal AI Hackathon achievement image

  // Choose the background image shown on an achievement chapter selector.
  function achievementSelectionImage(card, title) {
    var normalizedTitle = String(title || "").toLowerCase();

    // Explicit assignments take priority over the card's own evidence image.
    if (normalizedTitle.indexOf("hacklaguna") !== -1) return ACHIEVEMENT_CIEL_LOGO;
    if (normalizedTitle.indexOf("paypal") !== -1) return ACHIEVEMENT_PAYPAL_LOGO_REQUESTED;

    var ownEvidence = card.querySelector(".achievement-card__media img");
    if (ownEvidence) return ownEvidence.getAttribute("src") || "";

    if (normalizedTitle.indexOf("firebase") !== -1) return "Assets/Project%20Images/Project%20Logos/overseer%20logo.png";
    if (normalizedTitle.indexOf("sikaptala") !== -1) return "Assets/Project%20Images/Project%20Logos/sikaptala%20gamejam%20logo.jpg";
    if (normalizedTitle.indexOf("explicit") !== -1) return "Assets/Project%20Images/Project%20Logos/explicit%20gamejam%20logo.jpg";
    if (normalizedTitle.indexOf("academic") !== -1) return "Assets/Project%20Images/Project%20Logos/academics%20logo.jpg";
    if (normalizedTitle.indexOf("tesda") !== -1 || normalizedTitle.indexOf("nc ii") !== -1) return "Assets/Project%20Images/nc2.png";
    return "Assets/Backgrounds/Background-Hero.jpeg";
  }

  /* --------------------- Achievements chapter selection ---------------------
     The original cards are moved, not cloned. Existing images, evidence links,
     placements, dates, and comments in source HTML are preserved. */
  function initAchievementChapters() {
    var container = document.getElementById("achievements-timeline");
    if (!container) return;

    var cards = Array.from(container.querySelectorAll(".achievement-card"));
    if (!cards.length) return;

    var layout = document.createElement("div");
    layout.className = "chapter-layout";

    var nav = document.createElement("nav");
    nav.className = "chapter-selector";
    nav.setAttribute("aria-label", "Achievement chapters");

    var list = document.createElement("ol");
    list.className = "chapter-selector__list";
    list.setAttribute("role", "tablist");
    list.setAttribute("aria-label", "Available achievements");
    list.setAttribute("aria-orientation", "vertical");

    var panels = document.createElement("div");
    panels.className = "chapter-panels";

    cards.forEach(function (card, index) {
      var chapterNumber = String(index + 1).padStart(2, "0");
      var tabId = "achievement-tab-" + (index + 1);
      var panelId = "achievement-panel-" + (index + 1);
      var titleNode = card.querySelector(".achievement-card__name");
      var title = text(titleNode) || ("Achievement " + (index + 1));
      var placement = text(card.querySelector(".achievement-card__placement")) || text(card.querySelector(".achievement-card__detail"));
      var trophyInfo = achievementTrophy(card);

      // The original <article class="achievement-card"> becomes the selected panel.
      if (titleNode && trophyInfo && !titleNode.querySelector(".achievement-trophy")) {
        var trophy = document.createElement("img");
        trophy.className = "achievement-trophy achievement-trophy--" + (trophyInfo.kind === "Champion" ? "champion" : trophyInfo.kind === "1st Runner-Up" ? "first" : "second");
        trophy.src = trophyInfo.src;
        trophy.alt = trophyInfo.kind + " trophy";
        trophy.width = 28;
        trophy.height = 28;
        trophy.decoding = "async";
        titleNode.insertBefore(trophy, titleNode.firstChild); // rendered JS only; no source HTML addition
      }

      card.id = panelId;
      card.classList.add("achievement-panel");
      card.setAttribute("role", "tabpanel");
      card.setAttribute("aria-labelledby", tabId);
      card.tabIndex = 0;
      card.hidden = index !== 0;
      if (index === 0) card.classList.add("is-active");
      panels.appendChild(card);

      var item = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "chapter-button chapter-button--image";
      button.id = tabId;
      var selectionImage = achievementSelectionImage(card, title);
      button.dataset.achievementImage = selectionImage;
      if (selectionImage) {
        button.style.backgroundImage = 'linear-gradient(180deg, var(--chapter-overlay-top), var(--chapter-overlay-bottom)), url("' + selectionImage.replace(/"/g, "%22") + '")';
        button.style.backgroundSize = "cover";
        button.style.backgroundPosition = "center";
        button.style.backgroundRepeat = "no-repeat";

      }
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", panelId);
      button.setAttribute("aria-selected", index === 0 ? "true" : "false");
      button.tabIndex = index === 0 ? 0 : -1;
      if (index === 0) button.classList.add("is-active");

      var number = document.createElement("span");
      number.className = "chapter-button__number";
      number.setAttribute("aria-hidden", "true");
      number.textContent = chapterNumber;

      var copy = document.createElement("span");
      copy.className = "chapter-button__copy";

      var titleEl = document.createElement("span");
      titleEl.className = "chapter-button__title";
      titleEl.textContent = title;

      copy.appendChild(titleEl);
      if (placement) {
        var placementEl = document.createElement("span");
        placementEl.className = "chapter-button__placement";
        placementEl.textContent = placement;
        copy.appendChild(placementEl);
      }

      button.appendChild(number);
      button.appendChild(copy);
      item.appendChild(button);
      list.appendChild(item);
    });

    nav.appendChild(list);
    layout.appendChild(nav);
    layout.appendChild(panels);
    layout.id = container.id; // preserve existing hook on replacement root
    layout.classList.add("achievements-groups", "achievements-timeline");
    container.replaceWith(layout);

    var tabs = Array.from(list.querySelectorAll('[role="tab"]'));

    // Select one achievement tab and show its matching original achievement card.
    function activateChapter(index, moveFocus) {
      tabs.forEach(function (tab, i) {
        var selected = i === index;
        tab.setAttribute("aria-selected", selected ? "true" : "false");
        tab.tabIndex = selected ? 0 : -1;
        tab.classList.toggle("is-active", selected);
      });

      Array.from(panels.querySelectorAll('[role="tabpanel"]')).forEach(function (panel, i) {
        var selected = i === index;
        panel.hidden = !selected;
        panel.classList.toggle("is-active", selected);
      });

      if (moveFocus) tabs[index].focus();
    }

    list.addEventListener("click", function (event) {
      var tab = event.target.closest ? event.target.closest('[role="tab"]') : null;
      if (!tab || !list.contains(tab)) return;
      activateChapter(tabs.indexOf(tab), false);
    });

    list.addEventListener("keydown", function (event) {
      handleTabKeydown(event, tabs, activateChapter);
    });

    activateChapter(0, false);
  }

  /* Add requested existing technology entries without duplicate rendered skills.
     Source HTML untouched. Insert icon skills first; text-only entries stay last.
     Images are reused from `Assets/Skills Icon`, not copied or generated. */
  function addSkill(card, name, iconFile) {
    if (!card) return;
    var list = card.querySelector(".skills-list");
    if (!list) return;
    var names = Array.from(list.querySelectorAll(".skills-list__name"));
    for (var i = 0; i < names.length; i++) {
      if (names[i].textContent.trim().toLowerCase() === name.toLowerCase()) return; // no duplicates
    }

    var item = document.createElement("li");
    item.className = iconFile ? "skills-list__item skill-card skill-card--icon" : "skills-list__item skill-card skill-card--text";
    if (iconFile) {
      var image = document.createElement("img");
      image.className = "skill-card__icon";
      image.src = "Assets/Skills%20Icon/" + iconFile;
      image.alt = name;
      image.width = 64;
      image.height = 64;
      image.loading = "lazy";
      image.decoding = "async";
      item.appendChild(image);
    }
    var label = document.createElement("span");
    label.className = "skills-list__name";
    label.textContent = name;
    item.appendChild(label);

    if (iconFile) {
      var firstTextOnly = Array.from(list.querySelectorAll(".skill-card--text"))[0];
      list.insertBefore(item, firstTextOnly || null); // icon-based first; text-only last
    } else {
      list.appendChild(item); // append after icons + existing text-only; no reordering existing entries
    }
  }

  // Add a real local icon to a skill already listed in the selected panel.
  function upgradeExistingSkill(name, iconFile, panel) {
    var lists = panel ? [panel.querySelector(".skills-list")] : [];
    lists.forEach(function (list) {
      if (!list) return;
      Array.from(list.querySelectorAll(".skill-card")).forEach(function (item) {
        var label = item.querySelector(".skills-list__name");
        if (!label || label.textContent.trim().toLowerCase() !== name.toLowerCase()) return;
        if (!item.querySelector("img")) {
          var image = document.createElement("img");
          image.className = "skill-card__icon";
          image.src = "Assets/Skills%20Icon/" + iconFile;
          image.alt = name;
          image.width = 64;
          image.height = 64;
          image.loading = "lazy";
          image.decoding = "async";
          item.insertBefore(image, item.firstChild); // no placeholder; replace text-only with real icon
        }
        item.classList.remove("skill-card--text");
        item.classList.add("skill-card--icon");
      });
      // Keep all text-only entries after icon-based entries, preserving relative order.
      Array.from(list.querySelectorAll(".skill-card--text")).forEach(function (item) { list.appendChild(item); });
    });
  }

  /* Technology conveyor: reuse the SAME actual local icon assets used by Skills.
     Source HTML remains progressive fallback; JS renders icons only, never names.
     Two identical groups create seamless looping; second group is aria-hidden.
     Unmatched/no-icon skills stay in Skills as text-only; no placeholders. */
  function initTechnologyConveyor() {
    var track = document.querySelector(".technology-conveyor__track");
    if (!track) return;

    var icons = [];
    var seen = {};
    Array.from(document.querySelectorAll("#skills .skill-card--icon img")).forEach(function (img) {
      var src = img.getAttribute("src");
      if (!src || seen[src]) return; // same image reused by related skills needs no duplicate conveyor logo
      seen[src] = true;
      icons.push({ src: src, alt: img.getAttribute("alt") || "" });
    });
    if (!icons.length) return; // missing icons hidden safely; no invented artwork

    // Build one conveyor row; the second copy is hidden from screen readers.
    function renderGroup(ariaHidden) {
      var group = document.createElement("div");
      group.className = "technology-conveyor__group";
      if (ariaHidden) group.setAttribute("aria-hidden", "true");
      icons.forEach(function (icon) {
        var image = document.createElement("img");
        image.className = "technology-conveyor__icon";
        image.src = icon.src;
        image.alt = icon.alt;
        image.width = 48;
        image.height = 48;
        image.decoding = "async";
        group.appendChild(image);
      });
      return group;
    }

    track.replaceChildren(renderGroup(false), renderGroup(true));
  }

  /* --------------------------- Skills category tabs --------------------------- */
  // Wire the seven skill category tabs and keep their panels in sync.
  function initSkillsTabs() {
    var tablist = document.querySelector(".skills-filters");
    if (!tablist) return;

    var tabs = Array.from(tablist.querySelectorAll('[data-action="filter-skills"]'));
    if (!tabs.length) return;

    tablist.setAttribute("role", "tablist");
    tablist.setAttribute("aria-label", "Skill categories");
    tablist.setAttribute("aria-orientation", "horizontal");

    tabs.forEach(function (tab, index) {
      var panelId = tab.getAttribute("aria-controls") || ("skills-panel-" + (index + 1));
      var panel = document.getElementById(panelId);
      if (!tab.id) tab.id = "skills-tab-" + (index + 1);

      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panelId);
      tab.setAttribute("aria-selected", index === 0 ? "true" : "false");
      tab.setAttribute("aria-pressed", index === 0 ? "true" : "false"); // legacy hook retained
      tab.tabIndex = index === 0 ? 0 : -1;
      tab.classList.toggle("is-active", index === 0);

      if (panel) {
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", tab.id);
        panel.tabIndex = 0;
        panel.hidden = index !== 0;
        panel.classList.toggle("is-active", index === 0);

        // Existing technology names become individual professional cards; no ratings are added.
        var list = panel.querySelector(".skills-list");
        if (list) list.classList.add("skill-cards");
        Array.from(panel.querySelectorAll(".skills-list__item")).forEach(function (item) {
          item.classList.add("skill-card");
        });
      }
    });

    // Show the chosen skill panel and update tab state and keyboard focus.
    function activateSkill(index, moveFocus) {
      tabs.forEach(function (tab, i) {
        var selected = i === index;
        tab.setAttribute("aria-selected", selected ? "true" : "false");
        tab.setAttribute("aria-pressed", selected ? "true" : "false");
        tab.tabIndex = selected ? 0 : -1;
        tab.classList.toggle("is-active", selected);

        var panel = document.getElementById(tab.getAttribute("aria-controls"));
        if (panel) {
          panel.hidden = !selected;
          panel.classList.toggle("is-active", selected);
        }
      });
      if (moveFocus) tabs[index].focus();
    }

    tablist.addEventListener("click", function (event) {
      var tab = event.target.closest ? event.target.closest('[role="tab"]') : null;
      if (!tab || !tablist.contains(tab)) return;
      activateSkill(tabs.indexOf(tab), false);
    });

    tablist.addEventListener("keydown", function (event) {
      handleTabKeydown(event, tabs, activateSkill);
    });

    activateSkill(0, false);
  }

  /* ----------------- Featured selection + Other Projects filters -----------------
     Feature three existing achievement-backed projects. Relocate original DOM
     nodes only; no project markup/data duplication. Remaining cards stay in
     Other Projects. Category assignment uses documented project type/content.
     Original filter buttons are reused; no new HTML. */
  var PROJECT_LOGO_SOURCES = {
    "project-ciel-your-safe-space": "Assets/Project%20Images/Project%20Logos/ciel%20logo.png",
    "project-overseer": "Assets/Project%20Images/Project%20Logos/overseer%20logo.png",
    "project-paypal-finance-assistant": "Assets/Project%20Images/Project%20Logos/paypal%20logo.png",
    "project-queenbee": "Assets/Project%20Images/Project%20Logos/queenbee%20logo.gif",
    "project-aninotsalin": "Assets/Project%20Images/Project%20Logos/aninotsalin%20logo.png",
    "project-popcorn-chill": "Assets/Project%20Images/Project%20Logos/popcorn%20n%20chill%20logo.png",
    "project-hollowheart": "Assets/Project%20Images/Project%20Logos/hollowheart%20logo.png",
    "project-flashdark": "Assets/Project%20Images/Project%20Logos/flashdark.jpg",
    "project-stay": "Assets/Project%20Images/Project%20Logos/stay%20logo.png",
    "project-retail-shop-pos": "Assets/Project%20Images/Project%20Logos/retail%20shop%20pos%20logo.png",
    "project-shopping-cart-system": "Assets/Project%20Images/Project%20Logos/terminal%20codes%20logo.jpg",
    "project-esc-route": "Assets/Project%20Images/Project%20Logos/escroute%20logo.png",
    "project-coffee-shop-ordering-system": "Assets/Project%20Images/Project%20Logos/terminal%20codes%20logo.jpg",
    "project-library-management-system": "Assets/Project%20Images/Project%20Logos/terminal%20codes%20logo.jpg",
    "project-laboratory-software-projects": "Assets/Project%20Images/Project%20Logos/terminal%20codes%20logo.jpg",
    "project-moneymemoryai": "Assets/Project%20Images/Project%20Logos/moneymemoryai%20logo.png"
  };

  // Use the logo mapped to this project while saving any original preview images.
  function applyProjectLogoThumbnail(card) {
    var preview = card.querySelector(".project-card__preview");
    if (!preview) return;

    var originalImages = Array.from(preview.querySelectorAll("img"));
    if (originalImages.length && !card.dataset.detailImageSources) {
      card.dataset.detailImageSources = JSON.stringify(originalImages.map(function (image) {
        return { src: image.getAttribute("src") || "", alt: image.getAttribute("alt") || "" };
      }));
    }

    var previewImage = card.querySelector(".project-card__preview .project-card__image");
    if (!previewImage) {
      previewImage = document.createElement("div");
      previewImage.className = "project-card__image";
      preview.insertBefore(previewImage, preview.firstChild);
    }

    var image = previewImage.querySelector("img");
    if (!image) {
      image = document.createElement("img");
      image.className = "project-card__img project-card__logo";
      previewImage.appendChild(image);
    }
    image.classList.add("project-card__logo");
    image.src = PROJECT_LOGO_SOURCES[card.id] || "Assets/Project%20Images/Project%20Logos/terminal%20codes%20logo.jpg"; // generic fallback only for projects with no dedicated logo file
    image.alt = (text(card.querySelector(".project-card__title")) || "Project") + " logo";
    image.loading = "lazy";
    image.decoding = "async";
  }

  // Place the featured cards, assign project categories, and wire category filters.
  function initProjectsRedesign() {
    // Keep project cards to one thumbnail while their detail view retains images.
    var pruneProjectCardImages = function (card) {
      var previewImage = card.querySelector(".project-card__preview .project-card__image");
      if (!previewImage) return;
      var cardImages = Array.from(previewImage.querySelectorAll("img"));
      // Gallery cards show zero or one image. Detail dialog image is outside
      // `.project-card__preview`, so original project detail content remains intact.
      cardImages.slice(1).forEach(function (extraImage) { extraImage.remove(); });
      if (!previewImage.querySelector("img")) previewImage.remove(); // never leave empty image box
    };
    var projectsGrid = document.getElementById("projects-grid");
    var otherProjects = document.getElementById("other-projects");
    if (!projectsGrid || !otherProjects) return;

    // Corrected Featured heading + accurate subtitle; no content redesign.
    var projectsHeader = document.querySelector("#projects > header");
    var projectsHeading = projectsHeader ? projectsHeader.querySelector("h2") : null;
    var projectsIntro = projectsHeader ? projectsHeader.querySelector(".section__intro") : null;
    if (projectsHeading) projectsHeading.textContent = "Featured Projects";
    if (projectsIntro) projectsIntro.textContent = "A selection of my strongest projects, highlighting my work, skills, and achievements.";

    Array.from(document.querySelectorAll("#projects .project-card")).forEach(function (card) {
      applyProjectLogoThumbnail(card);
      pruneProjectCardImages(card);
    });

    // Achievement-backed: CIEL 1st Runner-Up; QueenBee 1st Runner-Up;
    // ESC Route 2nd Runner-Up. No unsupported awards are inferred for others.
    var FEATURED_PROJECT_IDS = [
      "project-ciel-your-safe-space",
      "project-queenbee",
      "project-esc-route"
    ];

    var PROJECT_CATEGORIES = {
      "project-overseer": ["agentic-ai", "ai-applications", "web-development", "mobile-development"],
      "project-paypal-finance-assistant": ["ai-applications", "mobile-development"],
      "project-queenbee": ["web-development"],
      "project-aninotsalin": ["web-development"],
      "project-popcorn-chill": ["web-development"],
      "project-hollowheart": [],
      "project-flashdark": [],
      "project-stay": [],
      "project-retail-shop-pos": [],
      "project-shopping-cart-system": [],
      "project-coffee-shop-ordering-system": [],
      "project-library-management-system": [],
      "project-laboratory-software-projects": [],
      "project-moneymemoryai": ["ai-applications", "mobile-development"]
    };

    // Save original Other Projects locations for non-featured currently featured cards.
    // Return the original Other Projects grid for cards moved out of Featured.
    function originalOtherGrid(cardId) {
      if (cardId === "project-overseer" || cardId === "project-paypal-finance-assistant") {
        var mobile = document.getElementById("subsection-mobile");
        return mobile ? mobile.querySelector(".other-projects__grid") : null;
      }
      return null;
    }

    var currentlyFeatured = Array.from(projectsGrid.querySelectorAll(".project-card"));
    var selectedCards = [];

    FEATURED_PROJECT_IDS.forEach(function (id) {
      var card = document.getElementById(id);
      if (card) selectedCards.push(card);
    });

    // Remove non-featured cards currently in Featured, returning to Other Projects.
    currentlyFeatured.forEach(function (card) {
      if (FEATURED_PROJECT_IDS.indexOf(card.id) !== -1) return;
      var destination = originalOtherGrid(card.id) || otherProjects.querySelector(".other-projects__grid") || projectsGrid;
      if (destination === projectsGrid) return;
      destination.appendChild(card);
      card.classList.remove("project-card--featured");
      card.classList.add("project-card--compact");
    });

    // Preserve requested order; exactly the three existing projects occupy Featured.
    selectedCards.forEach(function (card) {
      projectsGrid.appendChild(card);
      card.classList.remove("project-card--compact");
      card.classList.add("project-card--featured"); // retain existing accent class but CSS equalizes dimensions
      card.classList.remove("project-card--featured-solo");
    });

    var filters = document.querySelector("#projects .project-filters");
    if (!filters) return;

    // Category navigation stays inside Other Projects and filters that collection only.
    var filterStatus = document.getElementById("projects-filter-status");
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", "Filter other projects by category");

    var filterButtons = Array.from(filters.querySelectorAll('[data-action="filter-projects"], .filter-button'));
    var otherCards = Array.from(otherProjects.querySelectorAll(".project-card"));
    var activeFilter = "all";

    otherCards.forEach(function (card) {
      card.dataset.categories = (PROJECT_CATEGORIES[card.id] || []).join(" ");
    });

    // Filter only Other Projects and hide its empty original subsections.
    function applyProjectFilter(filter) {
      activeFilter = filter || "all";
      var visibleOther = 0;
      otherCards.forEach(function (card) {
        var categories = (card.dataset.categories || "").split(/\s+/).filter(Boolean);
        var show = activeFilter === "all" || categories.indexOf(activeFilter) !== -1;
        card.hidden = !show;
        if (show) card.classList.add("is-category-visible"); else card.classList.remove("is-category-visible");
        if (show) visibleOther += 1;
      });

      // Hide empty original subsections while preserving their contents/state.
      Array.from(otherProjects.querySelectorAll(".project-subsection")).forEach(function (group) {
        var visible = Array.from(group.querySelectorAll(".project-card")).some(function (card) { return !card.hidden; });
        group.hidden = !visible;
      });

      filterButtons.forEach(function (button) {
        var active = (button.getAttribute("data-filter") || "all") === activeFilter;
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.tabIndex = 0;
        button.classList.toggle("is-active", active);
      });

      if (filterStatus) {
        if (visibleOther === 0 && activeFilter !== "all") {
          filterStatus.textContent = "No other projects match this category yet.";
          filterStatus.hidden = false;
        } else {
          filterStatus.hidden = true;
        }
      }
    }

    filterButtons.forEach(function (button) {
      button.addEventListener("click", function (event) {
        event.preventDefault(); // no URL hash or section change
        applyProjectFilter(button.getAttribute("data-filter") || "all");
      });
    });

    applyProjectFilter("all");
  }

  /* ---------------- Dedicated project views (reuses existing markup) ----------------
     Featured + Other Projects share ONE existing project-overlay element, converted
     from modal/dialog to a normal dedicated view; original card bodies stay intact
     in hidden Other Projects/Featured DOM. No dropdown. No new HTML in source.
     One click + keyboard handler per card; no duplicate detail rendering. */
  function initProjectDetailViews() {
    var view = document.getElementById("project-overlay");
    var projectsGrid = document.getElementById("projects-grid");
    var otherProjects = document.getElementById("other-projects");
    var projectsSection = document.getElementById("projects");
    if (!view || !projectsGrid || !otherProjects || !projectsSection || !document.querySelector(".project-card")) return;

    // Convert existing native `<dialog>` to a normal dedicated `<div>`; no markup added.
    if (view.tagName === "DIALOG") {
      var replacement = document.createElement("div");
      replacement.id = view.id;
      replacement.className = view.className;
      replacement.setAttribute("aria-labelledby", view.getAttribute("aria-labelledby") || "project-overlay-title");
      replacement.hidden = true;
      var originalChildren = Array.from(view.childNodes);
      view.replaceWith(replacement); // keep original shared detail structure, not cloned project data
      originalChildren.forEach(function (child) { replacement.appendChild(child); }); // `<dialog>` -> `<div>` keeps existing children
      view = replacement;
    }
    view.hidden = true;
    view.removeAttribute("open");
    view.setAttribute("role", "region");
    // Details live INSIDE the existing #projects section (not a global view):
    // the converted element is moved into the section once, so it inherits
    // the Projects background and is hidden whenever another section shows.
    if (view.parentElement !== projectsSection) projectsSection.appendChild(view);

    var closeButton = document.getElementById("project-overlay-close");
    var titleEl = document.getElementById("project-overlay-title");
    var descriptionEl = document.getElementById("project-overlay-description");
    var categoryEl = document.getElementById("project-overlay-category");
    var bodyEl = document.getElementById("project-overlay-body");
    var mediaEl = document.getElementById("project-overlay-media");
    var imageEl = document.getElementById("project-overlay-image");
    if (!closeButton || !titleEl || !descriptionEl || !categoryEl || !bodyEl || !mediaEl || !imageEl) return;

    closeButton.textContent = "← Back to Projects";
    closeButton.setAttribute("aria-label", "Back to Projects");
    var overlayContent = view.querySelector(".project-overlay__content");
    if (overlayContent) overlayContent.insertBefore(closeButton, categoryEl); // above kicker + project title; no project Details event on Back
    // Full-screen showcase flow: Back -> kicker -> title -> summary -> body
    // sections; evidence images remain in their gallery without a repeated logo.
    if (overlayContent && mediaEl.parentElement !== overlayContent) overlayContent.insertBefore(mediaEl, bodyEl);

    var projects = Array.from(document.querySelectorAll("#projects-grid .project-card, #other-projects .project-card"));
    var originalOrigin = null;
    var originalCollection = "featured";
    var originalProjectsGridHidden = false;
    var originalOtherProjectsHidden = false;
    var originalHeaderHidden = false;
    var originalScrollX = 0;
    var originalScrollY = 0;
    var previouslyFocused = null;
    // Read a project's title for its dedicated detail view.
    function titleOf(card) {
      var title = card.querySelector(".project-card__title");
      return title ? title.textContent.trim() : "Project";
    }

    /* Convert existing per-card dropdown toggles into clearly visible Details
       buttons. The original body stays preserved; nothing is cloned in source. */
    projects.forEach(function (card) {
      var originalDetails = card.querySelector(".project-card__details");
      var trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "project-card__toggle project-details-button";
      trigger.textContent = "Details";
      trigger.setAttribute("aria-controls", view.id);
      trigger.setAttribute("aria-label", "Details for " + titleOf(card));

      if (originalDetails) {
        originalDetails.hidden = true; // never render per-card dropdown
        originalDetails.removeAttribute("open");
        var originalSummary = originalDetails.querySelector(".project-card__toggle");
        if (originalSummary) originalSummary.remove(); // replace existing summary with real button
        card.insertBefore(trigger, originalDetails); // Details lives inside card, not hidden `<details>`
      } else {
        card.appendChild(trigger); // JS-only conversion; no source HTML change
      }

      // Keep card body source available for render; hide original summary/dropdown.
      var originalBody = originalDetails ? originalDetails.querySelector(".project-card__body") : card.querySelector(".project-card__body");
      if (originalBody) originalBody.hidden = true;

      trigger.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        showProject(card);
      });
    });

    // Fill the shared project view by copying content from the selected card.
    function renderProject(card) {
      titleEl.textContent = titleOf(card);
      var description = card.querySelector(".project-card__description");
      descriptionEl.textContent = description ? description.textContent.trim() : "";
      var sourceCategory = card.querySelector(".project-card__category");
      categoryEl.textContent = sourceCategory ? sourceCategory.textContent.trim() : "Project details";
      var originalBody = card.querySelector(".project-card__body");
      var clonedBody = originalBody ? originalBody.cloneNode(true) : document.createElement("div");

      var detailSources = [];
      try { detailSources = JSON.parse(card.dataset.detailImageSources || "[]"); } catch (e) { detailSources = []; }
      // Keep the card logo in the listing only; useful source screenshots stay in the gallery below.
      imageEl.removeAttribute("src");
      imageEl.setAttribute("alt", "");
      mediaEl.hidden = true;

      bodyEl.replaceChildren();

    // Add a titled detail group only when the source card has content for it.
    function appendSection(title, nodes) {
        nodes = nodes.filter(function (node) { return node; });
        if (!nodes.length) return; // optional section omitted; no empty placeholders
        var section = document.createElement("section");
        section.className = "project-detail-section";
        var sectionLayouts = {
          "Overview": "overview",
          "Technologies Used": "technologies",
          "Features and Functionality": "features",
          "My Contribution": "contribution",
          "Achievements and Recognition": "achievements",
          "Project Images and Evidence": "gallery",
          "Project Links": "links"
        };
        if (sectionLayouts[title]) section.classList.add("project-detail-section--" + sectionLayouts[title]);
        var heading = document.createElement("h3");
        heading.className = "project-detail-section__title";
        heading.textContent = title;
        section.appendChild(heading);
        nodes.forEach(function (node) { section.appendChild(node); });
        bodyEl.appendChild(section);
      }

    // Copy a source element so the original project card remains unchanged.
    function cloneNode(source, className) {
        var copy = source.cloneNode(true);
        if (className) copy.className = className;
        return copy;
      }

    // Copy a paragraph and give it the class used by the project detail view.
    function clonedParagraph(source, className) {
        var p = document.createElement("p");
        p.className = className || "project-detail-copy";
        while (source.firstChild) p.appendChild(source.firstChild); // move original inline content, no invented content
        return p;
      }

      // OVERVIEW: full original description and status; category stays in the header.
      var overview = [];
      var clonedCategory = clonedBody.querySelector(".project-card__category");
      if (clonedCategory) clonedCategory.remove();
      if (description) {
        var fullDescription = document.createElement("p");
        fullDescription.className = "project-detail-copy project-detail-copy--full";
        fullDescription.innerHTML = description.innerHTML; // original full description, not truncated
        overview.push(fullDescription);
      }
      var statusNodes = Array.from(clonedBody.querySelectorAll(".project-card__status")).map(function (source) {
        return clonedParagraph(source, "project-detail-copy"); // cloned original status; `.project-card__label` inside remains
      });
      // `clonedParagraph` moves children; cloned source is disposable. Original card untouched.
      overview = overview.concat(statusNodes);
      appendSection("Overview", overview);

      // TECHNOLOGIES: actual `.project-card__tags`, compact chips, no invented skills.
      var tags = clonedBody.querySelector(".project-card__tags");
      if (tags && tags.children.length) {
        var chips = document.createElement("div");
        chips.className = "project-detail-chips";
        Array.from(tags.children).forEach(function (source) {
          var chip = document.createElement("span");
          chip.className = "project-detail-chip";
          chip.innerHTML = source.innerHTML; // existing tag content only
          chips.appendChild(chip);
        });
        appendSection("Technologies Used", [chips]);
      }

      // FEATURES + FUNCTIONALITY: all existing `.project-card__features` lists.
      var featureSources = Array.from(clonedBody.querySelectorAll(".project-card__features"));
      var featureNodes = featureSources.map(function (source) {
        var out = source.cloneNode(true);
        out.className = "project-detail-list project-detail-list--features";
        Array.from(out.children).forEach(function (item) { item.className = "project-detail-list__item"; });
        return out;
      });
      appendSection("Features and Functionality", featureNodes);

      // CONTRIBUTION + ACHIEVEMENTS + OTHER CONTEXT + LINKS. Only render source content.
      var contextSources = Array.from(clonedBody.querySelectorAll(".project-card__context"));
      var contextNodes = contextSources.map(function (source) { return clonedParagraph(source, "project-detail-copy"); });
      // Can't reliably split verbatim mixed context into invented subtypes. Keep it complete
      // under Achievements and Recognition; documented contribution remains verbatim too.
      var contributionNodes = contextNodes.filter(function (node) { return /\bRole:|\bContribution:|\bResponsibilities:|\bTeam Lead\b|\bSolo development\b/i.test(node.textContent); });
      var achievementNodes = contextNodes.filter(function (node) { return contributionNodes.indexOf(node) === -1; });
      // Some context contains both; don't hide anything: include shared mixed nodes in Achievements.
      appendSection("My Contribution", contributionNodes);
      appendSection("Achievements and Recognition", achievementNodes);

      var evidenceSources = Array.from(clonedBody.querySelectorAll(".project-card__evidence"));
      var actionSources = Array.from(clonedBody.querySelectorAll(".project-card__actions a, a.project-card__link"));
      var linkSources = [];
      evidenceSources.concat(actionSources).forEach(function (source) { linkSources.push(source); });
      // `.project-card__evidence` is often `<p>` wrapping `<a>`, not `<a>`.
      evidenceSources.forEach(function (source) {
        if (source.tagName === "A") return;
        Array.from(source.querySelectorAll("a")).forEach(function (link) { linkSources.push(link); });
      });
      var actionAnchors = Array.from(clonedBody.querySelectorAll(".project-card__actions a"));
      linkSources = linkSources.concat(actionAnchors);

      var seenLinks = {};
      var linkNodes = [];
      linkSources.forEach(function (source) {
        var key = (source.getAttribute("href") || "") + "|" + source.textContent.trim();
        if (key === "|" || seenLinks[key]) return; // existing links only; no invented links
        seenLinks[key] = true;
        var row = document.createElement("p");
        row.className = "project-detail-link-row";
        row.appendChild(source.cloneNode(true)); // preserve actual cloned anchor + label + href + target/rel
        linkNodes.push(row);
      });
      // Project Images + Evidence. Preserve only original screenshots and evidence;
      // the listing logo is not repeated as a detail intro image or gallery item.
      var bodyImageSources = originalBody ? Array.from(originalBody.querySelectorAll("img")) : [];
      var gallerySources = [];
      detailSources.forEach(function (source) { gallerySources.push(source); });
      bodyImageSources.forEach(function (source) { gallerySources.push({ src: source.getAttribute("src") || "", alt: source.getAttribute("alt") || "" }); });
      if (card.id === "project-ciel-your-safe-space") {
        CIEL_HACKLAGUNA_EVIDENCE.forEach(function (source) { gallerySources.push(source); });
      }
      var uniqueGallerySources = [];
      var seenGallerySources = {};
      gallerySources.forEach(function (source) {
        var key = source.src || "";
        if (!key || seenGallerySources[key]) return;
        seenGallerySources[key] = true;
        uniqueGallerySources.push(source);
      });
      if (uniqueGallerySources.length) {
        var gallery = document.createElement("div");
        gallery.className = "project-detail-gallery";
        gallery.setAttribute("data-lightbox-gallery", "");
        uniqueGallerySources.forEach(function (source) {
          gallery.appendChild(makeEvidenceButton(source, "project-detail-gallery__item", titleOf(card) + " · project image"));
        });
        appendSection("Project Images and Evidence", [gallery]);
      }
      // Keep external destinations at the end, after the evidence gallery.
      appendSection("Project Links", linkNodes);
    }

    // Save the listing state, then display the selected project details.
    function showProject(card) {
      previouslyFocused = document.activeElement;
      originalOrigin = card;
      originalCollection = projectsGrid.contains(card) ? "featured" : "other";
      originalScrollX = window.scrollX || window.pageXOffset || 0;
      originalScrollY = window.scrollY || window.pageYOffset || 0;
      renderProject(card);

      // Save current listing state; restore it exactly on Back to Projects.
      originalProjectsGridHidden = projectsGrid.hidden;
      originalOtherProjectsHidden = otherProjects.hidden;
      var projectsHeader = projectsSection.querySelector("header");
      originalHeaderHidden = projectsHeader ? projectsHeader.hidden : false;

      // Replace listing with ONLY this project's dedicated view; no dropdown.
      projectsGrid.hidden = true;
      otherProjects.hidden = true;
      if (projectsHeader) projectsHeader.hidden = true;
      view.hidden = false;
      view.classList.remove("is-view-active");
      void view.offsetWidth;
      view.classList.add("is-view-active");
      window.scrollTo(0, 0); // dedicated view starts at top; URL hash unchanged
      closeButton.focus();
    }

    // Restore the project listing and return focus to the selected card button.
    function closeProject() {
      view.hidden = true;
      view.classList.remove("is-view-active");
      projectsGrid.hidden = originalProjectsGridHidden;
      otherProjects.hidden = originalOtherProjectsHidden;
      var projectsHeader = projectsSection.querySelector("header");
      if (projectsHeader) projectsHeader.hidden = originalHeaderHidden;
      var returnTrigger = originalOrigin ? originalOrigin.querySelector(".project-card__toggle.project-details-button") : null;
      var scrollRestore = { left: originalScrollX, top: originalScrollY, behavior: "auto" };
      if (typeof window.scrollTo === "function") window.scrollTo(scrollRestore); // restore previous listing position
      if (returnTrigger) returnTrigger.focus({ preventScroll: true }); else if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
      originalOrigin = null;
    }

    closeButton.addEventListener("click", closeProject);
    view.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" && event.key !== "Esc") return;
      event.preventDefault();
      closeProject();
    });

    // Navigating to another portfolio section while details are open closes
    // the showcase silently (listing state restored, no scroll/focus fight);
    // returning to Projects shows the listing, never stale details. The view
    // already cannot paint over other sections because it lives inside the
    // hidden #projects section.
    // Close project details before another main section becomes active.
    function suspendProjectForNavigation() {
      if (view.hidden) return;
      view.hidden = true;
      view.classList.remove("is-view-active");
      projectsGrid.hidden = originalProjectsGridHidden;
      otherProjects.hidden = originalOtherProjectsHidden;
      var projectsHeader = projectsSection.querySelector("header");
      if (projectsHeader) projectsHeader.hidden = originalHeaderHidden;
      originalOrigin = null;
    }
    if (typeof MutationObserver === "function") {
      new MutationObserver(function () {
        if (projectsSection.hidden) suspendProjectForNavigation();
      }).observe(projectsSection, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  /* ---------------------- Legacy project dialog ----------------------
     This older dialog implementation is kept in the file but is not initialized.
     The active project detail feature is `initProjectDetailViews()` above. */
  function initProjectsOverlay() {
    var dialog = document.getElementById("project-overlay");
    var closeButton = document.getElementById("project-overlay-close");
    var titleEl = document.getElementById("project-overlay-title");
    var descriptionEl = document.getElementById("project-overlay-description");
    var categoryEl = document.getElementById("project-overlay-category");
    var bodyEl = document.getElementById("project-overlay-body");
    var mediaEl = document.getElementById("project-overlay-media");
    var imageEl = document.getElementById("project-overlay-image");
    var projects = Array.from(document.querySelectorAll("#projects-grid .project-card, #other-projects .project-card"));
    if (!dialog || !closeButton || !titleEl || !descriptionEl || !categoryEl || !bodyEl || !mediaEl || !imageEl || !projects.length) return;

    var previouslyFocused = null;
    var savedRootOverflow = "";
    var savedBodyOverflow = "";

    // Read the card title for the older dialog view.
    function titleOf(card) {
      var title = card.querySelector(".project-card__title");
      return title ? title.textContent.trim() : "Project";
    }

    // Populate and open the older dialog from the selected project card.
    function showProject(card) {
      previouslyFocused = document.activeElement;
      titleEl.textContent = titleOf(card);
      descriptionEl.textContent = (card.querySelector(".project-card__description") || {}).textContent ? card.querySelector(".project-card__description").textContent.trim() : "";
      categoryEl.textContent = (card.querySelector(".project-card__category") || {}).textContent ? card.querySelector(".project-card__category").textContent.trim() : "";

      var sourceImage = card.querySelector(".project-card__preview img");
      var src = sourceImage ? sourceImage.getAttribute("src") : "";
      if (src) {
        imageEl.setAttribute("src", src);
        imageEl.setAttribute("alt", sourceImage.getAttribute("alt") || titleOf(card));
        mediaEl.hidden = false;
      } else {
        imageEl.removeAttribute("src");
        imageEl.setAttribute("alt", "");
        mediaEl.hidden = true; // restrained text-first; no placeholder
      }

      bodyEl.replaceChildren();
      var originalBody = card.querySelector(".project-card__body");
      if (originalBody) {
        var clonedBody = originalBody.cloneNode(true);
        var clonedCategory = clonedBody.querySelector(".project-card__category");
        var clonedDescription = clonedBody.querySelector(".project-card__description");
        if (clonedCategory) clonedCategory.remove();
        if (clonedDescription) clonedDescription.remove(); // already shown in overview
        while (clonedBody.firstChild) bodyEl.appendChild(clonedBody.firstChild);
      }

      savedRootOverflow = document.documentElement.style.overflow;
      savedBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      closeButton.focus();
    }

    // Close the older dialog when its close control is used.
    function closeProject() { if (dialog.open) dialog.close(); }

    projects.forEach(function (card) {
      var preview = card.querySelector(".project-card__preview");
      if (!preview || preview.getAttribute("data-project-overlay-trigger") === "true") return;
      preview.setAttribute("data-project-overlay-trigger", "true");
      preview.setAttribute("role", "button");
      preview.tabIndex = 0;
      preview.setAttribute("aria-haspopup", "dialog");
      preview.setAttribute("aria-controls", dialog.id);
      preview.setAttribute("aria-label", "View details for " + titleOf(card));

      preview.addEventListener("click", function (event) {
        if (event.target.closest("a, button")) return;
        showProject(card);
      });
      preview.addEventListener("keydown", function (event) {
        if (event.target !== preview) return;
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        showProject(card);
      });
    });

    closeButton.addEventListener("click", closeProject);
    dialog.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" && event.key !== "Esc") return;
      event.preventDefault();
      closeProject();
    });
    dialog.addEventListener("click", function (event) { if (event.target === dialog) closeProject(); });
    dialog.addEventListener("close", function () {
      document.documentElement.style.overflow = savedRootOverflow;
      document.body.style.overflow = savedBodyOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
    });
  }

  /* Horizontal achievement galleries: wheel converts to horizontal scroll and
     pointer drag works when practical. Keyboard remains native via focusable
     gallery items; an actual img drag threshold suppresses lightbox click. */
  function initAchievementGalleryScroll() {
    Array.from(document.querySelectorAll("#achievements .achievement-card__media")).forEach(function (gallery) {
      if (gallery.dataset.galleryDragInit === "true") return;
      gallery.dataset.galleryDragInit = "true";
      gallery.tabIndex = 0;
      gallery.setAttribute("aria-label", "Achievement evidence image gallery");

      gallery.addEventListener("wheel", function (event) {
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        var maxScroll = gallery.scrollWidth - gallery.clientWidth;
        if (maxScroll <= 0) return;
        var nextScroll = gallery.scrollLeft + event.deltaY;
        if (nextScroll < 0 || nextScroll > maxScroll) return;
        event.preventDefault();
        gallery.scrollLeft = nextScroll;
      }, { passive: false });

      var startX = 0;
      var startScrollLeft = 0;
      var dragging = false;
      var moved = false;

      gallery.addEventListener("pointerdown", function (event) {
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        dragging = true;
        moved = false;
        startX = event.clientX;
        startScrollLeft = gallery.scrollLeft;
      });
      gallery.addEventListener("pointermove", function (event) {
        if (!dragging) return;
        var delta = event.clientX - startX;
        if (Math.abs(delta) > 4) {
          moved = true;
          gallery.classList.add("is-dragging");
          gallery.scrollLeft = startScrollLeft - delta;
        }
      });
      gallery.addEventListener("pointerup", function () {
        dragging = false;
        gallery.classList.remove("is-dragging");
      });
      gallery.addEventListener("pointercancel", function () {
        dragging = false;
        gallery.classList.remove("is-dragging");
      });
      gallery.addEventListener("click", function (event) {
        if (!moved) return;
        event.preventDefault();
        event.stopPropagation();
        moved = false;
      }, true);
    });
  }

  /* ---------------------- Contact rotating backgrounds ----------------------
     Existing ContactBacgrounds images only, in exact order:
     GitHub -> Google -> LinkedIn -> repeat. Two JS-created decorative layers
     crossfade (1.2s) every 7s; layers never intercept input (CSS
     pointer-events:none, aria-hidden). Ticks are skipped while the Contact
     section is hidden by single-section navigation or the tab is hidden, so
     rotation effectively pauses off-view. With prefers-reduced-motion or no
     JS, the CSS fallback (GitHub) stays as one stable readable background.
     Preloaded once via Image(); no repeated downloads. */
  function initContactBackgrounds() {
    var contact = document.getElementById("contact");
    if (!contact) return;

    // Per-theme scrim strength: GitHub art is near-black (light scrim),
    // Google art is white (strong scrim), LinkedIn art is mid-blue.
    var themes = [
      { name: "github", src: "Assets/Backgrounds/ContactBacgrounds/Github.jpg", overlay: "linear-gradient(180deg, rgba(4,11,22,.42), rgba(4,11,22,.58))" },
      { name: "google", src: "Assets/Backgrounds/ContactBacgrounds/Google.png", overlay: "linear-gradient(180deg, rgba(4,11,22,.80), rgba(4,11,22,.88))" },
      { name: "linkedin", src: "Assets/Backgrounds/ContactBacgrounds/LinkedIn.png", overlay: "linear-gradient(180deg, rgba(4,11,22,.62), rgba(4,11,22,.74))" }
    ];

    // Return the contrast overlay paired with a Contact background image.
    function overlayFor(theme) {
      return theme.overlay;
    }

    themes.forEach(function (theme) {
      var preload = new Image();
      preload.src = theme.src; // preload all three once
    });

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      contact.dataset.contactBackground = themes[0].name; // stable GitHub fallback; no rotation
      return;
    }

    // Create one decorative Contact background layer for a theme.
    function layerFor(theme) {
      var layer = document.createElement("div");
      layer.className = "contact-bg-layer";
      layer.setAttribute("aria-hidden", "true");
      layer.style.backgroundImage = overlayFor(theme) + ', url("' + theme.src + '")';
      // Each rotating image keeps its own fixed viewport background box.
      layer.style.backgroundSize = "100vw 100vh, cover";
      layer.style.backgroundPosition = "center";
      layer.style.backgroundRepeat = "no-repeat";
      return layer;
    }

    var layers = [layerFor(themes[0]), layerFor(themes[1])];
    layers[0].classList.add("is-active");
    // Keep the fixed layers outside the animated section so transforms on
    // Contact cannot turn its content box into the layers' positioning area.
    document.body.insertBefore(layers[1], document.body.firstChild);
    document.body.insertBefore(layers[0], document.body.firstChild);

    var currentIndex = 0;
    var activeLayer = layers[0];
    var standbyLayer = layers[1];
    contact.dataset.contactBackground = themes[currentIndex].name;

    // Keep the shared body continuation layer (behind the footer) in sync
    // with the rotating Contact theme so the footer glass frosts the same
    // image that is visible in the Contact section above it.
    function syncFooterBackground(theme) {
      document.body.style.setProperty("--footer-contact-bg", overlayFor(theme) + ', url("' + theme.src + '")');
    }
    syncFooterBackground(themes[currentIndex]);

    window.setInterval(function () {
      if (contact.hidden || document.hidden) return; // paused while Contact is not active
      currentIndex = (currentIndex + 1) % themes.length;
      var theme = themes[currentIndex];
      standbyLayer.style.backgroundImage = overlayFor(theme) + ', url("' + theme.src + '")';
      standbyLayer.classList.add("is-active");
      activeLayer.classList.remove("is-active");
      var swap = activeLayer;
      activeLayer = standbyLayer;
      standbyLayer = swap;
      contact.dataset.contactBackground = theme.name;
      syncFooterBackground(theme);
    }, 7000);
  }

  /* ---------------------------- Shared lightbox ----------------------------
     One native modal for TESDA + achievement evidence. Supports Escape, close,
     keyboard focus restoration, and previous/next across a gallery. */
  function initLightbox() {
    var dialog = document.getElementById("lightbox");
    var image = document.getElementById("lightbox-image");
    var caption = document.getElementById("lightbox-caption");
    var position = document.getElementById("lightbox-position");
    var prevButton = document.getElementById("lightbox-prev");
    var nextButton = document.getElementById("lightbox-next");
    var closeButton = document.getElementById("lightbox-close");
    if (!dialog || !image || !caption || !position || !prevButton || !nextButton || !closeButton) return;

    var activeTrigger = null;
    var activeGallery = [];
    var activeIndex = 0;

    // Show one image in the lightbox and update its caption and position.
    function showImage(index) {
      activeIndex = (index + activeGallery.length) % activeGallery.length;
      var trigger = activeGallery[activeIndex];
      var src = trigger.getAttribute("data-lightbox-src");
      var alt = trigger.getAttribute("data-lightbox-alt") || "";
      var textCaption = trigger.getAttribute("data-lightbox-caption") || alt;

      image.setAttribute("src", src);
      image.setAttribute("alt", alt);
      caption.textContent = textCaption;
      position.textContent = activeGallery.length > 1 ? (activeIndex + 1) + " / " + activeGallery.length : "";

      var hasMultiple = activeGallery.length > 1;
      prevButton.hidden = !hasMultiple;
      nextButton.hidden = !hasMultiple;
    }

    // Open the lightbox for an image button and collect its optional gallery peers.
    function openLightbox(trigger) {
      activeTrigger = trigger;
      var galleryRoot = trigger.closest("[data-lightbox-gallery]");
      activeGallery = galleryRoot ? Array.from(galleryRoot.querySelectorAll("[data-lightbox-trigger]")) : [trigger];
      if (!activeGallery.length) activeGallery = [trigger];
      showImage(activeGallery.indexOf(trigger));

      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      closeButton.focus();
    }

    // Close the shared image viewer; the native dialog handles Escape as well.
    function closeLightbox() { if (dialog.open) dialog.close(); }

    document.addEventListener("click", function (event) {
      var trigger = event.target && event.target.closest ? event.target.closest("[data-lightbox-trigger]") : null;
      if (!trigger) return;
      event.preventDefault();
      openLightbox(trigger);
    });

    closeButton.addEventListener("click", closeLightbox);
    prevButton.addEventListener("click", function () { showImage(activeIndex - 1); });
    nextButton.addEventListener("click", function () { showImage(activeIndex + 1); });

    dialog.addEventListener("keydown", function (event) {
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault();
        closeLightbox();
        return;
      }
      if (activeGallery.length < 2) return;
      if (event.key === "ArrowLeft") { event.preventDefault(); showImage(activeIndex - 1); }
      else if (event.key === "ArrowRight") { event.preventDefault(); showImage(activeIndex + 1); }
    });

    dialog.addEventListener("close", function () {
      if (activeTrigger && typeof activeTrigger.focus === "function") activeTrigger.focus();
    });

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeLightbox();
    });
  }

  /* The preview loads the original local PDF only when requested. */
  function initCVPreview() {
    var dialog = document.getElementById("cv-preview");
    var iframe = dialog && dialog.querySelector(".cv-preview__document");
    var closeButton = dialog && dialog.querySelector("[data-cv-preview-close]");
    var openButtons = Array.from(document.querySelectorAll("[data-cv-preview-open]"));
    if (!dialog || !iframe || !closeButton || !openButtons.length) return;

    var previouslyFocused = null;
    openButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        previouslyFocused = button;
        if (!iframe.getAttribute("src")) iframe.setAttribute("src", iframe.dataset.src);
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
        closeButton.focus();
      });
    });
    closeButton.addEventListener("click", function () {
      if (dialog.open) dialog.close();
      else dialog.removeAttribute("open");
    });
    dialog.addEventListener("close", function () {
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  }

  /* ----------------------------- Copy phone number -----------------------------
     ONE shared clipboard helper + one rendered `<button>` per location; native
     keyboard + touch activation. Number copied verbatim. No `tel:`. No layout
     shifts; reserved confirmation area. Clipboard API + `execCommand` fallback.
     Failed copies show nothing successful. Timers are per button + reset. */
  var PHONE_NUMBER = "0994 857 4035";
  var PHONE_COPY_CONFIRMATION = "Copied!";

  // Copy the shared phone number, with a selection fallback for older browsers.
  async function copyPhoneNumber() {
    // Clipboard API (secure/permitted contexts), then legacy selection fallback.
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try { await navigator.clipboard.writeText(PHONE_NUMBER); return true; } catch (e) { /* fall back */ }
    }

    var previousFocus = document.activeElement;
    var scratch = document.createElement("textarea"); // temporary only; not HTML section/content
    scratch.value = PHONE_NUMBER;
    scratch.setAttribute("readonly", "");
    scratch.setAttribute("aria-hidden", "true");
    scratch.style.position = "fixed";
    scratch.style.left = "-9999px";
    scratch.style.top = "0";
    scratch.style.opacity = "0";
    document.body.appendChild(scratch);
    scratch.focus();
    scratch.select();
    if (typeof scratch.setSelectionRange === "function") scratch.setSelectionRange(0, PHONE_NUMBER.length);
    var copied = false;
    try { copied = document.execCommand("copy"); } catch (e) { copied = false; }
    scratch.remove();
    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
    return copied;
  }

  // Add the copy-phone control to a contact list without duplicating it.
  function addPhoneCopy(list, itemClass, buttonClass) {
    if (!list || list.querySelector("[data-copy-phone-number='" + PHONE_NUMBER + "']")) return;

    var item = document.createElement("li");
    item.className = itemClass + " phone-copy";
    var button = document.createElement("button");
    button.type = "button";
    button.className = buttonClass + " phone-copy__button";
    button.setAttribute("data-copy-phone-number", PHONE_NUMBER); // trigger metadata; actual copied value hardcoded shared
    button.setAttribute("aria-label", "Copy phone number " + PHONE_NUMBER);
    button.title = "Copy " + PHONE_NUMBER;

    var value = document.createElement("span");
    value.className = "phone-copy__number";
    value.textContent = PHONE_NUMBER;
    var status = document.createElement("span");
    status.className = "phone-copy__status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    // Fixed reserved space; no layout shift. Empty until successful copy.
    button.appendChild(value);
    button.appendChild(status);
    item.appendChild(button);
    list.appendChild(item);

    var copyTimer = null;
    button.addEventListener("click", async function (event) {
      event.preventDefault();
      event.stopPropagation(); // independent from project/profile/contact/navigation handlers
      if (!await copyPhoneNumber()) return; // no false success
      if (copyTimer !== null) window.clearTimeout(copyTimer);
      status.textContent = PHONE_COPY_CONFIRMATION;
      button.classList.add("is-copied");
      copyTimer = window.setTimeout(function () {
        status.textContent = "";
        button.classList.remove("is-copied");
        copyTimer = null;
      }, 1600);
    });
  }

  ready(function () {
    initSharedCielGallery();
    initAboutBiography();

    // Hero contact + Contact section: same shared copy behavior.
    addPhoneCopy(document.querySelector(".hero__social"), "hero__social-item", "hero__social-link");
    addPhoneCopy(document.querySelector("#contact .contact__list--links"), "contact__item contact__item--phone", "contact__link contact__link--icon contact__link--no-icon");

    initAchievementChapters();

    var panelAI = document.getElementById("skills-panel-4");
    var panelBackend = document.getElementById("skills-panel-3");
    var panelTools = document.getElementById("skills-panel-6");
    var panelGame = document.getElementById("skills-panel-7");

    // Requested additions + newly available local matching icons. No duplicate invented assets.
    addSkill(panelAI, "NumPy", "numpy.jpg");
    addSkill(panelAI, "pandas", "Pandas.jpg");
    addSkill(panelAI, "Matplotlib", "Matplotlib.jpg");
    addSkill(panelAI, "scikit-learn", "ScikitLearn.jpg");
    addSkill(panelAI, "OpenCV", "OpenCV.jpg");
    addSkill(panelAI, "Hugging Face", "HuggingFace.jpg");
    upgradeExistingSkill("LiteRT", "LiteRT.jpg", panelAI); // existing LiteRT entry; new matching icon
    addSkill(panelBackend, "Requests"); // no suitable local Requests logo; text-only
    addSkill(panelTools, "OpenCode", "OpenCode.jpg"); // existing local OpenCode logo
    addSkill(panelTools, "Claude Code", "ClaudeCode.jpg"); // existing local Claude Code logo
    addSkill(panelTools, "OpenAI Codex", "OpenAI%20Codex.jpg"); // existing local Codex logo; actual `OpenAI Codex.jpg`
    addSkill(panelTools, "Ziva", "Ziva.png"); // existing local Ziva logo
    upgradeExistingSkill("Unity", "Unity.jpg", panelGame); // newly added actual Unity image
    upgradeExistingSkill("Godot", "Godot.jpg", panelGame); // newly added actual Godot image

    initSkillsTabs();
    initTechnologyConveyor();
    initAchievementGalleryScroll();
    initContactBackgrounds(); // Contact-only GitHub -> Google -> LinkedIn rotation
    initGithubContributions();
    initProjectsRedesign();
    initProjectDetailViews(); // replaces per-card dropdowns + reusable modal with dedicated views
    initLightbox();
    initCVPreview();
  });
})();
