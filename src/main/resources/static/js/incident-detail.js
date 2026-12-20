// ======================================
// INCIDENT DETAIL PAGE
// ======================================

console.log("Incident Detail JS Loaded");

// ======================================
// AUTH CHECK
// ======================================

const token = localStorage.getItem("token");

if (!token || token === "undefined" || token === "null") {
    window.location.href = "/pages/login.html";
}

// ======================================
// INCIDENT ID
// ======================================

const params = new URLSearchParams(window.location.search);
const incidentId = params.get("id");

if (!incidentId) {
    alert("Incident ID missing");
    window.location.href = "/pages/incidents.html";
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_COMMENT_LENGTH = 1000;

// ======================================
// API HELPER (adds the login token)
// ======================================

async function api(url, options = {}) {

    const response = await fetch(url, {
        ...options,
        headers: {
            "Authorization": "Bearer " + token,
            ...(options.headers || {})
        }
    });

    if (response.status === 401) {
        logout();
        throw new Error("Unauthorized");
    }

    return response;
}

// ======================================
// SMALL DOM HELPERS
// ======================================

function el(tag, className, text) {

    const node = document.createElement(tag);

    if (className) node.className = className;

    if (text !== undefined && text !== null) {
        node.textContent = text;
    }

    return node;
}

function setText(id, value) {

    const node = document.getElementById(id);

    if (node) node.innerText = value;
}

function escapeHtml(value) {

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function injectStyles() {

    const style = document.createElement("style");

    style.textContent = `
        .comment-list { margin-top: 18px; }
        .comment-item {
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 12px 14px;
            margin-bottom: 10px;
            background: rgba(255,255,255,0.02);
        }
        .comment-head {
            display: flex;
            justify-content: space-between;
            margin-bottom: 6px;
            font-size: 12px;
        }
        .comment-user { font-weight: 600; }
        .comment-time { color: var(--soft); }
        .comment-text {
            color: #cbd5e1;
            line-height: 1.6;
            white-space: pre-wrap;
            word-break: break-word;
        }
        .empty-note { color: var(--soft); font-size: 12px; }
    `;

    document.head.appendChild(style);
}

// ======================================
// LOAD INCIDENT DETAILS
// ======================================

async function loadIncidentDetail() {

    try {

        const response = await api(`/api/incidents/${incidentId}`);

        if (response.status === 403 || response.status === 404) {
            alert("This incident is unavailable for your account.");
            location.replace("/pages/incidents.html");
            return;
        }

        if (!response.ok) {
            throw new Error("Failed to load incident");
        }

        const incident = await response.json();

        console.log("Incident loaded:", incident);

        renderIncident(incident);
        renderTimeline(incident);
        calculateSLA(incident);

    } catch (error) {

        if (error.message === "Unauthorized") return;

        console.error("Error loading incident:", error);
        alert("Failed to load incident");
    }
}

// ======================================
// RENDER INCIDENT
// ======================================

function renderIncident(i) {

    setText("incidentTitle", i.title || "Untitled Incident");

    setText("incidentDescription",
        i.description || "No description provided");

    setText("incidentCode", `#INC-${i.id}`);
    setText("incidentSubId", `#INC-${i.id}`);

    setText("assignedTo", (i.assignedTo || "engineer").toLowerCase());

    setText("createdAt", formatFullDate(i.createdAt));

    setText("slaDue", calculateSlaDue(i));

    const priorityBadge = document.getElementById("priorityBadge");

    if (priorityBadge) {
        priorityBadge.innerText = i.priority || "-";
        priorityBadge.className =
            `badge ${(i.priority || "").toUpperCase()}`;
    }

    const statusBadge = document.getElementById("statusBadge");

    if (statusBadge) {
        statusBadge.innerText = formatStatus(i.status);
        statusBadge.className =
            `badge ${(i.status || "").toUpperCase()}`;
    }

    setText("slaTarget", getSlaHours(i.priority) + " Hours");
}

// ======================================
// RENDER TIMELINE
// ======================================

function timelineItem(title, time) {

    return `
        <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-content">
                <div class="timeline-title">${title}</div>
                <div class="timeline-time">${time}</div>
            </div>
        </div>
    `;
}

function renderTimeline(i) {

    const timeline = document.getElementById("timeline");

    if (!timeline) return;

    const assignee =
        escapeHtml((i.assignedTo || "engineer").toLowerCase());

    timeline.innerHTML =
        timelineItem("Incident created",
            formatFullDate(i.createdAt)) +

        timelineItem(`Assigned to ${assignee}`,
            formatFullDate(i.createdAt)) +

        timelineItem("Added to Standard Queue",
            formatFullDate(i.updatedAt || i.createdAt)) +

        timelineItem(`Status changed to ${escapeHtml(formatStatus(i.status))}`,
            formatFullDate(i.updatedAt || i.createdAt));
}

// ======================================
// SLA CALCULATION
// ======================================

function calculateSLA(i) {

    const created = new Date(i.createdAt);
    const now = new Date();

    const diffMs = now - created;
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffMinutes = Math.floor((diffMs / (1000 * 60)) % 60);

    const target = getSlaHours(i.priority);

    setText("timeElapsed", `${Math.floor(diffHours)}h ${diffMinutes}m`);

    const breach = document.getElementById("breachStatus");

    if (breach) {

        breach.classList.remove("danger", "success");

        if (diffHours > target) {
            breach.innerText = "Breached";
            breach.classList.add("danger");
        } else {
            breach.innerText = "Within SLA";
            breach.classList.add("success");
        }
    }

    const eta = document.getElementById("eta");

    if (eta) {

        eta.classList.remove("danger", "success");

        const remaining = target - diffHours;

        if (remaining <= 0) {
            eta.innerText = "Escalation Required";
            eta.classList.add("danger");
        } else {
            eta.innerText = `${remaining.toFixed(1)}h Remaining`;
            eta.classList.add("success");
        }
    }
}

function calculateSlaDue(i) {

    if (!i.createdAt) return "-";

    const created = new Date(i.createdAt);

    created.setHours(created.getHours() + getSlaHours(i.priority));

    return formatFullDate(created);
}

function getSlaHours(priority) {

    const p = (priority || "").toUpperCase();

    if (p === "HIGH") return 2;
    if (p === "MEDIUM") return 6;

    return 12;
}

// ======================================
// COMMENTS (saved in the backend)
// ======================================

function getCommentList() {

    let list = document.getElementById("commentList");

    if (!list) {

        const box = document.querySelector(".comment-box");

        if (!box) return null;

        list = el("div", "comment-list");
        list.id = "commentList";
        box.after(list);
    }

    return list;
}

function renderComments(comments) {

    const list = getCommentList();

    if (!list) return;

    list.replaceChildren();

    if (!comments.length) {
        list.appendChild(el("div", "empty-note", "No comments yet"));
        return;
    }

    const newestFirst = [...comments].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    for (const c of newestFirst) {

        const item = el("div", "comment-item");
        const head = el("div", "comment-head");

        head.appendChild(el("span", "comment-user", c.username || "user"));
        head.appendChild(el("span", "comment-time",
            formatFullDate(c.createdAt)));

        item.appendChild(head);
        item.appendChild(el("div", "comment-text", c.message));

        list.appendChild(item);
    }
}

async function loadComments() {

    const list = getCommentList();

    if (!list) return;

    try {

        const response = await api(`/api/comments/incident/${incidentId}`);

        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }

        renderComments(await response.json());

    } catch (error) {

        if (error.message === "Unauthorized") return;

        console.error("Error loading comments:", error);

        list.replaceChildren(
            el("div", "empty-note", "Could not load comments"));
    }
}

async function postComment() {

    const textarea = document.getElementById("commentInput");
    const button = document.getElementById("postCommentBtn");

    if (!textarea) return;

    const text = textarea.value.trim();

    if (!text) {
        alert("Enter comment first");
        return;
    }

    if (text.length > MAX_COMMENT_LENGTH) {
        alert(`Comment must not exceed ${MAX_COMMENT_LENGTH} characters`);
        return;
    }

    if (button) button.disabled = true;

    try {

        const response = await api(
            `/api/comments/incident/${incidentId}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: text })
            });

        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }

        textarea.value = "";

        await loadComments();

    } catch (error) {

        if (error.message === "Unauthorized") return;

        console.error("Error posting comment:", error);
        alert("Failed to post comment");

    } finally {

        if (button) button.disabled = false;
    }
}

// ======================================
// ATTACHMENTS (saved in the backend)
// ======================================

function formatSize(bytes) {

    if (bytes === null || bytes === undefined) return "-";

    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildAttachmentRow(a) {

    const row = el("div", "attachment");
    const info = el("div");

    info.appendChild(el("div", "attachment-name", a.fileName || "file"));
    info.appendChild(el("div", "attachment-size",
        `${formatSize(a.fileSize)} \u2022 ${formatFullDate(a.uploadedAt)}`));

    const button = el("button", "btn btn-dark", "Download");
    button.type = "button";
    button.addEventListener("click", () => downloadAttachment(a));

    row.appendChild(info);
    row.appendChild(button);

    return row;
}

async function loadAttachments() {

    const container = document.getElementById("attachmentContainer");

    if (!container) return;

    try {

        const response = await api(`/attachments/${incidentId}`);

        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }

        const items = await response.json();

        // this also removes the sample rows typed into the HTML
        container.replaceChildren();

        if (!items.length) {
            container.appendChild(
                el("div", "empty-note", "No attachments yet"));
            return;
        }

        for (const a of items) {
            container.appendChild(buildAttachmentRow(a));
        }

    } catch (error) {

        if (error.message === "Unauthorized") return;

        console.error("Error loading attachments:", error);

        container.replaceChildren(
            el("div", "empty-note", "Could not load attachments"));
    }
}

async function uploadFiles(files) {

    const problems = [];

    for (const file of files) {

        if (file.size > MAX_FILE_BYTES) {
            problems.push(`${file.name}: larger than 10 MB`);
            continue;
        }

        try {

            const form = new FormData();
            form.append("file", file);

            const response = await api(
                `/attachments/${incidentId}`,
                { method: "POST", body: form });

            if (!response.ok) {
                problems.push(`${file.name}: server error ${response.status}`);
            }

        } catch (error) {

            if (error.message === "Unauthorized") return;

            console.error("Upload failed:", error);
            problems.push(`${file.name}: upload failed`);
        }
    }

    if (problems.length) {
        alert("Some files were not uploaded:\n" + problems.join("\n"));
    }

    await loadAttachments();
}

async function handleFiles(event) {

    const files = Array.from(event.target.files || []);

    event.target.value = "";

    await uploadFiles(files);
}

async function downloadAttachment(a) {

    try {

        const response = await api(`/attachments/download/${a.id}`);

        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = a.fileName || "attachment";

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (error) {

        if (error.message === "Unauthorized") return;

        console.error("Download failed:", error);
        alert("Download failed");
    }
}

// ======================================
// SCREENSHOT PASTE (Ctrl + V)
// ======================================

document.addEventListener("paste", function (event) {

    const items = event.clipboardData ? event.clipboardData.items : [];
    const images = [];

    for (const item of items) {

        if (!item.type.startsWith("image/")) continue;

        const blob = item.getAsFile();

        if (!blob) continue;

        const ext = (item.type.split("/")[1] || "png")
            .replace("jpeg", "jpg");

        images.push(new File(
            [blob],
            `pasted-image-${Date.now()}-${images.length + 1}.${ext}`,
            { type: item.type }));
    }

    if (images.length) uploadFiles(images);
});

// ======================================
// FORMAT HELPERS
// ======================================

function formatFullDate(date) {

    if (!date) return "-";

    try {

        return new Date(date).toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });

    } catch {

        return "-";
    }
}

function formatStatus(status) {

    return (status || "").replaceAll("_", " ");
}

function logout() {

    localStorage.removeItem("token");

    window.location.href = "/pages/login.html";
}

// ======================================
// INIT
// ======================================

injectStyles();

const fileUpload = document.getElementById("fileUpload");

if (fileUpload) {
    fileUpload.addEventListener("change", handleFiles);
}

const commentInput = document.getElementById("commentInput");

if (commentInput) {
    commentInput.maxLength = MAX_COMMENT_LENGTH;
}

const commentBtn = document.getElementById("postCommentBtn");

if (commentBtn) {
    commentBtn.addEventListener("click", postComment);
}

loadIncidentDetail();
loadComments();
loadAttachments();