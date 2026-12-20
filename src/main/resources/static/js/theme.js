// IncidentIQ | src/main/resources/static/js/theme.js
// Load once in <head> before the stylesheets, without async or defer.
// <script src="/js/theme.js"></script>
// <link rel="stylesheet" href="/css/common.css">
// Use <body class="iq"> and this button in the toolbar:
// <button type="button" class="tool" data-theme-toggle aria-label="Change theme"></button>
// No inline onclick handler is needed. The button's contents are the icon.
// Optional: <button type="button" data-theme-system>Use device theme</button>

(() => {
    "use strict";

    const key = "incidentIQ.theme";
    const root = document.documentElement;
    const device = window.matchMedia("(prefers-color-scheme: dark)");
    const toggleSelector = "button[data-theme-toggle], button#themeToggle, button#theme";

    function normalize(value) {
        return value === "dark" || value === "light" ? value : "system";
    }

    function readPreference() {
        try {
            return normalize(localStorage.getItem(key));
        } catch {
            return "system";
        }
    }

    let preference = readPreference();

    function currentTheme() {
        if (preference !== "system") return preference;
        return device.matches ? "dark" : "light";
    }

    // Apply the palette immediately, even before the toolbar exists.
    function applyPalette() {
        const theme = currentTheme();
        root.dataset.theme = theme;
        root.style.colorScheme = theme;
    }

    applyPalette();

    // Fixed SVG paths for sun and moon. No external icon package required.
    function makeIcon(isDark) {
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("class", "icon");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");

        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", isDark
            ? "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5"
            : "M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z");
        svg.append(path);
        return svg;
    }

    function render() {
        applyPalette();
        const theme = root.dataset.theme;
        const isDark = theme === "dark";

        // Keep legacy body selectors in sync when a page uses them.
        if (document.body) {
            document.body.classList.toggle("dark", isDark);
            document.body.dataset.theme = theme;
        }

        const label = isDark ? "Switch to light mode" : "Switch to dark mode";
        document.querySelectorAll(toggleSelector).forEach(button => {
            button.type = "button";
            button.title = label;
            button.setAttribute("aria-label", label);
            button.replaceChildren(makeIcon(isDark));
        });

        document.querySelectorAll("button[data-theme-system]").forEach(button => {
            button.type = "button";
            button.setAttribute("aria-pressed", String(preference === "system"));
        });

        // Charts can listen for this event to redraw with the new CSS colors.
        window.dispatchEvent(new CustomEvent("incidentiq:themechange", {
            detail: { theme, preference }
        }));
    }

    function choose(value) {
        preference = normalize(value);
        try {
            if (preference === "system") {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, preference);
            }
        } catch {
            // Storage may be disabled. Still apply the choice on this page.
        }
        render();
    }

    document.addEventListener("click", event => {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest("button");
        if (!button || button.disabled) return;

        if (button.matches(toggleSelector)) {
            event.preventDefault();
            choose(currentTheme() === "dark" ? "light" : "dark");
        } else if (button.hasAttribute("data-theme-system")) {
            event.preventDefault();
            choose("system");
        }
    });

    device.addEventListener("change", () => {
        if (preference === "system") render();
    });

    // Sync other tabs, including a reset to device preference.
    window.addEventListener("storage", event => {
        if (event.key !== key && event.key !== null) return;
        preference = readPreference();
        render();
    });

    window.addEventListener("pageshow", event => {
        if (event.persisted) {
            preference = readPreference();
            render();
        }
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", render, { once: true });
    } else {
        render();
    }
})();