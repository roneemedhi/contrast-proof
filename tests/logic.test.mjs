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
