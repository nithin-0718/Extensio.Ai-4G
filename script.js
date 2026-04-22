async function generate() {
  const promptInput = document.getElementById("prompt").value.trim();

  if (!promptInput) {
    alert("Please enter something!");
    return;
  }

  try {
    const res = await fetch("http://localhost:5000/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt: promptInput })
    });

    const data = await res.json();

    document.getElementById("output").innerHTML = `
      <h3>manifest.json</h3>
      <pre>${data["manifest.json"]}</pre>

      <h3>content.js</h3>
      <pre>${data["content.js"]}</pre>

      <h3>popup.html</h3>
      <pre>${data["popup.html"]}</pre>
    `;
  } catch (err) {
    console.error(err);
    alert("Backend not connected!");
  }
}