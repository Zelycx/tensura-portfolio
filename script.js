/* Hero portraits: one cursor-following liquid reveal with a reversible full reveal. */
(function () {
  "use strict";

  var button = document.getElementById("profile-toggle");
  var stack = document.getElementById("profile-stack");
  var profileImage = document.getElementById("profile-image");
  var rimuruImage = document.getElementById("profile-rimuru");
  if (!button || !stack || !profileImage || !rimuruImage) return;

  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var ready = false;
  var expanded = false;
  var busy = false;
  var pointerInside = false;
  var hasLiquidReveal = false;
  var frameId = 0;
  var lastFrame = 0;
  var edgeMotionUntil = 0;
  var transition = null;
  var lastPointer = null;
  var spaceKeyDown = false;
  var listenerController = new AbortController();
  var listenerOptions = { signal: listenerController.signal };
  var state = { x: 0, y: 0, targetX: 0, targetY: 0, radius: 0, speed: 0 };

  var easeOut = getComputedStyle(document.documentElement)
    .getPropertyValue("--ease-out").trim() || "cubic-bezier(0.23, 1, 0.32, 1)";
  var easeInOut = "cubic-bezier(0.77, 0, 0.175, 1)";
  function bezierControls(value) {
    var match = value.match(/cubic-bezier\(([^)]+)\)/);
    return match ? match[1].split(",").map(function (number) { return Number(number.trim()); }) : [0.23, 1, 0.32, 1];
  }
  var easeOutControls = bezierControls(easeOut);
  var easeInOutControls = bezierControls(easeInOut);

  // Decode both preloaded images before enabling the interaction.
  function imageIsReady(image) {
    if (!image.complete) {
      return new Promise(function (resolve) {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    }
    if (image.naturalWidth && image.decode) return image.decode().catch(function () {});
    return Promise.resolve();
  }

  button.setAttribute("aria-disabled", "true");
  button.setAttribute("aria-busy", "true");

  function setAccessibleState() {
    button.setAttribute("aria-pressed", String(expanded));
    button.setAttribute("aria-label", expanded ? "Show original profile image" : "Show alternate profile image");
    profileImage.alt = expanded ? "" : "Portrait of John Ezekiel M. Yorong";
    rimuruImage.alt = expanded ? "Alternate profile portrait" : "";
    profileImage.setAttribute("aria-hidden", String(expanded));
    rimuruImage.setAttribute("aria-hidden", String(!expanded));
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pointFromEvent(event) {
    var rect = stack.getBoundingClientRect();
    var pointerEvent = event && typeof event.type === "string" && event.type.indexOf("pointer") === 0;
    var hasPointerCoordinates = event && (pointerEvent || event.detail !== 0) && Number.isFinite(event.clientX) && Number.isFinite(event.clientY);
    var x = hasPointerCoordinates ? event.clientX - rect.left : (lastPointer ? lastPointer.x * rect.width : rect.width / 2);
    var y = hasPointerCoordinates ? event.clientY - rect.top : (lastPointer ? lastPointer.y * rect.height : rect.height / 2);
    return {
      x: rect.width ? clamp(x / rect.width, 0, 1) : 0.5,
      y: rect.height ? clamp(y / rect.height, 0, 1) : 0.5
    };
  }

  function revealRadius() {
    var rect = stack.getBoundingClientRect();
    return clamp(Math.min(rect.width, rect.height) * 0.29, 54, 88);
  }

  function coverageRadius(point) {
    var rect = stack.getBoundingClientRect();
    var x = point.x * rect.width;
    var y = point.y * rect.height;
    var farthest = Math.max(
      Math.hypot(x, y),
      Math.hypot(rect.width - x, y),
      Math.hypot(x, rect.height - y),
      Math.hypot(rect.width - x, rect.height - y)
    );
    // Extra room compensates for the organic edge and keeps every corner covered.
    return farthest * 1.5 + 8;
  }

  function cubicBezierProgress(progress, x1, y1, x2, y2) {
    var t = progress;
    for (var i = 0; i < 6; i += 1) {
      var inverse = 1 - t;
      var x = 3 * inverse * inverse * t * x1 + 3 * inverse * t * t * x2 + t * t * t;
      var error = x - progress;
      var slope = 3 * inverse * inverse * x1 + 6 * inverse * t * (x2 - x1) + 3 * t * t * (1 - x2);
      if (Math.abs(error) < 0.001 || Math.abs(slope) < 0.001) break;
      t = clamp(t - error / slope, 0, 1);
    }
    var inverseT = 1 - t;
    return 3 * inverseT * inverseT * t * y1 + 3 * inverseT * t * t * y2 + t * t * t;
  }

  function curve(progress, easing) {
    var controls = easing === "out" ? easeOutControls : easeInOutControls;
    return cubicBezierProgress(progress, controls[0], controls[1], controls[2], controls[3]);
  }

  function makeBlobPath(cx, cy, radius, now, speed) {
    if (radius < 0.5) return "M " + cx + " " + cy + " Z";
    var points = [];
    var phase = reducedMotion.matches ? 0 : now * 0.00135;
    var motionAmount = reducedMotion.matches ? 0.035 : 0.22;
    var rect = stack.getBoundingClientRect();
    var angleOfTravel = Math.atan2((state.targetY - state.y) * rect.height, (state.targetX - state.x) * rect.width);
    var directionStrength = reducedMotion.matches ? 0 : clamp(speed / 1700, 0, 0.19);
    var count = 20;

    for (var index = 0; index < count; index += 1) {
      var angle = (Math.PI * 2 * index) / count;
      var wave = Math.sin(angle + phase * 0.4 + 0.8) * 0.36 +
        Math.sin(angle * 3 + phase) * 0.28 +
        Math.sin(angle * 5 - phase * 0.72 + 1.1) * 0.23 +
        Math.cos(angle * 2 + phase * 0.48) * 0.13;
      var alongTravel = Math.cos(angle - angleOfTravel);
      // Fast movement stretches the rear edge slightly, like a drop being dragged.
      var trailing = 1 - alongTravel;
      var organicRadius = radius * (1 + wave * motionAmount + directionStrength * (trailing - 0.35));
      points.push({
        x: cx + Math.cos(angle) * organicRadius,
        y: cy + Math.sin(angle) * organicRadius
      });
    }

    var path = "M " + points[0].x.toFixed(1) + " " + points[0].y.toFixed(1);
    for (var pointIndex = 0; pointIndex < count; pointIndex += 1) {
      var previous = points[(pointIndex + count - 1) % count];
      var current = points[pointIndex];
      var next = points[(pointIndex + 1) % count];
      var afterNext = points[(pointIndex + 2) % count];
      var controlOneX = current.x + (next.x - previous.x) / 6;
      var controlOneY = current.y + (next.y - previous.y) / 6;
      var controlTwoX = next.x - (afterNext.x - current.x) / 6;
      var controlTwoY = next.y - (afterNext.y - current.y) / 6;
      path += " C " + controlOneX.toFixed(1) + " " + controlOneY.toFixed(1) +
        " " + controlTwoX.toFixed(1) + " " + controlTwoY.toFixed(1) +
        " " + next.x.toFixed(1) + " " + next.y.toFixed(1);
    }
    return path + " Z";
  }

  function setRevealPath(now) {
    var rect = stack.getBoundingClientRect();
    var radius = state.radius;
    if (transition && transition.mode === "expand") {
      var elapsed = now - transition.started;
      var growTime = transition.duration * 0.78;
      var settleProgress = clamp((elapsed - growTime) / (transition.duration - growTime), 0, 1);
      if (elapsed <= growTime) {
        var growProgress = curve(clamp(elapsed / growTime, 0, 1), "inout");
        radius = transition.fromRadius + (transition.coverRadius - transition.fromRadius) * growProgress;
      } else {
        radius = transition.coverRadius + (transition.coverRadius * 0.08) * curve(settleProgress, "out");
      }
      state.radius = radius;
      state.x = transition.x;
      state.y = transition.y;
    } else if (transition && transition.mode === "contract") {
      var closeElapsed = now - transition.started;
      var closeSettleTime = transition.duration * 0.22;
      if (closeElapsed <= closeSettleTime) {
        var closeSettle = curve(clamp(closeElapsed / closeSettleTime, 0, 1), "inout");
        radius = transition.coverRadius * 1.08 - transition.coverRadius * 0.08 * closeSettle;
      } else {
        var contractProgress = curve(clamp((closeElapsed - closeSettleTime) / (transition.duration - closeSettleTime), 0, 1), "inout");
        radius = transition.fromRadius + (transition.toRadius - transition.fromRadius) * contractProgress;
      }
      state.radius = radius;
      state.x = transition.x;
      state.y = transition.y;
    } else if (transition && transition.mode === "hide") {
      var hideProgress = curve(clamp((now - transition.started) / transition.duration, 0, 1), "out");
      state.radius = transition.fromRadius * (1 - hideProgress);
    }

    var x = clamp(state.x, 0, 1) * rect.width;
    var y = clamp(state.y, 0, 1) * rect.height;
    var path = 'path("' + makeBlobPath(x, y, Math.max(0, state.radius), now, state.speed) + '")';
    rimuruImage.style.clipPath = path;
    rimuruImage.style.webkitClipPath = path;
  }

  function startFrameLoop() {
    if (!frameId) {
      lastFrame = 0;
      frameId = window.requestAnimationFrame(tick);
    }
  }

  function stopFrameLoop() {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
  }

  function finishTransition(mode) {
    transition = null;
    busy = false;
    button.classList.remove("is-transitioning");
    button.setAttribute("aria-busy", "false");

    if (mode === "expand") {
      expanded = true;
      hasLiquidReveal = false;
      state.radius = coverageRadius({ x: state.x, y: state.y }) * 1.08;
      button.classList.remove("is-liquid-active");
      button.classList.add("is-expanded");
      rimuruImage.style.clipPath = "none";
      rimuruImage.style.webkitClipPath = "none";
      setAccessibleState();
    } else if (mode === "contract") {
      expanded = false;
      hasLiquidReveal = true;
      state.radius = revealRadius();
      button.classList.remove("is-expanded");
      button.classList.add("is-liquid-active");
      setAccessibleState();

      // Pointer events are remembered during the transition; resume at the latest one.
      if (lastPointer && (pointerInside || !finePointer.matches)) {
        state.targetX = lastPointer.x;
        state.targetY = lastPointer.y;
      }

      if (finePointer.matches && !pointerInside) {
        beginHide();
      } else {
        edgeMotionUntil = performance.now() + 650;
        startFrameLoop();
      }
    } else if (mode === "hide") {
      state.radius = 0;
      hasLiquidReveal = false;
      button.classList.remove("is-liquid-active");
    }
  }

  function tick(now) {
    frameId = 0;
    var dt = lastFrame ? Math.min(now - lastFrame, 34) : 16;
    lastFrame = now;

    if (!transition && hasLiquidReveal && finePointer.matches && pointerInside) {
      var dx = state.targetX - state.x;
      var dy = state.targetY - state.y;
      var rect = stack.getBoundingClientRect();
      var follow = reducedMotion.matches ? 1 : 1 - Math.exp(-dt / 68);
      var oldX = state.x;
      var oldY = state.y;
      state.x += dx * follow;
      state.y += dy * follow;
      state.speed = dt ? Math.hypot((state.x - oldX) * rect.width, (state.y - oldY) * rect.height) * 1000 / dt : 0;

      var targetRadius = revealRadius() * (1 + clamp(state.speed / 1500, 0, 0.18));
      state.radius += (targetRadius - state.radius) * (reducedMotion.matches ? 1 : 1 - Math.exp(-dt / 100));
    }

    if (hasLiquidReveal || transition) setRevealPath(now);

    if (transition && now - transition.started >= transition.duration) {
      finishTransition(transition.mode);
    }

    var rect = stack.getBoundingClientRect();
    var pointerSettled = Math.hypot((state.targetX - state.x) * rect.width, (state.targetY - state.y) * rect.height) < 0.25;
    var needsEdgeMotion = hasLiquidReveal && now < edgeMotionUntil;
    if (transition || (hasLiquidReveal && finePointer.matches && pointerInside && (!pointerSettled || needsEdgeMotion))) {
      frameId = window.requestAnimationFrame(tick);
    } else {
      lastFrame = 0;
      state.speed *= 0.4;
    }
  }

  function beginHide() {
    if (!hasLiquidReveal || expanded) return;
    var duration = reducedMotion.matches ? 120 : 210;
    transition = { mode: "hide", started: performance.now(), duration: duration, fromRadius: state.radius };
    busy = true;
    button.classList.add("is-transitioning");
    button.setAttribute("aria-busy", "true");
    startFrameLoop();
  }

  function activateLiquid(point) {
    state.x = state.targetX = point.x;
    state.y = state.targetY = point.y;
    state.radius = revealRadius();
    state.speed = 0;
    hasLiquidReveal = true;
    button.classList.add("is-liquid-active");
    edgeMotionUntil = performance.now() + 650;
    setRevealPath(performance.now());
    startFrameLoop();
  }

  function beginTransition(mode, point) {
    if (busy) return;
    var duration = reducedMotion.matches ? 260 : 1000;
    var currentRadius = mode === "expand" ? state.radius : 0;
    var coverRadius = coverageRadius(point);
    transition = {
      mode: mode,
      started: performance.now(),
      duration: duration,
      fromRadius: mode === "expand" ? currentRadius : coverRadius,
      toRadius: revealRadius(),
      coverRadius: coverRadius,
      x: point.x,
      y: point.y
    };

    if (mode === "contract") {
      state.x = point.x;
      state.y = point.y;
      state.radius = coverRadius * 1.08;
      hasLiquidReveal = true;
      button.classList.remove("is-expanded");
      button.classList.add("is-liquid-active");
      setRevealPath(performance.now());
    } else {
      state.x = point.x;
      state.y = point.y;
      button.classList.add("is-liquid-active");
    }

    busy = true;
    button.classList.add("is-transitioning");
    button.setAttribute("aria-busy", "true");
    startFrameLoop();
  }

  function handleClick(event) {
    if (!ready || busy) return;
    var point = pointFromEvent(event);
    lastPointer = point;

    if (expanded) {
      beginTransition("contract", point);
      return;
    }

    if (!finePointer.matches && event.detail !== 0 && !hasLiquidReveal) {
      // Touch gets a visible first-tap preview; the next tap expands this same drop.
      activateLiquid(point);
      return;
    }

    if (hasLiquidReveal) point = { x: state.x, y: state.y };
    beginTransition("expand", point);
  }

  function onPointerEnter(event) {
    if (!finePointer.matches) return;
    pointerInside = true;
    lastPointer = pointFromEvent(event);
    if (expanded || !ready) return;

    if (transition && transition.mode === "hide") {
      transition = null;
      busy = false;
      button.classList.remove("is-transitioning");
      button.setAttribute("aria-busy", "false");
    } else if (transition) return;
    state.targetX = lastPointer.x;
    state.targetY = lastPointer.y;
    if (!hasLiquidReveal) activateLiquid(lastPointer);
    else {
      edgeMotionUntil = performance.now() + 650;
      startFrameLoop();
    }
  }

  function onPointerMove(event) {
    if (!finePointer.matches) return;
    lastPointer = pointFromEvent(event);
    pointerInside = true;
    if (!ready) return;
    if (transition && transition.mode === "hide") {
      transition = null;
      busy = false;
      button.classList.remove("is-transitioning");
      button.setAttribute("aria-busy", "false");
    } else if (expanded || transition) return;
    state.targetX = lastPointer.x;
    state.targetY = lastPointer.y;
    edgeMotionUntil = performance.now() + 650;
    if (!hasLiquidReveal && !busy) activateLiquid(lastPointer);
    startFrameLoop();
  }

  function onPointerLeave() {
    if (!finePointer.matches) return;
    pointerInside = false;
    if (!expanded && !busy && hasLiquidReveal) beginHide();
  }

  button.addEventListener("click", handleClick, listenerOptions);
  button.addEventListener("pointerenter", onPointerEnter, listenerOptions);
  button.addEventListener("pointermove", onPointerMove, listenerOptions);
  button.addEventListener("pointerleave", onPointerLeave, listenerOptions);
  // Keep keyboard activation predictable while preserving the native button semantics.
  button.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) button.click();
    } else if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      if (!event.repeat) spaceKeyDown = true;
    }
  }, listenerOptions);
  button.addEventListener("keyup", function (event) {
    if (spaceKeyDown && (event.key === " " || event.code === "Space")) {
      event.preventDefault();
      spaceKeyDown = false;
      button.click();
    }
  }, listenerOptions);
  button.addEventListener("blur", function () { spaceKeyDown = false; }, listenerOptions);

  window.addEventListener("pagehide", function (event) {
    stopFrameLoop();
    if (!event.persisted) listenerController.abort();
  });
  window.addEventListener("pageshow", function (event) {
    if (event.persisted && (transition || (hasLiquidReveal && finePointer.matches && pointerInside))) {
      startFrameLoop();
    }
  });

  Promise.all([imageIsReady(profileImage), imageIsReady(rimuruImage)]).then(function () {
    ready = profileImage.naturalWidth > 0 && rimuruImage.naturalWidth > 0;
    button.setAttribute("aria-disabled", String(!ready));
    button.setAttribute("aria-busy", "false");
  });

  setAccessibleState();
})();
