import {
  parseColour,
  contrastRatio,
  verdicts,
  simulateColourVision,
  nearestPassingFix,
  paletteSummary,
  cssVariables,
} from "./logic.js";

const STORAGE_KEY = "contrast-proof-palette-v1";
const MAX_COLOURS = 6;
const MIN_COLOURS = 2;

const DEFAULT_PALETTE = [
  { name: "Ink", hex: "#111111" },
  { name: "Paper", hex: "#ffffff" },
  { name: "Signal red", hex: "#d92b1f" },
  { name: "Brand blue", hex: "#0055cc" },
];
const PASSING_PALETTE = [
  { name: "Black", hex: "#000000" },
  { name: "White", hex: "#ffffff" },
  { name: "Mid grey", hex: "#767676" },
];
const TRICKY_PALETTE = [
  { name: "Coral", hex: "#ff7a59" },
  { name: "Pale yellow", hex: "#ffe08a" },
  { name: "Sky", hex: "#7ec8e3" },
  { name: "Lilac", hex: "#c3a6e8" },
];
const VISION_TYPES = [
  ["protanopia", "Protanopia simulation, red-blind"],
  ["deuteranopia", "Deuteranopia simulation, green-blind"],
  ["tritanopia", "Tritanopia simulation, blue-blind"],
  ["achromatopsia", "Achromatopsia simulation, no colour"],
];

let palette = loadPalette();

function loadPalette() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= MIN_COLOURS) {
        return parsed.slice(0, MAX_COLOURS).map((c) => ({
          name: String(c.name || "Colour").slice(0, 40),
          hex: String(c.hex || "#000000").slice(0, 32),
        }));
      }
    }
  } catch (error) {
    // Storage can be unavailable, the default palette still works.
  }
  return DEFAULT_PALETTE.map((c) => ({ ...c }));
}

function savePalette() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(palette));
  } catch (error) {
    // Non-fatal, the tool keeps working for this session.
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function readableTextOn(hex) {
  const onBlack = contrastRatio("#000000", hex) || 0;
  const onWhite = contrastRatio("#ffffff", hex) || 0;
  return onBlack >= onWhite ? "#000000" : "#ffffff";
}

function validColours() {
  return palette
    .map((colour, index) => {
      const parsed = parseColour(colour.hex);
      return parsed ? { name: colour.name, hex: parsed.hex, index } : null;
    })
    .filter(Boolean);
}

async function copyText(text, statusNode, message) {
  try {
    await navigator.clipboard.writeText(text);
    statusNode.textContent = message;
  } catch (error) {
    statusNode.textContent = "Copy was blocked by the browser. Here it is to copy by hand: " + text;
  }
}

/* Palette editor, rebuilt only on structural changes so typing keeps focus. */
function renderEditor() {
  const list = document.getElementById("palette-list");
  list.replaceChildren();
  palette.forEach((colour, index) => {
    const parsed = parseColour(colour.hex);
    const card = el("div", "colour-card");
    card.dataset.index = String(index);

    const swatch = el("div", "card-swatch");
    swatch.style.background = parsed ? parsed.hex : "#ffffff";
    card.append(swatch);

    const body = el("div", "card-body");

    const nameField = el("div", "field");
    const nameId = "colour-name-" + index;
    const nameLabel = el("label", "", "Colour name");
    nameLabel.htmlFor = nameId;
    const nameInput = el("input");
    nameInput.type = "text";
    nameInput.id = nameId;
    nameInput.value = colour.name;
    nameInput.maxLength = 40;
    nameInput.addEventListener("input", () => {
      palette[index].name = nameInput.value;
      savePalette();
      renderResults();
    });
    nameField.append(nameLabel, nameInput);

    const hexRow = el("div", "hex-row");
    const hexField = el("div", "field");
    const hexId = "colour-hex-" + index;
    const hexLabel = el("label", "", "Hex or rgb value");
    hexLabel.htmlFor = hexId;
    const hexInput = el("input");
    hexInput.type = "text";
    hexInput.id = hexId;
    hexInput.value = colour.hex;
    hexInput.spellcheck = false;
    hexInput.placeholder = "#0055cc or rgb(0, 85, 204)";
    hexInput.maxLength = 32;
    hexInput.autocomplete = "off";
    hexInput.setAttribute("aria-describedby", "colour-error-" + index);
    const error = el("p", "field-error");
    error.id = "colour-error-" + index;
    error.hidden = Boolean(parsed);
    if (!parsed) error.textContent = "That is not a valid colour. Try #0055cc or rgb(0, 85, 204), with channels from 0 to 255. Numbers above 1,000,000 are clamped to 1,000,000 first, then rejected, so a huge value never wraps into a different colour.";
    hexInput.setAttribute("aria-invalid", parsed ? "false" : "true");

    const picker = el("input");
    picker.type = "color";
    picker.value = parsed ? parsed.hex : "#000000";
    picker.setAttribute("aria-label", "Pick " + (colour.name || "colour") + " with the colour picker");

    hexInput.addEventListener("input", () => {
      palette[index].hex = hexInput.value;
      const now = parseColour(hexInput.value);
      error.hidden = Boolean(now);
      if (!now) error.textContent = "That is not a valid colour. Try #0055cc or rgb(0, 85, 204), with channels from 0 to 255. Numbers above 1,000,000 are clamped to 1,000,000 first, then rejected, so a huge value never wraps into a different colour.";
      hexInput.setAttribute("aria-invalid", now ? "false" : "true");
      if (now) {
        picker.value = now.hex;
        swatch.style.background = now.hex;
      }
      savePalette();
      renderResults();
    });
    picker.addEventListener("input", () => {
      palette[index].hex = picker.value;
      hexInput.value = picker.value;
      error.hidden = true;
      hexInput.setAttribute("aria-invalid", "false");
      swatch.style.background = picker.value;
      savePalette();
      renderResults();
    });

    hexField.append(hexLabel, hexInput, error);
    hexRow.append(hexField, picker);

    const remove = el("button", "btn btn-quiet", "Remove colour");
    remove.type = "button";
    remove.disabled = palette.length <= MIN_COLOURS;
    remove.addEventListener("click", () => {
      if (palette.length <= MIN_COLOURS) return;
      palette.splice(index, 1);
      savePalette();
      renderEditor();
      renderResults();
      setPaletteStatus("Colour removed. The palette now has " + palette.length + " colours.");
    });

    body.append(nameField, hexRow, remove);
    card.append(body);
    list.append(card);
  });
  document.getElementById("add-colour").disabled = palette.length >= MAX_COLOURS;
}

function setPaletteStatus(message) {
  document.getElementById("palette-status").textContent = message;
}

function renderSwatchWall(colours) {
  const wall = document.getElementById("swatch-wall");
  wall.replaceChildren();
  colours.forEach((colour) => {
    const block = el("button", "swatch-block");
    block.type = "button";
    block.style.background = colour.hex;
    block.style.color = readableTextOn(colour.hex);
    block.append(
      el("span", "sw-name", colour.name || "Colour"),
      el("span", "sw-hex", colour.hex),
      el("span", "sw-copy", "Copy hex"),
    );
    block.addEventListener("click", () => {
      copyText(colour.hex, document.getElementById("palette-status"),
        "Copied " + colour.hex + " for " + (colour.name || "colour") + ".");
    });
    wall.append(block);
  });
}

function badge(label, pass) {
  return el("span", "badge " + (pass ? "pass" : "fail"), label + " " + (pass ? "pass" : "fail"));
}

function badgeRow(ratio) {
  const v = verdicts(ratio);
  const row = el("div", "badges");
  row.append(
    badge("AA normal", v.aaNormal),
    badge("AA large", v.aaLarge),
    badge("AAA normal", v.aaaNormal),
    badge("AAA large", v.aaaLarge),
  );
  return row;
}

function renderSummary(colours) {
  const box = document.getElementById("summary");
  box.replaceChildren();
  const summary = paletteSummary(colours);

  const passCard = el("div", "summary-card");
  passCard.append(el("h3", "", "Pairs passing AA normal"));
  passCard.append(el("p", "big", summary.aaNormalPass + " of " + summary.totalPairs));
  passCard.append(el("p", "", summary.totalPairs
    ? "Ordered text and background pairs at 4.5 to 1 or better, out of every pair in the palette."
    : "Add two valid colours to see pair results."));
  box.append(passCard);

  [["Best pair", summary.best], ["Worst pair", summary.worst]].forEach(([title, pair]) => {
    const card = el("div", "summary-card");
    card.append(el("h3", "", title));
    if (pair) {
      card.append(el("p", "big", pair.ratio.toFixed(2) + " to 1"));
      const mini = el("div", "mini-pair");
      const fgSpan = el("span", "", "Aa");
      fgSpan.style.background = pair.background.hex;
      fgSpan.style.color = pair.foreground.hex;
      const bgSpan = el("span", "", pair.background.hex);
      bgSpan.style.background = pair.background.hex;
      bgSpan.style.color = readableTextOn(pair.background.hex);
      mini.append(fgSpan, bgSpan);
      card.append(mini);
      card.append(el("p", "", (pair.foreground.name || pair.foreground.hex) + " text on " +
        (pair.background.name || pair.background.hex) + "."));
    } else {
      card.append(el("p", "", "No valid pairs yet."));
    }
    box.append(card);
  });
}

function headCell(colour, scope) {
  const th = el("th");
  th.scope = scope;
  const swatch = el("span", "head-swatch");
  swatch.style.background = colour.hex;
  th.append(swatch, el("span", "head-name", colour.name || "Colour"),
    document.createElement("br"), el("span", "head-hex", colour.hex));
  return th;
}

function renderMatrix(colours) {
  const table = document.getElementById("matrix");
  table.replaceChildren();
  const caption = el("caption", "", "Contrast ratio for text in the row colour on the column colour.");
  caption.style.textAlign = "left";
  caption.style.padding = "0.7rem";
  caption.style.fontWeight = "700";
  table.append(caption);

  const thead = el("thead");
  const headRow = el("tr");
  headRow.append(el("th", "", "Text on background"));
  colours.forEach((colour) => headRow.append(headCell(colour, "col")));
  thead.append(headRow);
  table.append(thead);

  const tbody = el("tbody");
  colours.forEach((fg) => {
    const row = el("tr");
    row.append(headCell(fg, "row"));
    colours.forEach((bg) => {
      const cell = el("td");
      if (fg.index === bg.index) {
        cell.append(el("p", "cell-same", "Same colour"));
      } else {
        const ratio = contrastRatio(fg.hex, bg.hex);
        const sample = el("div", "cell-sample", "Aa");
        sample.style.background = bg.hex;
        sample.style.color = fg.hex;
        cell.append(sample, el("span", "cell-ratio", ratio.toFixed(2) + " to 1"), badgeRow(ratio));
      }
      row.append(cell);
    });
    tbody.append(row);
  });
  table.append(tbody);

  const cards = document.getElementById("pair-cards");
  cards.replaceChildren();
  colours.forEach((fg) => {
    colours.forEach((bg) => {
      if (fg.index === bg.index) return;
      const ratio = contrastRatio(fg.hex, bg.hex);
      const card = el("div", "pair-card");
      card.append(el("h3", "", (fg.name || fg.hex) + " text on " + (bg.name || bg.hex)));
      const sample = el("div", "cell-sample", "Aa");
      sample.style.background = bg.hex;
      sample.style.color = fg.hex;
      card.append(sample, el("span", "cell-ratio", ratio.toFixed(2) + " to 1"), badgeRow(ratio));
      cards.append(card);
    });
  });
}

function renderFixes(colours) {
  const list = document.getElementById("fix-list");
  list.replaceChildren();
  const status = document.getElementById("fix-status");
  let failures = 0;
  colours.forEach((fg) => {
    colours.forEach((bg) => {
      if (fg.index === bg.index) return;
      const ratio = contrastRatio(fg.hex, bg.hex);
      if (ratio >= 4.5) return;
      failures += 1;
      const fix = nearestPassingFix(fg.hex, bg.hex, 4.5);
      const card = el("div", "fix-card");
      const heading = el("div");
      heading.append(el("h3", "", (fg.name || fg.hex) + " on " + (bg.name || bg.hex)));
      heading.append(el("p", "", "Now " + ratio.toFixed(2) + " to 1, below AA normal at 4.5 to 1."));
      card.append(heading);

      const flow = el("div", "fix-flow");
      const before = el("span", "fix-swatch", "Aa " + fg.hex);
      before.style.background = bg.hex;
      before.style.color = fg.hex;
      flow.append(before, el("span", "fix-arrow", "→"));
      if (fix) {
        const after = el("span", "fix-swatch", "Aa " + fix.hex);
        after.style.background = bg.hex;
        after.style.color = fix.hex;
        flow.append(after, el("span", "", fix.ratio.toFixed(2) + " to 1, passes AA normal"));
      } else {
        flow.append(el("span", "", "No lightness-only fix reaches 4.5 to 1 on this background."));
      }
      card.append(flow);

      const actions = el("div", "fix-actions");
      if (fix) {
        const copy = el("button", "btn", "Copy fix hex");
        copy.type = "button";
        copy.addEventListener("click", () => {
          copyText(fix.hex, status, "Copied fix " + fix.hex + ".");
        });
        const apply = el("button", "btn btn-dark", "Apply to " + (fg.name || "colour"));
        apply.type = "button";
        apply.addEventListener("click", () => {
          palette[fg.index].hex = fix.hex;
          savePalette();
          renderEditor();
          renderResults();
          status.textContent = "Applied " + fix.hex + " to " + (fg.name || "the colour") +
            ". The matrix and fixes have been recalculated.";
        });
        actions.append(copy, apply);
      }
      card.append(actions);
      list.append(card);
    });
  });
  if (failures === 0) {
    list.append(el("p", "fix-none", colours.length >= 2
      ? "Every pair already passes AA normal. Nothing to fix."
      : "Add two valid colours and any failing pairs will appear here with a fix."));
  }
}

function renderVision(colours) {
  const box = document.getElementById("vision");
  box.replaceChildren();
  VISION_TYPES.forEach(([type, label]) => {
    const row = el("div", "vision-row");
    row.append(el("h3", "", label));
    const swatches = el("div", "vision-swatches");
    colours.forEach((colour) => {
      const simulated = simulateColourVision(colour.hex, type);
      const swatch = el("div", "vision-swatch");
      swatch.style.background = simulated;
      swatch.style.color = readableTextOn(simulated);
      swatch.append(el("span", "v-name", colour.name || "Colour"),
        el("span", "v-hex", simulated));
      swatches.append(swatch);
    });
    row.append(swatches);
    box.append(row);
  });
}

function renderResults() {
  const colours = validColours();
  renderSwatchWall(colours);
  renderSummary(colours);
  renderMatrix(colours);
  renderFixes(colours);
  renderVision(colours);
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function paletteText() {
  const colours = validColours();
  const lines = colours.map((c) => (c.name || "Colour") + ": " + c.hex);
  return "Contrast Proof palette\n" + lines.join("\n") + "\n";
}

document.getElementById("add-colour").addEventListener("click", () => {
  if (palette.length >= MAX_COLOURS) return;
  palette.push({ name: "Colour " + (palette.length + 1), hex: "#555555" });
  savePalette();
  renderEditor();
  renderResults();
  setPaletteStatus("Colour added. The palette now has " + palette.length + " colours.");
});

function loadSample(sample, message) {
  palette = sample.map((c) => ({ ...c }));
  savePalette();
  renderEditor();
  renderResults();
  setPaletteStatus(message);
}

document.getElementById("load-passing").addEventListener("click", () => {
  loadSample(PASSING_PALETTE, "Passing palette loaded. Every pair passes AA normal, check the verdict above.");
});
document.getElementById("load-tricky").addEventListener("click", () => {
  loadSample(TRICKY_PALETTE, "Tricky palette loaded. Pretty colours, poor contrast, see the fixes below.");
});
document.getElementById("reset").addEventListener("click", () => {
  loadSample(DEFAULT_PALETTE, "Palette reset to the starting colours.");
});

document.getElementById("copy-css").addEventListener("click", () => {
  copyText(cssVariables(validColours()), document.getElementById("export-status"),
    "CSS variables copied, ready to paste into a stylesheet.");
});
document.getElementById("download-css").addEventListener("click", () => {
  download("contrast-proof-palette.css", cssVariables(validColours()), "text/css");
  document.getElementById("export-status").textContent = "Palette downloaded as a CSS file.";
});
document.getElementById("download-txt").addEventListener("click", () => {
  download("contrast-proof-palette.txt", paletteText(), "text/plain");
  document.getElementById("export-status").textContent = "Palette downloaded as a text file.";
});

/* Admin unlock, from the central check script. Hidden for visitors. */
function applyAdmin() {
  document.getElementById("admin-badge").hidden = false;
  document.getElementById("enquiry").hidden = true;
}
if (document.documentElement.classList.contains("admin-unlocked")) applyAdmin();
window.addEventListener("admin-unlocked", applyAdmin);
new MutationObserver(() => {
  if (document.documentElement.classList.contains("admin-unlocked")) applyAdmin();
}).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

renderEditor();
renderResults();
