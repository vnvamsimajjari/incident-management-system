// IncidentIQ | src/main/resources/static/js/sidebar.js
// Use common.css, theme.js and <body class="iq">.
// Example markup for the redesigned pages:
//
// <aside id="sidebar" aria-label="Workspace">
//   <button type="button" class="mobile" data-sidebar-close>Close menu</button>
//   <nav aria-label="Main">
//     <a href="/pages/dashboard.html">Dashboard</a>
//     <a href="/pages/incidents.html"><span data-list-title>Incidents</span></a>
//     <a href="/pages/create-incident.html">Create incident</a>
//     <a href="/pages/users.html" data-admin-only style="display:none">Users</a>
//   </nav>
// </aside>
// <main>
//   <header><button type="button" data-sidebar-toggle>Menu</button></header>
//   <section>Page content</section>
// </main>
// <script defer src="/js/auth.js"></script>
// <script defer src="/js/sidebar.js"></script>
//
// Load auth.js only once. It handles the profile and admin-only links.
// Use real href paths. No inline click handlers or separate role lookup needed.

(() => {
    "use strict";

    function initSidebar() {
        const body = document.body;
        const sidebar = document.querySelector("#sidebar, aside.sidebar, aside[data-sidebar]");
        const main = document.querySelector("main");
        const toggles = [...document.querySelectorAll("button[data-sidebar-toggle]")];

        if (!body.classList.contains("iq") || !sidebar || !main || !toggles.length) return;
        if (sidebar.dataset.sidebarReady === "true") return;
        sidebar.dataset.sidebarReady = "true";

        const mobile = window.matchMedia("(max-width: 1030px)");
        const key = "incidentIQ.sidebar.collapsed";
        let collapsed = readCollapsed();
        let drawerOpen = false;
        let opener = null;
        let lockedMain = false;

        if (!sidebar.id) sidebar.id = "sidebar";
        sidebar.tabIndex = -1;

        let backdrop = document.getElementById("backdrop");
        if (!backdrop) {
            backdrop = document.createElement("div");
            backdrop.id = "backdrop";
            body.append(backdrop);
        }
        backdrop.setAttribute("aria-hidden", "true");

        function readCollapsed() {
            try {
                return localStorage.getItem(key) === "1";
            } catch {
                return false;
            }
        }

        function saveCollapsed() {
            try {
                localStorage.setItem(key, collapsed ? "1" : "0");
            } catch {
                // Navigation still works when browser storage is blocked.
            }
        }

        function highlightPage() {
            const current = new URL(location.href);
            const links = sidebar.querySelectorAll("a[href]");
            let best = null;
            let score = -1;

            for (const link of links) {
                link.classList.remove("active");
                link.removeAttribute("aria-current");
                const href = link.getAttribute("href").trim();
                if (!href || href === "#") continue;

                let url;
                try {
                    url = new URL(href, document.baseURI);
                } catch {
                    continue;
                }
                if (url.origin !== current.origin || url.pathname !== current.pathname) continue;
                if (url.hash && url.hash !== current.hash) continue;
                if (![...url.searchParams].every(([name, value]) =>
                    current.searchParams.getAll(name).includes(value))) continue;

                // Prefer a matching filtered link over the generic page link.
                const rank = [...url.searchParams].length + Number(Boolean(url.hash));
                if (rank > score) {
                    best = link;
                    score = rank;
                }
            }

            if (best) {
                best.classList.add("active");
                best.setAttribute("aria-current", "page");
            }
        }

        function visibleControls() {
            return [...sidebar.querySelectorAll("a[href], button, input, select, [tabindex]")]
                .filter(el => el.tabIndex >= 0 && !el.matches(":disabled") &&
                    !el.closest("[inert]") && el.getClientRects().length > 0 &&
                    getComputedStyle(el).visibility === "visible");
        }

        function render() {
            const drawer = mobile.matches && drawerOpen;
            const expanded = mobile.matches ? drawer : !collapsed;
            body.classList.toggle("hideNav", !mobile.matches && collapsed);
            body.classList.toggle("showNav", drawer);
            sidebar.setAttribute("aria-hidden", String(!expanded));

            // Prevent focus and clicks behind the open mobile drawer.
            if (drawer && !main.inert) {
                main.inert = true;
                lockedMain = true;
            } else if (!drawer && lockedMain) {
                main.inert = false;
                lockedMain = false;
            }

            for (const button of toggles) {
                const label = expanded ? "Close navigation" : "Open navigation";
                button.type = "button";
                button.setAttribute("aria-controls", sidebar.id);
                button.setAttribute("aria-expanded", String(expanded));
                button.setAttribute("aria-label", label);
                button.title = label;
            }

            sidebar.querySelectorAll("[data-sidebar-close]").forEach(button => {
                button.hidden = !mobile.matches;
                if (mobile.matches) button.style.display = "inline-flex";
                else button.style.removeProperty("display");
            });
        }

        function closeDrawer(restoreFocus = true) {
            if (!drawerOpen) return;
            drawerOpen = false;
            render();
            if (restoreFocus && opener?.isConnected) opener.focus();
            opener = null;
        }

        for (const button of toggles) {
            button.addEventListener("click", () => {
                if (!mobile.matches) {
                    collapsed = !collapsed;
                    saveCollapsed();
                    render();
                } else if (drawerOpen) {
                    closeDrawer();
                } else {
                    opener = button;
                    drawerOpen = true;
                    render();
                    (visibleControls()[0] || sidebar).focus();
                }
            });
        }

        backdrop.addEventListener("click", () => closeDrawer());
        sidebar.addEventListener("click", event => {
            if (event.target.closest("[data-sidebar-close]")) {
                event.preventDefault();
                closeDrawer();
            } else if (event.target.closest("a[href]") && !event.defaultPrevented) {
                closeDrawer(false);
            }
        });

        document.addEventListener("keydown", event => {
            if (!drawerOpen || event.defaultPrevented || document.querySelector("dialog[open]")) return;
            if (event.key === "Escape") {
                event.preventDefault();
                closeDrawer();
                return;
            }
            if (event.key !== "Tab") return;

            const controls = visibleControls();
            const first = controls[0] || sidebar;
            const last = controls[controls.length - 1] || sidebar;
            const active = document.activeElement;
            if (!controls.includes(active) || active === (event.shiftKey ? first : last)) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            }
        });

        function resetLayout() {
            const hadFocus = sidebar.contains(document.activeElement);
            drawerOpen = false;
            opener = null;
            render();
            if (hadFocus && (mobile.matches || collapsed)) toggles[0].focus();
        }

        mobile.addEventListener("change", resetLayout);
        window.addEventListener("hashchange", highlightPage);
        window.addEventListener("popstate", highlightPage);
        window.addEventListener("pageshow", event => {
            if (event.persisted) {
                collapsed = readCollapsed();
                resetLayout();
                highlightPage();
            }
        });

        highlightPage();
        render();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initSidebar, { once: true });
    } else {
        initSidebar();
    }
})();