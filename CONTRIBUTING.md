# Contributing

Thanks for your interest in Contrast Proof.

- Keep the app dependency-free. The live bundle is `index.html`, `health.json`, and `assets/` only.
- Render user-supplied text with `textContent`, never `innerHTML`.
- Keep the contrast maths honest. WCAG 2.x ratios only, and label simulations as simulations.
- Add or update a test in `tests/logic.test.mjs` for any change to `assets/logic.js`, and run `npm test` before opening a pull request.
- Check the layout at phone, tablet, and desktop widths, with keyboard navigation and reduced motion in mind.
