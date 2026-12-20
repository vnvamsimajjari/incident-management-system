// ======================================
// CURRENT USER PROFILE & ROLE BASED UI
// ======================================

async function loadCurrentUser() {

    const token = localStorage.getItem("token");

    // ======================================
    // TOKEN CHECK
    // ======================================

    if (!token ||
        token === "undefined" ||
        token === "null") {

        location.replace("/pages/login.html");

        return;
    }

    // ======================================
    // SAFE TEXT UPDATE
    // ======================================

    const setText = (id, text) => {

        const el = document.getElementById(id);

        if (el) {
            el.textContent = text;
        }
    };

    try {

        // ======================================
        // FETCH CURRENT USER
        // ======================================

        const response = await fetch("/api/auth/me", {

            headers: {
                Authorization: "Bearer " + token
            },

            cache: "no-store"
        });

        // ======================================
        // UNAUTHORIZED USER
        // ======================================

        if (response.status === 401) {

            localStorage.removeItem("token");

            location.replace("/pages/login.html");

            return;
        }

        if (!response.ok) {
            throw new Error("Unable to load profile");
        }

        const { username, role } = await response.json();

        // ======================================
        // VALIDATE USER AND ROLE
        // ======================================

        if (!username ||
            !["ADMIN", "ENGINEER"].includes(role)) {

            throw new Error("Invalid user profile");
        }

        const admin = role === "ADMIN";

        // ======================================
        // DYNAMIC USER PROFILE
        // ======================================

        setText("currentUsername", username);

        setText(
            "currentAvatar",
            username.slice(0, 2).toUpperCase()
        );

        setText("currentRole", role);

        // ======================================
        // ADMIN ONLY MENU VISIBILITY
        // ======================================

        document.querySelectorAll("[data-admin-only]")
            .forEach(el => {

                if (admin) {

                    el.style.removeProperty("display");

                } else {

                    el.remove();
                }
            });

        // ======================================
        // ROLE BASED INCIDENT HEADING
        // ======================================

        document.querySelectorAll("[data-list-title]")
            .forEach(el => {

                el.textContent = admin
                    ? "All Incidents"
                    : "My Incidents";

            });

        // ======================================
        // ROLE BASED ASSIGNMENT CONTROL
        // ======================================

        const select =
            document.getElementById("assignedTo");

        if (select && select.tagName === "SELECT") {

            // Engineer can assign only to themselves
            if (!admin) {

                select.replaceChildren(
                    new Option(username, username)
                );
            }

            // Admin can select available users
            // Engineer assignment is locked
            select.disabled = !admin;

            setText(
                "assignmentLabel",
                admin
                    ? "Assign To"
                    : "Assigned to you"
            );

            // Enable submit after profile verification
            const submitButton =
                document.querySelector(
                    "#incidentForm [type=submit]"
                );

            if (submitButton) {
                submitButton.disabled = false;
            }
        }

    } catch (error) {

        // ======================================
        // ERROR HANDLING
        // ======================================

        setText(
            "currentUsername",
            "Profile unavailable"
        );

        setText(
            "assignmentLabel",
            "Unable to load account. Refresh to retry."
        );
    }
}

// ======================================
// INITIALIZE USER PROFILE
// ======================================

loadCurrentUser();