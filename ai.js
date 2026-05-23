require("dotenv").config();

async function generateExtension(prompt, existingFiles = null) {
  try {
    if (!process.env.OPENROUTER_API_KEY) {
      throw new Error(
        "Missing OPENROUTER_API_KEY in .env"
      );
    }

    const userMessageContent = existingFiles
      ? `We are updating an existing Chrome extension.
Here are the current files of the extension:
${JSON.stringify(existingFiles, null, 2)}

User request for modifications:
${prompt}

Please update the files accordingly. Return the complete updated files (all of them: manifest.json, popup.html, popup.js, content.js, etc.).
Return ONLY JSON in this format:
{
  "manifest.json": "...",
  "popup.html": "...",
  "popup.js": "...",
  "content.js": "..."
}`
      : `Create a complete Chrome extension.

User request:
${prompt}

Return ONLY JSON in this format:

{
  "manifest.json": "...",
  "popup.html": "...",
  "popup.js": "...",
  "content.js": "..."
}`;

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

CRITICAL:
1. Do NOT include an "icons" key/field in manifest.json, and do not reference any icon/image files (e.g., icon16.png, icon48.png, icon128.png) in manifest.json, because we do not generate binary image files. Keep manifest.json clean of any references to missing image files.
2. Only reference files that you actually output inside the JSON keys (like popup.html, popup.js, content.js, content.css).
3. If you reference a background service worker (e.g., "background": { "service_worker": "background.js" }) in manifest.json, you MUST generate the corresponding background script file (e.g., "background.js") in the JSON output. If you do not generate the file, do NOT include a background script reference.
4. When sending messages from popup.js to content.js (e.g., using chrome.tabs.sendMessage), ALWAYS check for 'chrome.runtime.lastError' or catch the promise rejection. If 'chrome.runtime.lastError' is detected, show a user-friendly alert or notification like: "Please refresh the page to enable the extension on this tab!". This is crucial for handling cases where the receiving end (content script) is not yet loaded on an existing page.
5. SELF-CONTAINED STYLING: Make sure all visual features are fully styled and functioning. If your extension toggles a class (like "dark-mode") or introduces visual elements on a webpage, you must actually write the CSS styles. You can do this by either:
   - Outputting a separate CSS file (e.g., "content.css") in the JSON and declaring it in the "css" array of your "content_scripts" in manifest.json.
   - Or dynamically creating a <style> tag in JS containing all CSS declarations and appending it to the DOM using document.documentElement.appendChild (rather than document.head to prevent errors on early execution).
   For example, a working dark mode injector should inject:
     html.dark-mode { background-color: #ffffff !important; }
     html.dark-mode, html.dark-mode body { filter: invert(1) hue-rotate(180deg) !important; }
     html.dark-mode img, html.dark-mode video, html.dark-mode iframe, html.dark-mode canvas { filter: invert(1) hue-rotate(180deg) !important; }
   Explicitly defining background-color: #ffffff on html.dark-mode ensures that pages with transparent backgrounds invert correctly to dark.
   Ensure popups (popup.html) always include a <style> block with beautiful, modern dark-glassmorphic styling, rounded corners, transitions, and clean typography.
6. STRICT SECURITY STANDARDS:
   - Do NOT use dynamic code execution like 'eval()', 'new Function()', or string-based 'setTimeout'/'setInterval'.
   - Do NOT exfiltrate sensitive data (do not read cookie/storage info and fetch/send it to external HTTP/HTTPS domains).
   - Avoid dangerous/restricted permissions: "webRequestBlocking", "debugger", "proxy", "management".
7. CODE INTEGRITY & LINKING:
   - Ensure all outputted Javascript, HTML, and CSS code is 100% syntactically correct and complete. Double check all opening and closing braces, parentheses, and tag matches.
   - For extensions containing a popup, you MUST reference the generated popup.js script in your popup.html file (e.g. using <script src="popup.js"></script>), otherwise clicking buttons in the popup will have no effect.
`,
            },

            {
              role: "user",

              content: userMessageContent,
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

    // Programmatically remove missing icon references from manifest.json to prevent Chrome load failures
    if (files && files["manifest.json"]) {
      try {
        let manifest = typeof files["manifest.json"] === "string"
          ? JSON.parse(files["manifest.json"])
          : files["manifest.json"];

        if (manifest.icons) {
          delete manifest.icons;
        }
        if (manifest.action && "default_icon" in manifest.action) {
          delete manifest.action.default_icon;
        }
        if (manifest.browser_action && "default_icon" in manifest.browser_action) {
          delete manifest.browser_action.default_icon;
        }
        if (manifest.page_action && "default_icon" in manifest.page_action) {
          delete manifest.page_action.default_icon;
        }
        if (manifest.background) {
          if (manifest.background.service_worker) {
            const swFile = manifest.background.service_worker;
            if (!files[swFile]) {
              delete manifest.background;
            }
          } else {
            delete manifest.background;
          }
        }

        files["manifest.json"] = JSON.stringify(manifest, null, 2);
      } catch (e) {
        console.error("Error sanitizing manifest.json icons:", e);
      }
    }

    // Auto-inject popup.js reference into popup.html if missing
    if (files && files["popup.html"] && files["popup.js"]) {
      try {
        let html = files["popup.html"];
        if (typeof html === "string" && !html.includes("popup.js")) {
          console.log("Auto-injecting popup.js reference into popup.html");
          if (html.includes("</body>")) {
            files["popup.html"] = html.replace("</body>", '<script src="popup.js"></script></body>');
          } else {
            files["popup.html"] = html + '\n<script src="popup.js"></script>';
          }
        }
      } catch (err) {
        console.error("Error auto-injecting popup.js:", err);
      }
    }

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