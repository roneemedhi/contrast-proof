# Changelog

## Unreleased

- Light and dark themes with a persistent, system-aware toggle; both proved WCAG AA by tests using the tool's own maths. Alignment, touch targets and focus states tightened, subtle offset depth instead of 3D effects so perceived colour is never shifted.
- rgb() colour input alongside hex, with invalid hex and rgb values rejected and explained. Numeric inputs clamp to 0 to 1,000,000 before real ranges apply, so huge values never wrap into a different colour.
- External scripts only (theme bootstrap in assets/theme.js) so the live Content Security Policy cannot silently block the page, with a regression test.

## 1.0.0

- First release. Palette editor for two to six colours, full contrast matrix with AA and AAA verdicts, summary of passing pairs, colour-vision simulation, nearest passing fixes, sample palettes, CSS variable export, and palette downloads.
