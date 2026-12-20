// ======================================
// CURRENT USER PROFILE
// ======================================

async function loadCurrentUser() {

    const token = localStorage.getItem("token");

    if (!token) return;

    const name = document.getElementById("currentUsername");

    try {

        const response = await fetch("/api/auth/me", {
            headers: {
                Authorization: "Bearer " + token
            },
            cache: "no-store"
        });

        if (response.status === 401 ||
            response.status === 403) {

            localStorage.removeItem("token");

            location.replace("/pages/login.html");

            return;
        }

        if (!response.ok) {
            throw new Error();
        }

        const { username, role } = await response.json();

        // Username
        name.textContent = username;

        // Role
        document.getElementById("currentRole")
            .textContent = role;

        // Avatar
        document.getElementById("currentAvatar")
            .textContent = username.slice(0, 2).toUpperCase();

    } catch {

        name.textContent = "Profile unavailable";

    }
}

// Initialize profile
loadCurrentUser();