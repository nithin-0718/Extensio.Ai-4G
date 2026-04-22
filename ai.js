require("dotenv").config();
const axios = require("axios");

async function generateExtension(prompt) {
  try {
    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "mixtral-8x7b-32768",
        messages: [
          {
            role: "user",
            content: `Create a Chrome extension.

Return ONLY JSON:
{
  "manifest.json": "...",
  "content.js": "...",
  "popup.html": "..."
}

User request: ${prompt}`
          }
        ]
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const text = response.data.choices[0].message.content;

    const clean = text
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    try {
      return JSON.parse(clean);
    } catch {
      console.log("RAW:", clean);
      return {
        "manifest.json": clean,
        "content.js": "// parse failed",
        "popup.html": "<h1>Check logs</h1>"
      };
    }
  } catch (err) {
    console.log("AI ERROR:", err.response?.data || err.message);

    return {
      "manifest.json": "// AI failed",
      "content.js": "// AI failed",
      "popup.html": "<h1>API Error</h1>"
    };
  }
}

module.exports = generateExtension;