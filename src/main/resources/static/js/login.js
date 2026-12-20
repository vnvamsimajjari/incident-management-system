async function login() {

  const username = document.querySelector("input[type='text']").value;
  const password = document.querySelector("input[type='password']").value;

  try {

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ username, password })
    });

    if (!response.ok) {
      throw new Error("Invalid credentials");
    }

    const data = await response.json();

    if (!data.token) {
      throw new Error("Token not received");
    }

    localStorage.setItem("token", data.token);

    window.location.href = "/pages/dashboard.html";

  } catch (error) {
    alert("Login failed");
  }
}