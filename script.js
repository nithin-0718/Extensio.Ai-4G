async function generate() {
  const prompt = document.getElementById("input").value;
  const status = document.getElementById("status");
  const output = document.getElementById("output");

  if (!prompt) {
    alert("Enter something!");
    return;
  }

  status.textContent = "⏳ Generating...";
  output.textContent = "";

  try {
    const res = await fetch("http://localhost:5000/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt })
    });

    const data = await res.json();

    status.textContent = "✅ Done!";
    output.textContent = JSON.stringify(data, null, 2);

  } catch (err) {
    console.error(err);
    status.textContent = "❌ Backend not connected";
  }
}