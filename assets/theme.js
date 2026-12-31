/* Theme bootstrap, loaded synchronously in <head> before the stylesheet
   so the first paint is already in the right theme (no flash). External
   file only: the live CSP is script-src 'self' with no 'unsafe-inline',
   so an inline bootstrap would be silently blocked.
   Stored choice wins, otherwise the operating system preference. */
(function () {
  var stored = null;
  try {
    stored = localStorage.getItem("theme");
  } catch (error) {
    stored = null;
  }
  var theme =
    stored === "dark" || stored === "light"
      ? stored
      : window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  document.documentElement.dataset.theme = theme;

  function syncToggle() {
    var toggle = document.getElementById("theme");
    if (!toggle) return;
    var dark = document.documentElement.dataset.theme === "dark";
    toggle.setAttribute("aria-pressed", dark ? "true" : "false");
    toggle.textContent = dark ? "Light theme" : "Dark theme";
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncToggle();
    var toggle = document.getElementById("theme");
    if (!toggle) return;
    toggle.addEventListener("click", function () {
      var next =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch (error) {
        // Storage can be unavailable; the theme still applies this visit.
      }
      syncToggle();
    });
  });
})();
