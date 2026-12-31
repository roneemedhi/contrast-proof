// Contrast Proof pure logic: WCAG 2.x contrast maths, colour-vision
// simulation approximations, and a lightness-based fix search.
//
// Numeric range policy: every numeric input is first clamped to
// 0..1,000,000 (MAX_INPUT) so absurd values such as 10,000,000 or
// Infinity can never wrap round, overflow, or produce NaN colours.
// Colour channels are then checked against their real 0..255 range:
// a clamped-but-still-too-large channel is rejected, not silently
// turned into a different colour. The UI explains this where it bites.
export const MAX_INPUT = 1000000;

export function clampInput(value, min = 0, max = MAX_INPUT) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return { value: min, clamped: true };
  if (n > max) return { value: max, clamped: true };
  if (n < min) return { value: min, clamped: true };
  return { value: n, clamped: false };
}

function clampChannel(v) {
  return Math.max(0, Math.min(255, Math.round(clampInput(v).value)));
}

export function parseHex(input) {
  if (typeof input !== "string") return null;
  if (input.length > 32) return null;
  let s = input.trim().toLowerCase();
  if (s.startsWith("#")) s = s.slice(1);
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/.test(s)) return null;
  return {
    r: parseInt(s.slice(0, 2), 16),
    g: parseInt(s.slice(2, 4), 16),
    b: parseInt(s.slice(4, 6), 16),
    hex: "#" + s,
  };
}

export function rgbToHex(r, g, b) {
  // Channels clamp to 0..255 (after the 0..1,000,000 guard above);
  // NaN and Infinity become 0 rather than "#NaNNaNNaN".
  const part = (v) => clampChannel(v).toString(16).padStart(2, "0");
  return "#" + part(r) + part(g) + part(b);
}

// rgb(0, 85, 204) with integer channels 0..255. Percentages, decimals,
// negatives, alpha and out-of-range channels are rejected, so the user
// fixes the value instead of the tool guessing a different colour.
export function parseRgb(input) {
  if (typeof input !== "string") return null;
  const m = input.trim().toLowerCase()
    .match(/^rgb\(\s*([^,\s]+)\s*,\s*([^,\s]+)\s*,\s*([^,\s]+)\s*\)$/);
  if (!m) return null;
  const channels = [];
  for (const part of m.slice(1)) {
    if (!/^\d+$/.test(part)) return null;
    // Clamp to 0..1,000,000 first, then enforce the real channel range.
    const value = clampInput(Number(part)).value;
    if (value > 255) return null;
    channels.push(value);
  }
  const [r, g, b] = channels;
  return { r, g, b, hex: rgbToHex(r, g, b) };
}

// Accepts hex (#0055cc, #05c, 0055cc) or rgb(0, 85, 204).
export function parseColour(input) {
  return parseHex(input) || parseRgb(input);
}

function channelLuminance(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(colour) {
  const rgb = typeof colour === "string" ? parseColour(colour) : colour;
  if (!rgb || ![rgb.r, rgb.g, rgb.b].every((v) => typeof v === "number" && Number.isFinite(v))) {
    return null;
  }
  // Object inputs clamp channel by channel to 0..255, so the extremes
  // stay exact: {0,0,0} is luminance 0 and {255,255,255} is 1.
  return (
    0.2126 * channelLuminance(clampChannel(rgb.r)) +
    0.7152 * channelLuminance(clampChannel(rgb.g)) +
    0.0722 * channelLuminance(clampChannel(rgb.b))
  );
}

export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  if (la === null || lb === null) return null;
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

export function verdicts(ratio) {
  if (typeof ratio !== "number" || !Number.isFinite(ratio)) return null;
  return {
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}

export function hexToHsl(input) {
  const rgb = parseHex(input);
  if (!rgb) return null;
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

export function hslToHex(h, s, l) {
  // Hue is clamped to -1,000,000..1,000,000 before wrapping, and
  // non-finite hue, saturation or lightness fall back to 0.
  const safeHue = Number.isFinite(h) ? clampInput(h, -MAX_INPUT, MAX_INPUT).value : 0;
  const hue = ((safeHue % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, clampInput(s).value));
  const light = Math.max(0, Math.min(1, clampInput(l).value));
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0, g = 0, b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

// Standard simulation matrices, applied in sRGB space. These are
// approximations for design checking, not a clinical model.
const SIMULATION_MATRICES = {
  protanopia: [
    [0.567, 0.433, 0],
    [0.558, 0.442, 0],
    [0, 0.242, 0.758],
  ],
  deuteranopia: [
    [0.625, 0.375, 0],
    [0.7, 0.3, 0],
    [0, 0.3, 0.7],
  ],
  tritanopia: [
    [0.95, 0.05, 0],
    [0, 0.433, 0.567],
    [0, 0.475, 0.525],
  ],
  achromatopsia: [
    [0.299, 0.587, 0.114],
    [0.299, 0.587, 0.114],
    [0.299, 0.587, 0.114],
  ],
};

export const SIMULATION_TYPES = Object.keys(SIMULATION_MATRICES);

export function simulateColourVision(hex, type) {
  const rgb = parseHex(hex);
  const matrix = SIMULATION_MATRICES[type];
  if (!rgb || !matrix) return null;
  const out = matrix.map(
    (row) => row[0] * rgb.r + row[1] * rgb.g + row[2] * rgb.b,
  );
  return rgbToHex(out[0], out[1], out[2]);
}

// Nearest foreground that passes the target ratio on the given background,
// keeping hue and saturation and moving lightness as little as possible.
export function nearestPassingFix(foregroundHex, backgroundHex, target = 4.5) {
  const fg = parseColour(foregroundHex);
  const bg = parseColour(backgroundHex);
  if (!fg || !bg) return null;
  // A target above 21 to 1 is impossible in WCAG maths, however large
  // the number typed, and a non-finite target is not a target at all.
  if (typeof target !== "number" || !Number.isFinite(target)) return null;
  target = clampInput(target).value;
  if (target > 21) return null;
  const current = contrastRatio(fg.hex, bg.hex);
  if (current >= target) {
    return { hex: fg.hex, ratio: current, changed: false };
  }
  const hsl = hexToHsl(fg.hex);
  let best = null;
  for (let step = 1; step <= 1000; step += 1) {
    const delta = step / 1000;
    for (const l of [hsl.l - delta, hsl.l + delta]) {
      if (l < 0 || l > 1) continue;
      const candidate = hslToHex(hsl.h, hsl.s, l);
      const ratio = contrastRatio(candidate, bg.hex);
      if (ratio >= target) {
        if (!best || delta < best.delta) {
          best = { hex: candidate, ratio, changed: true, delta };
        }
      }
    }
    if (best) break;
  }
  if (!best) return null;
  return { hex: best.hex, ratio: best.ratio, changed: true };
}

export function paletteSummary(colours) {
  // The product checks two to six colours. Capping the input here keeps
  // a huge array from turning into a quadratic pair explosion.
  const input = Array.isArray(colours) ? colours.slice(0, 6) : [];
  const valid = input
    .map((c) => {
      const hex = typeof c === "string" ? c : c && c.hex;
      const parsed = parseColour(hex || "");
      if (!parsed) return null;
      return { name: (c && c.name) || parsed.hex, hex: parsed.hex };
    })
    .filter(Boolean);
  let totalPairs = 0;
  let aaNormalPass = 0;
  let worst = null;
  let best = null;
  for (const fg of valid) {
    for (const bg of valid) {
      if (fg === bg) continue;
      const ratio = contrastRatio(fg.hex, bg.hex);
      totalPairs += 1;
      if (ratio >= 4.5) aaNormalPass += 1;
      const pair = { foreground: fg, background: bg, ratio };
      if (!worst || ratio < worst.ratio) worst = pair;
      if (!best || ratio > best.ratio) best = pair;
    }
  }
  return {
    totalPairs, aaNormalPass, worst, best,
    colourCount: valid.length,
    truncated: Array.isArray(colours) && colours.length > 6,
  };
}

export function cssVariables(colours) {
  const seen = new Map();
  const lines = (Array.isArray(colours) ? colours.slice(0, 6) : [])
    .map((c, i) => {
      const parsed = parseColour((c && c.hex) || "");
      if (!parsed) return null;
      let slug =
        String((c && c.name) || "colour-" + (i + 1)).slice(0, 40)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || "colour-" + (i + 1);
      // Duplicate names get -2, -3, ... so no variable silently wins.
      const count = (seen.get(slug) || 0) + 1;
      seen.set(slug, count);
      if (count > 1) slug = slug + "-" + count;
      return "  --" + slug + ": " + parsed.hex + ";";
    })
    .filter(Boolean);
  return ":root {\n" + lines.join("\n") + "\n}\n";
}
