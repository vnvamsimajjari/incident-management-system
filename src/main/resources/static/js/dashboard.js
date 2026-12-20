const token = localStorage.getItem("token");
let loading = false;

function logout() {
    localStorage.removeItem("token");
    location.replace("/pages/login.html");
}

function goToIncidents() {
    location.href = "/pages/incidents.html";
}

async function getJson(url) {
    const response = await fetch(url, {
        headers: { Authorization: "Bearer " + token },
        cache: "no-store"
    });
    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error("Session unavailable");
    }
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
}

function setText(id, value) {
    document.getElementById(id).textContent = value;
}

function renderStats(stats) {
    const { totalIncidents, byStatus, byPriority, breachedIncidents,
        openedToday, resolvedToday } = stats;
    if (![totalIncidents, breachedIncidents, openedToday, resolvedToday]
        .every(Number.isFinite) || !byStatus || !byPriority) {
        throw new Error("Incomplete dashboard statistics");
    }
    setText("totalCount", totalIncidents);
    setText("totalBadge", totalIncidents);
    setText("openCount", byStatus.OPEN ?? 0);
    setText("slaCount", breachedIncidents);
    setText("slaBadge", breachedIncidents);
    setText("openedToday", openedToday);
    setText("resolvedToday", resolvedToday);

    document.querySelectorAll(".metric").forEach(metric => {
        const { status, priority } = metric.dataset;
        const count = (status ? byStatus[status] : byPriority[priority]) ?? 0;
        metric.querySelector(".metric-count").textContent = count;
        const percent = totalIncidents ? count * 100 / totalIncidents : 0;
        metric.querySelector(".fill").style.width = percent + "%";
    });
}

function renderRecentIncidents(items, message = "No recent incidents") {
    const table = document.getElementById("recentIncidents");
    table.replaceChildren();
    if (!items.length) {
        const cell = table.insertRow().insertCell();
        cell.colSpan = 4;
        cell.textContent = message;
        return;
    }
    for (const item of items) {
        const row = table.insertRow();
        row.insertCell().textContent = item.title || "-";
        for (const value of [item.priority, item.status]) {
            const badge = document.createElement("span");
            badge.className = "badge " + (value || "");
            badge.textContent = value || "-";
            row.insertCell().appendChild(badge);
        }
        row.insertCell().textContent = item.assignedTo || "N/A";
    }
}

async function loadDashboard() {
    if (loading) return;
    loading = true;
    try {
        const [stats, page] = await Promise.all([
            getJson("/api/dashboard/stats"),
            getJson("/api/incidents?page=0&size=5&sort=id,desc")
        ]);
        const items = Array.isArray(page) ? page : page.content;
        if (!Array.isArray(items)) throw new Error("Invalid incident list");
        renderStats(stats);
        renderRecentIncidents(items.slice(0, 5));
        setText("dashboardState", "Live");
    } catch {
        setText("dashboardState", "Refresh failed");
        renderRecentIncidents([], "Dashboard unavailable. Retrying in 30 seconds.");
    } finally {
        loading = false;
    }
}

if (!token || token === "undefined" || token === "null") {
    logout();
} else {
    loadDashboard();
    setInterval(loadDashboard, 30000);
}