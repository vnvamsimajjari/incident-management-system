// IncidentIQ | src/main/resources/static/js/dashboard.js
// Load once after auth.js. Uses the role-filtered Spring Boot endpoints.
// Supports the existing four columns and a table.recent-six with
// ID, Title, Priority, Status, Assigned to, Created (in that order).
// Optional controls: #statusRing, [data-dashboard-refresh], [data-logout],
// [data-new-incident], [data-view-incidents] and #dashboardUpdatedAt.

(() => {
    "use strict";

    const byId = id => document.getElementById(id);
    const loginPage = "/pages/login.html";
    const listPage = "/pages/incidents.html";
    const createPage = "/pages/create-incident.html";
    const refreshMs = 30000;
    const statusColors = {
        OPEN: "var(--blue)",
        IN_PROGRESS: "var(--violet)",
        RESOLVED: "var(--teal)",
        CLOSED: "var(--sub)"
    };
    const priorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
    const countIds = [
        "totalCount", "totalBadge", "openCount", "openedToday",
        "slaCount", "slaBadge", "resolvedToday", "inProgressCount",
        "resolvedCount", "closedCount"
    ];

    let session;
    let request = null;
    let timer;
    let ring;
    let table;

    function token() {
        try {
            const value = localStorage.getItem("token")?.trim();
            return !value || value === "null" || value === "undefined" ? null : value;
        } catch {
            return null;
        }
    }

    function setText(id, value) {
        const el = byId(id);
        if (el) el.textContent = String(value);
    }

    function node(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text != null) el.textContent = String(text);
        return el;
    }

    function state(label, kind) {
        setText("dashboardState", label);
        const live = byId("dashboardState");
        if (live) live.dataset.state = kind;
    }

    function logout() {
        request?.abort();
        clearInterval(timer);
        try {
            localStorage.removeItem("token");
        } finally {
            location.replace(loginPage);
        }
    }

    function sameSession() {
        const current = token();
        if (current && current === session) return true;

        // A login or logout in another tab must also refresh auth.js.
        request?.abort();
        clearInterval(timer);
        clearDashboard("Session changed");
        if (current) location.reload();
        else location.replace(loginPage);
        return false;
    }

    async function getJson(url, signal) {
        const response = await fetch(url, {
            headers: { Authorization: "Bearer " + session, Accept: "application/json" },
            cache: "no-store",
            signal
        });

        if (!response.ok) {
            const error = new Error("Request failed");
            error.status = response.status;
            throw error;
        }
        return response.json();
    }

    function isCount(value) {
        return Number.isSafeInteger(value) && value >= 0;
    }

    function validGroup(group) {
        return group && typeof group === "object" && !Array.isArray(group)
            && Object.values(group).every(isCount);
    }

    function validateStats(stats) {
        if (!stats || ![stats.totalIncidents, stats.openedToday,
                stats.resolvedToday, stats.breachedIncidents].every(isCount)
            || !validGroup(stats.byStatus) || !validGroup(stats.byPriority)) {
            throw new Error("Incomplete dashboard statistics");
        }
    }

    // Draw a status donut from the full dashboard totals, never from page size.
    function renderRing(counts, total) {
        if (!ring) return;
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 120 120");
        svg.setAttribute("aria-hidden", "true");

        function circle(color, percent, offset) {
            const arc = document.createElementNS(ns, "circle");
            const attrs = {
                cx: 60, cy: 60, r: 52, fill: "none", stroke: color,
                "stroke-width": 13, pathLength: 100,
                "stroke-dasharray": percent + " " + (100 - percent),
                "stroke-dashoffset": -offset
            };
            for (const [key, value] of Object.entries(attrs)) {
                arc.setAttribute(key, String(value));
            }
            svg.append(arc);
        }

        circle("var(--line)", 100, 0);
        let offset = 0;
        const description = [];
        for (const [status, color] of Object.entries(statusColors)) {
            const count = counts[status] ?? 0;
            description.push(status.replaceAll("_", " ") + " " + count);
            if (!count || !total) continue;
            const percent = Math.min(100, count * 100 / total);
            const gap = percent === 100 ? 0 : Math.min(0.5, percent / 5);
            circle(color, percent - gap, offset);
            offset += percent;
        }

        const center = node("div", "center");
        const number = node("strong", "", total);
        if (total > 9999) number.style.fontSize = "16px";
        center.append(number, node("small", "", "Total"));
        ring.setAttribute("role", "img");
        ring.setAttribute("aria-label", "Total " + total + ". " + description.join(", "));
        ring.replaceChildren(svg, center);
    }

    function renderStats(stats) {
        const { totalIncidents, byStatus, byPriority, breachedIncidents,
            openedToday, resolvedToday } = stats;
        const values = {
            totalCount: totalIncidents,
            totalBadge: totalIncidents,
            openCount: byStatus.OPEN ?? 0,
            inProgressCount: byStatus.IN_PROGRESS ?? 0,
            resolvedCount: byStatus.RESOLVED ?? 0,
            closedCount: byStatus.CLOSED ?? 0,
            slaCount: breachedIncidents,
            slaBadge: breachedIncidents,
            openedToday,
            resolvedToday
        };
        Object.entries(values).forEach(([id, value]) => setText(id, value));

        document.querySelectorAll(".metric").forEach(metric => {
            const { status, priority } = metric.dataset;
            const count = (status ? byStatus[status] : byPriority[priority]) ?? 0;
            const number = metric.querySelector(".metric-count");
            const fill = metric.querySelector(".fill");
            if (number) number.textContent = count;
            const percent = totalIncidents ? count * 100 / totalIncidents : 0;
            if (fill) fill.style.width = Math.min(100, percent) + "%";
        });
        renderRing(byStatus, totalIncidents);
    }

    function sixColumns() {
        return table.closest("table")?.classList.contains("recent-six")
            || table.closest("table")?.tHead?.rows[0]?.cells.length === 6;
    }

    function messageRow(message) {
        const row = node("tr");
        const cell = node("td", "empty", message);
        cell.colSpan = sixColumns() ? 6 : 4;
        row.append(cell);
        table.replaceChildren(row);
    }

    function badge(value, allowed) {
        const label = allowed.includes(value) ? value : null;
        return node("span", label ? "badge " + label : "badge",
            label ? label.replaceAll("_", " ") : "—");
    }

    function createdTime(value) {
        if (!value) return "—";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "—";
        return date.toLocaleString(undefined, {
            month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
        });
    }

    function renderRecentIncidents(items) {
        if (!items.length) {
            messageRow("No recent incidents");
            return;
        }
        const six = sixColumns();
        const rows = document.createDocumentFragment();

        for (const incident of items.slice(0, 5)) {
            const row = node("tr");
            const validId = /^[1-9]\d*$/.test(String(incident.id));
            const title = incident.title || "Untitled incident";
            if (six) row.insertCell().textContent = validId ? "INC-" + incident.id : "—";

            const cell = row.insertCell();
            if (validId) {
                const link = node("a", "", title);
                link.href = "/pages/incident-detail.html?id=" + incident.id;
                cell.append(link);
            } else {
                cell.textContent = title;
            }

            row.insertCell().append(badge(incident.priority, priorities));
            row.insertCell().append(badge(incident.status, Object.keys(statusColors)));
            row.insertCell().textContent = incident.assignedTo || "Unassigned";
            if (six) row.insertCell().textContent = createdTime(incident.createdAt);
            rows.append(row);
        }
        table.replaceChildren(rows);
    }

    function clearDashboard(message) {
        countIds.forEach(id => setText(id, "—"));
        document.querySelectorAll(".metric-count").forEach(el => el.textContent = "—");
        document.querySelectorAll(".metric .fill").forEach(el => el.style.width = "0%");
        if (ring) {
            ring.replaceChildren();
            ring.removeAttribute("aria-label");
        }
        setText("dashboardUpdatedAt", "");
        messageRow(message);
    }

    async function loadDashboard() {
        if (!table || request || !sameSession()) return;
        const controller = new AbortController();
        request = controller;
        const timeout = setTimeout(() => controller.abort(), 15000);
        table.setAttribute("aria-busy", "true");

        try {
            const [stats, page] = await Promise.all([
                getJson("/api/dashboard/stats", controller.signal),
                getJson("/api/incidents?page=0&size=5&sort=id,desc", controller.signal)
            ]);

            if (!sameSession()) return;
            validateStats(stats);
            const items = Array.isArray(page) ? page : page?.content;
            if (!Array.isArray(items) || items.some(item => !item || typeof item !== "object")) {
                throw new Error("Invalid recent incidents");
            }

            renderStats(stats);
            renderRecentIncidents(items);
            setText("dashboardUpdatedAt", new Date().toLocaleTimeString());
            state("Live", "live");
        } catch (error) {
            controller.abort();
            if (!sameSession()) return;
            if (error.status === 401) {
                logout();
                return;
            }
            if (error.status === 403) {
                clearDashboard("You do not have access to this dashboard.");
                state("Access denied", "error");
                return;
            }
            clearDashboard("Dashboard unavailable. Automatic refresh will retry.");
            state("Refresh failed", "error");
        } finally {
            clearTimeout(timeout);
            table.removeAttribute("aria-busy");
            request = null;
        }
    }

    function goToIncidents() {
        location.assign(listPage);
    }

    function init() {
        table = byId("recentIncidents");
        if (!table) return;
        session = token();
        if (!session) {
            location.replace(loginPage);
            return;
        }

        ring = byId("statusRing");
        const firstMetric = document.querySelector(".metric[data-status]");
        if (!ring && firstMetric && document.body.classList.contains("dashboard")) {
            ring = node("div", "ring");
            ring.id = "statusRing";
            ring.style.margin = "16px auto";
            firstMetric.before(ring);
        }
        if (ring) ring.classList.add("ring");

        document.querySelectorAll("[data-dashboard-refresh], .topbar .btn-outline")
            .forEach(button => {
                if (button.matches(".topbar .btn-outline") && button.textContent.trim() === "Overview") {
                    button.textContent = "Refresh";
                }
                button.addEventListener("click", loadDashboard);
            });
        document.querySelectorAll("[data-new-incident], .topbar .btn-primary")
            .forEach(button => button.addEventListener("click", () => location.assign(createPage)));
        document.querySelectorAll("[data-view-incidents]")
            .forEach(button => button.addEventListener("click", goToIncidents));
        document.querySelectorAll("[data-logout]")
            .forEach(button => button.addEventListener("click", logout));

        window.addEventListener("storage", event => {
            if (event.key === "token" || event.key === null) sameSession();
        });
        window.addEventListener("pageshow", event => {
            if (event.persisted) loadDashboard();
        });
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden) loadDashboard();
        });

        state("Loading", "loading");
        loadDashboard();
        timer = setInterval(() => {
            if (!document.hidden) loadDashboard();
        }, refreshMs);
    }

    // Preserve existing HTML handlers without exposing the token globally.
    window.logout = logout;
    window.goToIncidents = goToIncidents;
    window.loadDashboard = loadDashboard;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init, { once: true });
    } else {
        init();
    }
})();