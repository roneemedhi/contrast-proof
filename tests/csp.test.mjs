import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// Regression: the live factory CSP is script-src 'self' (plus the central
// auth host) with no 'unsafe-inline'. Any inline <script> body or inline
// event handler is silently blocked live, even though it runs in local
// file:// or no-CSP test harnesses. Theme bootstrap and app code must
// stay in external files.
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("no inline scripts or handlers (CSP script-src self)", () => {
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(m[1], /\bsrc=/, "script tag must load an external file");
    assert.equal(m[2].trim(), "", "inline script body would be blocked by CSP");
  }
  assert.doesNotMatch(html, /\son(?:click|input|change|submit|load)=/i);
  assert.ok(existsSync(new URL("../assets/theme.js", import.meta.url)), "assets/theme.js exists");
  assert.ok(existsSync(new URL("../assets/app.js", import.meta.url)), "assets/app.js exists");
  assert.ok(existsSync(new URL("../assets/logic.js", import.meta.url)), "assets/logic.js exists");
});

test("theme bootstrap is external, synchronous and before the stylesheet", () => {
  const themeAt = html.indexOf('<script src="assets/theme.js"></script>');
  const cssAt = html.indexOf('rel="stylesheet"');
  assert.ok(themeAt !== -1, "theme.js script tag present");
  assert.ok(cssAt !== -1 && themeAt < cssAt, "theme set before first paint, no flash");
  assert.doesNotMatch(html, /<script src="assets\/theme\.js"[^>]*(defer|async)/);
  assert.match(html, /id="theme"[^>]*aria-pressed=/, "toggle exposes pressed state");
});

test("footer is preserved exactly", () => {
  assert.match(
    html,
    /© Ronee Medhi · <a href="https:\/\/productbyronee\.me\/">productbyronee\.me<\/a> · <a href="https:\/\/www\.linkedin\.com\/in\/roneemedhi\/">LinkedIn<\/a>/,
  );
});
