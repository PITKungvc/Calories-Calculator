import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import cameraMath from '../js/food-camera.js';

const {
  clampZoom,
  splitZoom,
  computePinchZoom,
  computeCaptureRect,
  formatZoomLabel
} = cameraMath;

describe('food-camera math helpers', () => {
  it('clampZoom clamps finite values and falls back to min for invalid inputs', () => {
    assert.equal(clampZoom(2.345, 1, 4), 2.35);
    assert.equal(clampZoom(0.2, 1, 4), 1);
    assert.equal(clampZoom(9, 1, 4), 4);
    assert.equal(clampZoom(NaN, 1.5, 4), 1.5);
    assert.equal(clampZoom(undefined, 1, 4), 1);
  });

  it('splitZoom uses digital-only fallback when hardware zoom is unavailable', () => {
    assert.deepEqual(splitZoom(2.5, null, 4), {
      targetZoom: 2.5,
      hwZoom: null,
      digitalZoom: 2.5,
      minZoom: 1,
      maxZoom: 4
    });
    assert.deepEqual(splitZoom(0.5, { supported: false, min: 0.5, max: 3 }, 4), {
      targetZoom: 1,
      hwZoom: null,
      digitalZoom: 1,
      minZoom: 1,
      maxZoom: 4
    });
  });

  it('splitZoom uses hardware zoom first and overflows to digital zoom cleanly', () => {
    assert.deepEqual(splitZoom(2, { supported: true, min: 1, max: 3 }, 4), {
      targetZoom: 2,
      hwZoom: 2,
      digitalZoom: 1,
      minZoom: 1,
      maxZoom: 4
    });

    assert.deepEqual(splitZoom(4, { supported: true, min: 1, max: 2 }, 4), {
      targetZoom: 4,
      hwZoom: 2,
      digitalZoom: 2,
      minZoom: 1,
      maxZoom: 4
    });

    // Respects ultra-wide hardware min down to 0.5x
    assert.deepEqual(splitZoom(0.6, { supported: true, min: 0.5, max: 5 }, 4), {
      targetZoom: 0.6,
      hwZoom: 0.6,
      digitalZoom: 1,
      minZoom: 0.5,
      maxZoom: 5
    });

    // Caps max zoom at 8x even when hardware reports higher
    const capped = splitZoom(12, { supported: true, min: 1, max: 10 }, 4);
    assert.equal(capped.maxZoom, 8);
    assert.equal(capped.targetZoom, 8);
    assert.equal(capped.hwZoom, 8);
    assert.equal(capped.digitalZoom, 1);
  });

  it('computePinchZoom handles spread, pinch-in, and invalid distances', () => {
    assert.equal(computePinchZoom(1, 100, 200, 1, 4), 2);
    assert.equal(computePinchZoom(2, 200, 100, 1, 4), 1);
    assert.equal(computePinchZoom(2, 100, 300, 1, 4), 4);
    assert.equal(computePinchZoom(1.5, 0, 100, 1, 4), 1.5);
    assert.equal(computePinchZoom(1.5, 100, -10, 1, 4), 1.5);
    assert.equal(computePinchZoom(1.5, NaN, 120, 1, 4), 1.5);
  });

  it('computeCaptureRect matches object-cover framing at 1x and 2x digital zoom', () => {
    assert.equal(computeCaptureRect(0, 1080, 390, 700, 1, 1280), null);
    assert.equal(computeCaptureRect(1920, 0, 390, 700, 1, 1280), null);

    // 1920x1080 landscape stream inside 390x780 (1:2) portrait viewport -> visibleW = 540, visibleH = 1080
    const rect1x = computeCaptureRect(1920, 1080, 390, 780, 1, 1280);
    assert.deepEqual(rect1x, {
      sx: 690,
      sy: 0,
      sw: 540,
      sh: 1080,
      dw: 540,
      dh: 1080
    });

    // At 2x digital zoom -> centered half width/height
    const rect2x = computeCaptureRect(1920, 1080, 390, 780, 2, 1280);
    assert.deepEqual(rect2x, {
      sx: 825,
      sy: 270,
      sw: 270,
      sh: 540,
      dw: 270,
      dh: 540
    });
  });

  it('computeCaptureRect downscales to maxDimension and falls back when viewport is missing', () => {
    const downscaled = computeCaptureRect(2560, 1920, 0, 0, 1, 1280);
    assert.deepEqual(downscaled, {
      sx: 0,
      sy: 0,
      sw: 2560,
      sh: 1920,
      dw: 1280,
      dh: 960
    });

    // Taller stream inside wider viewport crops vertically
    const croppedTall = computeCaptureRect(1080, 1920, 1080, 1080, 1, 1000);
    assert.deepEqual(croppedTall, {
      sx: 0,
      sy: 420,
      sw: 1080,
      sh: 1080,
      dw: 1000,
      dh: 1000
    });
  });

  it('formatZoomLabel formats clean labels', () => {
    assert.equal(formatZoomLabel(1), '1x');
    assert.equal(formatZoomLabel(1.0), '1x');
    assert.equal(formatZoomLabel(1.5), '1.5x');
    assert.equal(formatZoomLabel(2.04), '2x');
    assert.equal(formatZoomLabel(2.44), '2.4x');
    assert.equal(formatZoomLabel(0), '1x');
  });
});
