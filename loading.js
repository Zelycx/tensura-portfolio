/* First-visit logo portal. It only waits for the logo, the two Hero portraits,
   and the document structure; a short timeout keeps slow assets from blocking. */
(function () {
  "use strict";

  var root = document.documentElement;
  var loader = document.getElementById("site-loader");
  var veil = document.getElementById("site-loader-veil");
  var portal = document.getElementById("site-loader-portal");
  var content = loader && loader.querySelector(".site-loader__content");
  var logo = loader && loader.querySelector(".site-loader__logo");
  var aboutLogo = document.querySelector(".about-brand__logo");
  var progress = loader && loader.querySelector(".site-loader__progress");
  var progressBar = loader && loader.querySelector(".site-loader__track");
  var black = loader && loader.querySelector(".site-loader__black");
  var hasLoader = root.classList.contains("has-site-loader");

  // Remove the white matte in memory and keep the transparent opening centered.
  function prepareTransparentLogo(image) {
    if (!image) return Promise.resolve("");
    var ready = typeof image.decode === "function" ? image.decode().catch(function () {}) : Promise.resolve();
    return ready.then(function () {
      if (!image.naturalWidth || !image.naturalHeight) return "";
      try {
        var canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        var context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return "";
        context.drawImage(image, 0, 0);
        var pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        var values = pixels.data;
        var minX = canvas.width;
        var minY = canvas.height;
        var maxX = -1;
        var maxY = -1;
        for (var index = 0; index < values.length; index += 4) {
          if (values[index + 3] === 0) continue;
          var red = values[index];
          var green = values[index + 1];
          var blue = values[index + 2];
          var range = Math.max(red, green, blue) - Math.min(red, green, blue);
          var brightness = (red + green + blue) / 3;
          var coverage = 1;
          if (range < 24 && brightness > 198) {
            // White is the matte; the small falloff keeps soft grey edges only.
            coverage = Math.max(0, Math.min(1, (250 - brightness) / 52));
            values[index] = 0;
            values[index + 1] = 0;
            values[index + 2] = 0;
          } else if (range < 24) {
            // Render the original dark strokes in soft silver on black.
            coverage = Math.max(0, Math.min(1, (255 - brightness) / 255));
            values[index] = 205;
            values[index + 1] = 219;
            values[index + 2] = 224;
          } else {
            // Unmix colored edges from the white matte without changing their hue.
            coverage = Math.max(0, Math.min(1, (255 - Math.min(red, green, blue)) / 205));
            if (coverage > 0) {
              values[index] = Math.max(0, Math.min(255, Math.round((red - 255 * (1 - coverage)) / coverage)));
              values[index + 1] = Math.max(0, Math.min(255, Math.round((green - 255 * (1 - coverage)) / coverage)));
              values[index + 2] = Math.max(0, Math.min(255, Math.round((blue - 255 * (1 - coverage)) / coverage)));
            }
          }
          var alpha = Math.round(values[index + 3] * coverage);
          values[index + 3] = alpha < 12 ? 0 : alpha;
          if (values[index + 3]) {
            var pixelIndex = index / 4;
            var x = pixelIndex % canvas.width;
            var y = Math.floor(pixelIndex / canvas.width);
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          }
        }
        if (maxX < minX || maxY < minY) return "";
        context.putImageData(pixels, 0, 0);
        // Crop evenly around the original transparent center, not around the
        // off-center visible pieces. The opening therefore stays in the mark.
        var centerX = canvas.width / 2;
        var centerY = canvas.height / 2;
        var padding = 24;
        var halfWidth = Math.max(centerX - minX, maxX - centerX) + padding;
        var halfHeight = Math.max(centerY - minY, maxY - centerY) + padding;
        var left = Math.max(0, Math.floor(centerX - halfWidth));
        var top = Math.max(0, Math.floor(centerY - halfHeight));
        var right = Math.min(canvas.width, Math.ceil(centerX + halfWidth));
        var bottom = Math.min(canvas.height, Math.ceil(centerY + halfHeight));
        var cropped = document.createElement("canvas");
        cropped.width = right - left;
        cropped.height = bottom - top;
        var croppedContext = cropped.getContext("2d");
        if (!croppedContext) return "";
        croppedContext.drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
        return {
          src: cropped.toDataURL("image/png"),
          width: cropped.width,
          height: cropped.height
        };
      } catch (error) {
        return ""; // Canvas may be unavailable; the original asset remains valid.
      }
    });
  }

  function applyPreparedLogo(image, prepared) {
    if (!image || !prepared) return;
    image.src = prepared.src;
    image.setAttribute("width", String(prepared.width));
    image.setAttribute("height", String(prepared.height));
    image.classList.add("is-prepared");
  }

  if (!hasLoader) {
    var logoReady = prepareTransparentLogo(logo || aboutLogo);
    if (loader) loader.remove();
    if (logoReady) {
      logoReady.then(function (prepared) {
        if (prepared) {
          applyPreparedLogo(logo, prepared);
          applyPreparedLogo(aboutLogo, prepared);
        }
      });
    }
    return;
  }

  if (!loader || !veil || !portal || !content || !logo || !progress || !progressBar || !black) {
    root.classList.remove("has-site-loader");
    return;
  }

  var activeFrame = 0;
  var activeTimer = 0;
  var disposed = false;
  var width = 0;
  var height = 0;
  var readyCount = 0;
  var totalReady = 4;

  function measure() {
    width = Math.max(1, window.innerWidth || document.documentElement.clientWidth);
    height = Math.max(1, window.innerHeight || document.documentElement.clientHeight);
    veil.setAttribute("viewBox", "0 0 " + width + " " + height);
    veil.setAttribute("width", String(width));
    veil.setAttribute("height", String(height));
    var base = document.getElementById("site-loader-mask-base");
    if (base) { base.setAttribute("width", String(width)); base.setAttribute("height", String(height)); }
    portal.setAttribute("cx", String(width / 2));
    portal.setAttribute("cy", String(height / 2));
  }

  function updateProgress() {
    var value = Math.min(100, Math.round((readyCount / totalReady) * 100));
    progress.style.transform = "scaleX(" + (value / 100) + ")";
    progressBar.setAttribute("aria-valuenow", String(value));
  }

  function settleResource(resourcePromise) {
    return Promise.resolve(resourcePromise).catch(function () { return false; }).then(function (loaded) {
      readyCount += 1;
      updateProgress();
      return loaded;
    });
  }

  function decodeImage(image) {
    if (!image) return Promise.resolve(false);
    if (typeof image.decode === "function") return image.decode().then(function () { return true; });
    if (image.complete) return Promise.resolve(image.naturalWidth > 0);
    return new Promise(function (resolve) {
      image.addEventListener("load", function () { resolve(true); }, { once: true });
      image.addEventListener("error", function () { resolve(false); }, { once: true });
    });
  }

  function wait(milliseconds) {
    return new Promise(function (resolve) {
      activeTimer = window.setTimeout(function () { activeTimer = 0; resolve(); }, milliseconds);
    });
  }

  function nextFrame(callback) {
    activeFrame = window.requestAnimationFrame(function (time) {
      activeFrame = 0;
      callback(time);
    });
  }

  function removeLoader() {
    if (disposed) return;
    disposed = true;
    if (activeFrame) window.cancelAnimationFrame(activeFrame);
    if (activeTimer) window.clearTimeout(activeTimer);
    window.removeEventListener("resize", measure);
    loader.remove();
    root.classList.remove("has-site-loader");
  }

  function expandPortal() {
    measure();
    var farthestCorner = Math.hypot(width, height) + 24;
    var startedAt = 0;
    var duration = 1450;
    portal.setAttribute("r", "0");
    content.classList.add("is-leaving");
    // Let the black field soften before the centered opening starts expanding.
    black.style.opacity = "0.52";

    function tick(time) {
      if (disposed) return;
      if (!startedAt) startedAt = time;
      var amount = Math.min(1, (time - startedAt) / duration);
      var eased = 1 - Math.pow(1 - amount, 3);
      portal.setAttribute("r", String(farthestCorner * eased));
      if (amount >= 0.62) content.classList.add("is-portal-open");
      if (amount < 1) {
        nextFrame(tick);
        return;
      }

      // All page content is visible through the logo-centered opening now.
      black.style.opacity = "0";
      activeTimer = window.setTimeout(removeLoader, 500);
    }

    nextFrame(tick);
  }

  measure();
  window.addEventListener("resize", measure, { passive: true });
  var preparedLogo = prepareTransparentLogo(logo).then(function (prepared) {
    if (prepared) {
      applyPreparedLogo(logo, prepared);
      applyPreparedLogo(aboutLogo, prepared);
      content.classList.add("is-logo-ready");
    }
    return !!prepared;
  });
  var essentialImages = [document.getElementById("profile-image"), document.getElementById("profile-rimuru")];
  var resources = [settleResource(preparedLogo)].concat(essentialImages.map(function (image) { return settleResource(decodeImage(image)); }));
  resources.push(settleResource(new Promise(function (resolve) {
    if (document.readyState !== "loading") resolve(true);
    else document.addEventListener("DOMContentLoaded", function () { resolve(true); }, { once: true });
  })));

  var minimumDisplay = wait(1050);
  Promise.race([
    Promise.all(resources),
    wait(4800).then(function () {
      // Gracefully continue if a local image is missing or a connection stalls.
      readyCount = totalReady;
      updateProgress();
    })
  ]).then(function () {
    readyCount = totalReady;
    updateProgress();
    return minimumDisplay;
  }).then(function () {
    if (disposed) return;
    activeTimer = window.setTimeout(function () {
      activeTimer = 0;
      expandPortal();
    }, 480);
  });

  window.addEventListener("pagehide", removeLoader, { once: true });
})();
