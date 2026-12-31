# Contrast Proof

A whole-palette WCAG contrast checker that tests every text and background pair at once, simulates colour vision, and finds the nearest passing fix.

**Live Interactive Demo: [Launch App](https://contrastproof.productbyronee.me)**

**Full Executive Portfolio: [productbyronee.me](https://productbyronee.me)**

## Overview

Most contrast checkers test one text colour on one background. Real products mix a palette, and pairs nobody checked are where legibility quietly breaks. Contrast Proof takes two to six colours and checks every ordered pair against WCAG 2.x levels, so a designer, product manager, or creator can see the whole picture in one screen and fix failures without losing the hue they chose.

It does WCAG 2.x contrast maths only. It is not a full accessibility audit, and the colour-vision rows are simulations, approximations for design checking rather than a clinical model.

## Key Capabilities

- Palette editor for two to six named colours, with hex or rgb(0, 85, 204) input and a native colour picker kept in sync, and inline errors for invalid values. Channels run from 0 to 255; very large numbers are clamped to 1,000,000 before checking, then rejected with an explanation rather than wrapping into a different colour.
- Light and dark themes with a persistent toggle that respects the operating system preference on first visit. Both themes are proved against WCAG AA by the test suite using this tool's own contrast maths, light text at 18.88 to 1 and dark text at 17.40 to 1.
- Contrast matrix of every ordered pair, with the ratio to two decimals and pass or fail badges for AA normal, AA large, AAA normal, and AAA large.
- Summary of pairs passing AA normal, plus the best and worst pairs in the palette.
- Colour-vision simulation rows for protanopia, deuteranopia, tritanopia, and achromatopsia, using standard simulation matrices.
- A nearest passing fix for each failing pair, found by adjusting lightness in HSL so the hue family stays put, with copy and apply actions.
- Two sample palettes, one where every pair passes AA normal and one pretty but tricky palette that mostly fails.
- Copy CSS variables, download the palette as a .css or .txt file, and copy any hex value from the swatch wall.
- The palette persists in the browser on the same device. Nothing is sent to a server.

## Tech Stack

Plain HTML, CSS, and JavaScript with no dependencies, no build step, and no external fonts or images. Pure logic lives in `assets/logic.js` and is covered by Node tests.

## Quickstart

Open `index.html` in a browser, or serve the folder with any static file server.

Run the tests with Node:

```bash
npm test
```

## Examples

Load the passing palette to see black, white, and mid grey `#767676`, a combination where every ordered pair passes AA normal. Load the tricky palette to see coral, pale yellow, sky, and lilac fail most pairs, then use a fix card to move one colour to its nearest passing neighbour and apply it.

Copying CSS variables for the starting palette gives:

```css
:root {
  --ink: #111111;
  --paper: #ffffff;
  --signal-red: #d92b1f;
  --brand-blue: #0055cc;
}
```

## Contributing

Issues and pull requests are welcome. Please keep changes dependency-free, keep user text rendered with `textContent`, and add a test for any logic change. See `CONTRIBUTING.md`.

## Licence

MIT. See `LICENSE`.
