import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrastRatio } from "../assets/logic.js";

// This is a contrast checker, so its own themes are proved with its own
// maths: every text token pair in both themes must clear WCAG AA normal
// text (4.5 to 1), and focus rings must clear the 3 to 1 UI minimum.
const css = readFileSync(new URL("../assets/styles.css", import.meta.url), "utf8");

function tokens(selector) {
  const block = css.match(new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}"));
  assert.ok(block, "token block found: " + selector);
  const out = {};
  for (const m of block[1].matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/gi)) {
    out[m[1]] = m[2].toLowerCase();
  }
  return out;
}

const themes = {
  light: tokens(':root, :root[data-theme="light"]'),
  dark: tokens(':root[data-theme="dark"]'),
};

const TEXT_PAIRS = [
  ["--text-primary", "--bg-primary", "body text"],
  ["--text-primary", "--bg-surface", "card text"],
  ["--text-secondary", "--bg-primary", "secondary text"],
  ["--text-secondary", "--bg-surface", "secondary card text"],
  ["--text-secondary", "--bg-muted", "disabled button text"],
  ["--btn-text", "--btn-bg", "button"],
  ["--btn-hover-text", "--btn-hover-bg", "button hover"],
  ["--btn-dark-text", "--btn-dark-bg", "dark button"],
  ["--badge-pass-text", "--badge-pass-bg", "pass badge"],
  ["--badge-fail-text", "--badge-fail-bg", "fail badge"],
  ["--error", "--bg-surface", "field error"],
  ["--placeholder", "--bg-primary", "input placeholder"],
  ["--accent-primary", "--bg-primary", "accent text"],
  ["--enquiry-text", "--enquiry-bg", "enquiry panel"],
  ["--enquiry-btn-text", "--enquiry-btn-bg", "enquiry button"],
];

for (const [name, t] of Object.entries(themes)) {
  test(name + " theme text pairs all clear WCAG AA (4.5 to 1)", () => {
    for (const [fg, bg, label] of TEXT_PAIRS) {
      const ratio = contrastRatio(t[fg], t[bg]);
      assert.ok(ratio >= 4.5, `${name} ${label}: ${t[fg]} on ${t[bg]} is ${ratio.toFixed(2)} to 1`);
    }
  });

  test(name + " theme focus ring and borders clear 3 to 1 UI minimum", () => {
    for (const bg of ["--bg-primary", "--bg-surface"]) {
      const ratio = contrastRatio(t["--focus-ring"], t[bg]);
      assert.ok(ratio >= 3, `${name} focus on ${bg} is ${ratio.toFixed(2)} to 1`);
    }
    const border = contrastRatio(t["--border-strong"], t["--bg-primary"]);
    assert.ok(border >= 3, `${name} strong border is ${border.toFixed(2)} to 1`);
  });
}

test("headline ratios quoted on the page are the real ratios", () => {
  assert.equal(contrastRatio(themes.light["--text-primary"], themes.light["--bg-primary"]).toFixed(2), "18.88");
  assert.equal(contrastRatio(themes.dark["--text-primary"], themes.dark["--bg-primary"]).toFixed(2), "17.40");
});

test("swatch labels always pass: black or white on any colour clears AA", () => {
  // readableTextOn picks whichever of black/white contrasts more. The
  // worst case for that choice is sqrt(21), about 4.58 to 1, so it can
  // never fall below AA normal text. Sampled across the colour cube.
  for (const r of [0, 51, 102, 153, 204, 255]) {
    for (const g of [0, 51, 102, 153, 204, 255]) {
      for (const b of [0, 51, 102, 153, 204, 255]) {
        const hex = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
        const best = Math.max(contrastRatio("#000000", hex), contrastRatio("#ffffff", hex));
        assert.ok(best >= 4.5, hex + " best label ratio " + best.toFixed(2));
      }
    }
  }
});
