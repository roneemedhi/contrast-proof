import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseHex,
  relativeLuminance,
  contrastRatio,
  verdicts,
  hexToHsl,
  hslToHex,
  simulateColourVision,
  nearestPassingFix,
  paletteSummary,
  cssVariables,
} from "../assets/logic.js";

test("black on white is 21 to 1", () => {
  assert.ok(Math.abs(contrastRatio("#000000", "#ffffff") - 21) < 0.01);
});

test("same colour is 1 to 1", () => {
  assert.ok(Math.abs(contrastRatio("#336699", "#336699") - 1) < 0.0001);
});

test("known pair, #767676 on white is about 4.54", () => {
  const ratio = contrastRatio("#767676", "#ffffff");
  assert.ok(Math.abs(ratio - 4.54) < 0.02, "got " + ratio);
});

test("verdict thresholds follow WCAG 2.x", () => {
  assert.deepEqual(verdicts(4.5), {
    aaNormal: true, aaLarge: true, aaaNormal: false, aaaLarge: true,
  });
  assert.deepEqual(verdicts(3), {
    aaNormal: false, aaLarge: true, aaaNormal: false, aaaLarge: false,
  });
  assert.equal(verdicts(7).aaaNormal, true);
  assert.equal(verdicts(2.99).aaLarge, false);
});

test("invalid hex is rejected, shorthand expands", () => {
  assert.equal(parseHex("#gggggg"), null);
  assert.equal(parseHex("not a colour"), null);
  assert.equal(parseHex("#12345"), null);
  assert.equal(contrastRatio("#zzz", "#ffffff"), null);
  assert.equal(parseHex("#abc").hex, "#aabbcc");
  assert.equal(parseHex("FFFFFF").hex, "#ffffff");
});

test("luminance anchors, white is 1 and black is 0", () => {
  assert.ok(Math.abs(relativeLuminance("#ffffff") - 1) < 0.0001);
  assert.equal(relativeLuminance("#000000"), 0);
});

test("simulation changes red under protanopia, grey stays grey", () => {
  const simulated = simulateColourVision("#ff0000", "protanopia");
  assert.notEqual(simulated, "#ff0000");
  const grey = simulateColourVision("#808080", "achromatopsia");
  const parsed = parseHex(grey);
  assert.equal(parsed.r, parsed.g);
  assert.equal(parsed.g, parsed.b);
  assert.ok(Math.abs(parsed.r - 0x80) <= 1);
  assert.equal(simulateColourVision("#ff0000", "unknown-type"), null);
});

test("fix reaches AA normal and stays in the same hue family", () => {
  const fix = nearestPassingFix("#e05252", "#ffffff", 4.5);
  assert.ok(fix, "a fix exists");
  assert.ok(fix.ratio >= 4.5, "ratio " + fix.ratio);
  assert.ok(contrastRatio(fix.hex, "#ffffff") >= 4.5);
  const before = hexToHsl("#e05252").h;
  const after = hexToHsl(fix.hex).h;
  assert.ok(Math.abs(before - after) < 5, before + " vs " + after);
  const already = nearestPassingFix("#000000", "#ffffff", 4.5);
  assert.equal(already.changed, false);
});

test("summary counts ordered pairs, worst and best", () => {
  const summary = paletteSummary([
    { name: "Ink", hex: "#000000" },
    { name: "Paper", hex: "#ffffff" },
    { name: "Mid grey", hex: "#808080" },
  ]);
  assert.equal(summary.totalPairs, 6);
  assert.equal(summary.aaNormalPass, 4);
  assert.ok(Math.abs(summary.best.ratio - 21) < 0.01);
  assert.ok(summary.worst.ratio < summary.best.ratio);
});

test("css variables use slugged names and valid hex only", () => {
  const css = cssVariables([
    { name: "Brand Blue!", hex: "#0055cc" },
    { name: "Broken", hex: "nope" },
  ]);
  assert.match(css, /--brand-blue: #0055cc;/);
  assert.doesNotMatch(css, /broken/);
});

test("hsl round trip keeps the colour", () => {
  const hsl = hexToHsl("#336699");
  assert.equal(hslToHex(hsl.h, hsl.s, hsl.l), "#336699");
});

import {
  parseRgb,
  parseColour,
  rgbToHex,
  clampInput,
  MAX_INPUT,
} from "../assets/logic.js";

test("rgb() input parses, invalid rgb is rejected not guessed", () => {
  assert.equal(parseRgb("rgb(0, 85, 204)").hex, "#0055cc");
  assert.equal(parseRgb("RGB(255,255,255)").hex, "#ffffff");
  assert.equal(parseColour("rgb(17, 17, 17)").hex, "#111111");
  assert.equal(parseColour("#0055cc").hex, "#0055cc");
  for (const bad of [
    "rgb(256, 0, 0)", "rgb(-1, 0, 0)", "rgb(1.5, 0, 0)",
    "rgb(100%, 0%, 0%)", "rgba(0, 0, 0, 0.5)", "rgb(a, b, c)",
    "rgb(0, 0)", "rgb(0, 0, 0, 0)", "rgb()",
    "#1234", "#12345678", "#", "", "   ", null, undefined, 42,
  ]) {
    assert.equal(parseColour(bad), null, JSON.stringify(bad));
  }
});

test("channel extremes 0 and 255 are exact", () => {
  assert.equal(rgbToHex(0, 0, 0), "#000000");
  assert.equal(rgbToHex(255, 255, 255), "#ffffff");
  assert.equal(parseRgb("rgb(0, 255, 0)").hex, "#00ff00");
  assert.equal(relativeLuminance({ r: 0, g: 0, b: 0 }), 0);
  assert.ok(Math.abs(relativeLuminance({ r: 255, g: 255, b: 255 }) - 1) < 0.0001);
  assert.equal(contrastRatio("#000000", "#000000"), 1);
  assert.equal(contrastRatio("#ffffff", "#ffffff"), 1);
  assert.equal(contrastRatio("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(contrastRatio("rgb(0, 0, 0)", "rgb(255, 255, 255)").toFixed(2), "21.00");
});

test("large numbers clamp to 1,000,000 first, then real ranges apply", () => {
  assert.equal(MAX_INPUT, 1000000);
  assert.deepEqual(clampInput(10000000), { value: 1000000, clamped: true });
  assert.deepEqual(clampInput(-5), { value: 0, clamped: true });
  assert.deepEqual(clampInput(9), { value: 9, clamped: false });
  assert.deepEqual(clampInput(Infinity), { value: 0, clamped: true });
  // A clamped channel is still out of 0..255, so rgb() rejects it
  // instead of wrapping 10,000,000 into a different colour.
  assert.equal(parseRgb("rgb(10000000, 0, 0)"), null);
  // Direct channel maths clamps to the channel range and never NaNs.
  assert.equal(rgbToHex(10000000, -10000000, NaN), "#ff0000");
  assert.equal(rgbToHex(Infinity, -Infinity, undefined), "#000000");
  assert.match(hslToHex(10000000, 10000000, 10000000), /^#[0-9a-f]{6}$/);
  assert.match(hslToHex(NaN, NaN, NaN), /^#[0-9a-f]{6}$/);
  assert.equal(relativeLuminance({ r: NaN, g: 0, b: 0 }), null);
  assert.equal(nearestPassingFix("#000000", "#ffffff", 10000000), null);
  assert.equal(nearestPassingFix("#000000", "#ffffff", NaN), null);
  assert.equal(verdicts(Infinity), null);
  assert.equal(verdicts(NaN), null);
});

test("identical distinct colours ratio 1, summary caps huge palettes", () => {
  const summary = paletteSummary([
    { name: "A", hex: "#336699" },
    { name: "B", hex: "rgb(51, 102, 153)" },
  ]);
  assert.equal(summary.worst.ratio, 1);
  const huge = paletteSummary(Array.from({ length: 1000 }, () => ({ name: "X", hex: "#000000" })));
  assert.equal(huge.colourCount, 6);
  assert.equal(huge.truncated, true);
  assert.equal(huge.totalPairs, 30);
});

test("duplicate css variable names are disambiguated", () => {
  const css = cssVariables([
    { name: "Brand", hex: "#0055cc" },
    { name: "Brand", hex: "#111111" },
    { name: "Brand!", hex: "rgb(255, 255, 255)" },
  ]);
  assert.match(css, /--brand: #0055cc;/);
  assert.match(css, /--brand-2: #111111;/);
  assert.match(css, /--brand-3: #ffffff;/);
});
