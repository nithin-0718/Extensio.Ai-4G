require("dotenv").config();

async function generateExtension(prompt) {
  try {
    if (!process.env.OPENROUTER_API_KEY) {
      throw new Error(
        "Missing OPENROUTER_API_KEY in .env"
      );
    }

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",

        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          model: "meta-llama/llama-3.1-70b-instruct",

          messages: [
            {
              role: "system",

              content: `
You are a Chrome extension generator.

Return ONLY valid JSON.

Do NOT return markdown.
Do NOT return explanations.
Do NOT write anything outside JSON.

Use ONLY Manifest Version 3.

Always use:
- action
`,
            },

            {
              role: "user",

              content: `
Create a complete Chrome extension.

User request:
${prompt}

Return ONLY JSON in this format:

{
  "manifest.json": "...",
  "popup.html": "...",
  "popup.js": "...",
  "content.js": "..."
}
`,
            },
          ],
        }),
      }
    );

    const data = await response.json();

    console.log("AI RESPONSE:");
    console.log(JSON.stringify(data, null, 2));

    if (!data.choices || !data.choices[0]) {
      throw new Error("No AI response received");
    }

    let text = data.choices[0].message.content;

    // Remove markdown
    text = text.replace(/```json/g, "");
    text = text.replace(/```/g, "");

    // Extract JSON
    const jsonStart = text.indexOf("{");
    const jsonEnd = text.lastIndexOf("}");

    const cleanJson = text.substring(
      jsonStart,
      jsonEnd + 1
    );

    const files = JSON.parse(cleanJson);

    return files;

  } catch (error) {

    console.error("AI ERROR:");
    console.error(error);

    return {
      "manifest.json": `{
  "manifest_version": 3,
  "name": "AI Failed",
  "version": "1.0",
  "action": {
    "default_popup": "popup.html"
  }
}`,

      "popup.html": "<h1>API Error</h1>",

      "popup.js": "console.log('API Error');",

      "content.js": "// AI failed"
    };
  }
}

module.exports = generateExtension;
