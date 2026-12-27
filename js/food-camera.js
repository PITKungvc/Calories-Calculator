// Pure math helpers for the live food-scanner camera viewfinder.
// Exposed as `window.FoodCameraMath` in browsers and `module.exports` in Node.
(function (root) {
  'use strict';

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function clampZoom(zoom, min = 1, max = 4) {
    const safeMin = Number.isFinite(min) ? min : 1;
    const safeMax = Number.isFinite(max) && max >= safeMin ? max : Math.max(safeMin, 4);
    const num = Number(zoom);
    if (!Number.isFinite(num)) return round2(safeMin);
    return round2(Math.min(safeMax, Math.max(safeMin, num)));
  }

  function splitZoom(targetZoom, hwCaps, maxDigital = 4) {
    const safeMaxDigital = Number.isFinite(maxDigital) && maxDigital >= 1 ? maxDigital : 4;
    const hasHardware = Boolean(
      hwCaps &&
      hwCaps.supported &&
      Number.isFinite(hwCaps.min) &&
      Number.isFinite(hwCaps.max) &&
      hwCaps.max > hwCaps.min
    );

    if (hasHardware) {
      const minZoom = round2(Math.max(0.5, Math.min(1, hwCaps.min)));
      const maxZoom = round2(Math.min(8, Math.max(hwCaps.max, safeMaxDigital)));
      const clampedTarget = clampZoom(targetZoom, minZoom, maxZoom);
      const hwZoom = clampZoom(clampedTarget, hwCaps.min, hwCaps.max);
      const digitalZoom = clampedTarget > hwZoom
        ? clampZoom(clampedTarget / hwZoom, 1, safeMaxDigital)
        : 1;
      return {
        targetZoom: clampedTarget,
        hwZoom,
        digitalZoom,
        minZoom,
        maxZoom
      };
    }

    const clampedTarget = clampZoom(targetZoom, 1, safeMaxDigital);
    return {
      targetZoom: clampedTarget,
      hwZoom: null,
      digitalZoom: clampedTarget,
      minZoom: 1,
      maxZoom: round2(safeMaxDigital)
    };
  }

  function computePinchZoom(startZoom, startDist, currentDist, minZoom = 1, maxZoom = 4) {
    if (
      !Number.isFinite(startDist) ||
      !Number.isFinite(currentDist) ||
      startDist <= 0 ||
      currentDist <= 0
    ) {
      return clampZoom(startZoom, minZoom, maxZoom);
    }
    const base = Number.isFinite(Number(startZoom)) ? Number(startZoom) : minZoom;
    return clampZoom(base * (currentDist / startDist), minZoom, maxZoom);
  }

  function computeCaptureRect(
    videoWidth,
    videoHeight,
    viewportWidth,
    viewportHeight,
    digitalZoom = 1,
    maxDimension = 1280
  ) {
    const vw = Number(videoWidth);
    const vh = Number(videoHeight);
    if (!Number.isFinite(vw) || !Number.isFinite(vh) || vw <= 0 || vh <= 0) {
      return null;
    }

    let visibleW = vw;
    let visibleH = vh;
    const pw = Number(viewportWidth);
    const ph = Number(viewportHeight);
    if (Number.isFinite(pw) && Number.isFinite(ph) && pw > 0 && ph > 0) {
      const videoAspect = vw / vh;
      const viewAspect = pw / ph;
      if (videoAspect > viewAspect) {
        visibleH = vh;
        visibleW = vh * viewAspect;
      } else {
        visibleW = vw;
        visibleH = vw / viewAspect;
      }
    }

    const z = Number.isFinite(Number(digitalZoom)) && Number(digitalZoom) > 1
      ? Number(digitalZoom)
      : 1;

    const rawSw = Math.max(1, visibleW / z);
    const rawSh = Math.max(1, visibleH / z);
    const sw = Math.max(1, Math.min(Math.round(vw), Math.round(rawSw)));
    const sh = Math.max(1, Math.min(Math.round(vh), Math.round(rawSh)));
    const sx = Math.max(0, Math.min(Math.round(vw) - sw, Math.round((vw - sw) / 2)));
    const sy = Math.max(0, Math.min(Math.round(vh) - sh, Math.round((vh - sh) / 2)));

    const maxDim = Number.isFinite(Number(maxDimension)) && Number(maxDimension) > 0
      ? Number(maxDimension)
      : 1280;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const dw = Math.max(1, Math.round(sw * scale));
    const dh = Math.max(1, Math.round(sh * scale));

    return { sx, sy, sw, sh, dw, dh };
  }

  function formatZoomLabel(zoom) {
    const val = Number(zoom);
    const safe = Number.isFinite(val) && val > 0 ? val : 1;
    return `${Number(safe.toFixed(1))}x`;
  }

  const api = {
    clampZoom,
    splitZoom,
    computePinchZoom,
    computeCaptureRect,
    formatZoomLabel
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.FoodCameraMath = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
