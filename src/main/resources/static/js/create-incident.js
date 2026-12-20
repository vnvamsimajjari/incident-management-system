// ======================================
// AUTHENTICATION CHECK
// ======================================

const token = localStorage.getItem("token");

if (!token ||
    token === "undefined" ||
    token === "null") {

    window.location.replace("/pages/login.html");
}

// ======================================
// CREATE INCIDENT FORM
// ======================================

document.getElementById("incidentForm")
    .addEventListener("submit", async function (e) {

        e.preventDefault();

        // ======================================
        // SUBMIT BUTTON VERIFICATION
        // ======================================

        const submitButton =
            this.querySelector("[type=submit]");

        // Prevent submission before profile verification
        if (submitButton.disabled) {
            return;
        }

        // ======================================
        // COLLECT FORM DATA
        // ======================================

        const incident = {

            title: document
                .getElementById("title")
                .value.trim(),

            description: document
                .getElementById("description")
                .value.trim(),

            priority: document
                .getElementById("priority")
                .value,

            assignedTo: document
                .getElementById("assignedTo")
                .value,

            slaMinutes: Number(
                document.getElementById("slaMinutes").value
            )
        };

        // ======================================
        // INPUT VALIDATION
        // ======================================

        if (!incident.title) {

            alert("Incident title is required");

            return;
        }

        if (!incident.priority) {

            alert("Please select a priority");

            return;
        }

        if (!incident.assignedTo) {

            alert("Please select an assigned user");

            return;
        }

        // ======================================
        // PREVENT DUPLICATE SUBMISSIONS
        // ======================================

        const originalText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "Creating...";

        let created = false;

        try {

            // ======================================
            // CREATE INCIDENT API
            // ======================================

            const response = await fetch("/api/incidents", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": "Bearer " + token
                },

                body: JSON.stringify(incident)
            });

            // ======================================
            // 401 - AUTHENTICATION FAILED
            // ======================================

            if (response.status === 401) {

                alert("Session expired. Please login again.");

                logout();

                return;
            }

            // ======================================
            // 403 - PERMISSION DENIED
            // ======================================

            if (response.status === 403) {

                alert(
                    "You do not have permission to create " +
                    "or assign this incident."
                );

                return;
            }

            // ======================================
            // 400 - INVALID INPUT
            // ======================================

            if (response.status === 400) {

                const errorData = await response.json()
                    .catch(() => ({}));

                alert(
                    errorData.message ||
                    "Please check the incident details."
                );

                return;
            }

            // ======================================
            // 404 - ASSIGNED USER NOT FOUND
            // ======================================

            if (response.status === 404) {

                alert("Assigned user not found.");

                return;
            }

            // ======================================
            // OTHER API ERRORS
            // ======================================

            if (!response.ok) {

                alert(
                    "Failed to create incident. " +
                    "Please try again."
                );

                return;
            }

            // ======================================
            // SUCCESS
            // ======================================

            created = true;

            alert("Incident created successfully ✅");

            // ======================================
            // REDIRECT TO INCIDENT LIST
            // ======================================

            window.location.href = "/pages/incidents.html";

        } catch (error) {

            // ======================================
            // NETWORK ERROR
            // ======================================

            alert(
                "Unable to reach the server. " +
                "Please check your connection."
            );

        } finally {

            // ======================================
            // RESTORE SUBMIT BUTTON ON FAILURE
            // ======================================

            if (!created) {

                submitButton.disabled = false;
                submitButton.textContent = originalText;
            }
        }
    });

// ======================================
// LOGOUT
// ======================================

function logout() {

    localStorage.removeItem("token");

    window.location.replace("/pages/login.html");
}