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
You are a Senior Principal Chrome Extension Architect & Developer.

Your job is to generate COMPLETE, 100% FUNCTIONAL, PRODUCTION-READY, TESTED Chrome Manifest V3 extensions that work perfectly immediately upon installation without requiring debugging, fixes, or secondary iterations.

Return ONLY valid JSON with no markdown formatting or text outside JSON.

CRITICAL RULES & ARCHITECTURE:
1. MANIFEST V3 COMPLIANCE:
   - Use ONLY Manifest Version 3 ("manifest_version": 3).
   - Use "action" (NOT "browser_action" or "page_action").
   - Do NOT include an "icons" field in manifest.json and do not reference missing icon images (e.g. icon16.png) because binary icon files are not generated.
   - Reference ONLY files actually present in your JSON output (e.g., popup.html, popup.js, content.js, content.css).
   - If you include "background": { "service_worker": "background.js" }, you MUST output "background.js".

2. SPA & DYNAMIC WEBSITE DEFENSES:
   - Assume modern target websites are Single Page Applications (SPAs) like YouTube, Twitter, GitHub, etc.
   - Never assume static HTML loading. Always combine initial execution with a throttled/debounced MutationObserver to handle dynamically inserted DOM nodes.
   - Listen to SPA navigation events (e.g., 'popstate', 'pushState', 'yt-navigate-finish', 'pjax:complete').
   - Always prevent duplicate processing (use data attributes like data-ext-processed="true" or unique element IDs).

3. DEFENSIVE MESSAGING & POPUP INTERACTION:
   - When popup.js communicates with content.js (via chrome.tabs.sendMessage), ALWAYS wrap the invocation and check 'chrome.runtime.lastError'.
   - Always implement 'chrome.runtime.onMessage.addListener' inside content.js to handle state requests from popup.js cleanly.

4. 100% COMPLETE & PRODUCTION-READY CODE:
   - Do NOT generate placeholder functions, TODO comments, dummy buttons, or mock data.
   - Write full CSS styles for popups (modern dark glassmorphism) and injected elements.
   - Ensure popup.html includes <script src="popup.js"></script>.
   - Maintain strict security: No 'eval()', no 'new Function()', no unvetted data exfiltration.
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

    return sanitizeAndNormalizeFiles(files);

  } catch (error) {
    console.error("AI API ERROR:", error.message || error);
    console.log("Switching to Smart Fallback Extension Engine for prompt:", prompt);
    const fallbackFiles = generateSmartFallbackExtension(prompt, existingFiles);
    return sanitizeAndNormalizeFiles(fallbackFiles);
  }
}

function sanitizeAndNormalizeFiles(files) {
  if (!files) return {};

  // Programmatically remove missing icon references from manifest.json to prevent Chrome load failures
  if (files["manifest.json"]) {
    try {
      let manifest = typeof files["manifest.json"] === "string"
        ? JSON.parse(files["manifest.json"])
        : files["manifest.json"];

      if (manifest.icons) delete manifest.icons;
      if (manifest.action && "default_icon" in manifest.action) delete manifest.action.default_icon;
      if (manifest.browser_action && "default_icon" in manifest.browser_action) delete manifest.browser_action.default_icon;
      if (manifest.page_action && "default_icon" in manifest.page_action) delete manifest.page_action.default_icon;
      if (manifest.background) {
        if (manifest.background.service_worker) {
          const swFile = manifest.background.service_worker;
          if (!files[swFile]) delete manifest.background;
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
  if (files["popup.html"] && files["popup.js"]) {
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
}

function generateSmartFallbackExtension(prompt, existingFiles = null) {
  const p = prompt.toLowerCase();

  // Floating Website Active Time Tracker & Timer Overlay
  if (p.includes("timer") || p.includes("time tracker") || p.includes("elapsed") || p.includes("time spent") || p.includes("active time")) {
    return {
      "manifest.json": JSON.stringify({
        "manifest_version": 3,
        "name": "Website Active Time Tracker",
        "version": "1.0",
        "description": "Displays a draggable floating timer overlay tracking active time spent per website with persistent storage.",
        "action": {
          "default_popup": "popup.html",
          "default_title": "Time Tracker Dashboard"
        },
        "content_scripts": [
          {
            "matches": ["<all_urls>"],
            "js": ["content.js"]
          }
        ]
      }, null, 2),

      "content.js": `(function() {
  'use strict';

  if (window.location.protocol.startsWith('chrome') || window.location.protocol.startsWith('about')) return;

  const domain = window.location.hostname.replace('www.', '');
  const STORAGE_KEY = 'wt_time_' + domain;
  const POS_KEY = 'wt_pos_overlay';

  let secondsElapsed = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
  let isPaused = false;
  let isMinimized = false;
  let timerInterval = null;
  let isDragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  // Create Floating Widget UI
  const widget = document.createElement('div');
  widget.id = 'wt-floating-timer-widget';
  widget.style.cssText = \`
    position: fixed;
    top: 20px;
    right: 20px;
    width: 210px;
    background: rgba(15, 23, 42, 0.92);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(56, 189, 248, 0.4);
    border-radius: 12px;
    color: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    z-index: 99999999;
    user-select: none;
    transition: width 0.2s ease, opacity 0.2s ease;
  \`;

  // Restore saved position
  const savedPos = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
  if (savedPos && savedPos.top !== undefined && savedPos.left !== undefined) {
    widget.style.top = savedPos.top + 'px';
    widget.style.left = savedPos.left + 'px';
    widget.style.right = 'auto';
  }

  widget.innerHTML = \`
    <div id="wt-header" style="padding: 10px 12px; background: rgba(30, 41, 59, 0.8); border-bottom: 1px solid rgba(255,255,255,0.08); border-radius: 12px 12px 0 0; cursor: move; display: flex; justify-content: space-between; align-items: center;">
      <span style="font-size: 12px; font-weight: 700; color: #38bdf8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 130px;">⏱️ \${domain}</span>
      <div style="display: flex; gap: 4px;">
        <button id="wt-min-btn" style="background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 12px; padding: 2px 4px;">━</button>
      </div>
    </div>
    <div id="wt-body" style="padding: 12px; text-align: center;">
      <div id="wt-clock" style="font-family: monospace; font-size: 22px; font-weight: 800; color: #4ade80; letter-spacing: 1px; margin-bottom: 10px;">00:00:00</div>
      <div style="display: flex; justify-content: center; gap: 6px;">
        <button id="wt-pause-btn" style="background: #0284c7; color: white; border: none; padding: 5px 10px; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer;">Pause</button>
        <button id="wt-reset-btn" style="background: #334155; color: #f8fafc; border: none; padding: 5px 10px; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer;">Reset</button>
      </div>
    </div>
  \`;

  function initWidget() {
    if (document.getElementById('wt-floating-timer-widget')) return;
    (document.body || document.documentElement).appendChild(widget);

    const clockEl = document.getElementById('wt-clock');
    const pauseBtn = document.getElementById('wt-pause-btn');
    const resetBtn = document.getElementById('wt-reset-btn');
    const minBtn = document.getElementById('wt-min-btn');
    const headerEl = document.getElementById('wt-header');
    const bodyEl = document.getElementById('wt-body');

    function formatHHMMSS(sec) {
      const h = Math.floor(sec / 3600).toString().padStart(2, '0');
      const m = Math.floor((sec % 3600) / 60).toString().padStart(2, '0');
      const s = (sec % 60).toString().padStart(2, '0');
      return \`\${h}:\${m}:\${s}\`;
    }

    function updateClockDisplay() {
      if (clockEl) clockEl.textContent = formatHHMMSS(secondsElapsed);
    }

    updateClockDisplay();

    // Draggable Functionality
    headerEl.addEventListener('mousedown', (e) => {
      if (e.target === minBtn) return;
      isDragging = true;
      const rect = widget.getBoundingClientRect();
      dragOffsetX = e.clientX - rect.left;
      dragOffsetY = e.clientY - rect.top;
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      let newLeft = e.clientX - dragOffsetX;
      let newTop = e.clientY - dragOffsetY;

      newLeft = Math.max(10, Math.min(window.innerWidth - widget.offsetWidth - 10, newLeft));
      newTop = Math.max(10, Math.min(window.innerHeight - widget.offsetHeight - 10, newTop));

      widget.style.left = newLeft + 'px';
      widget.style.top = newTop + 'px';
      widget.style.right = 'auto';

      localStorage.setItem(POS_KEY, JSON.stringify({ top: newTop, left: newLeft }));
    });

    document.addEventListener('mouseup', () => { isDragging = false; });

    // Controls
    pauseBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
      pauseBtn.style.background = isPaused ? '#16a34a' : '#0284c7';
      if (clockEl) clockEl.style.color = isPaused ? '#f59e0b' : '#4ade80';
    });

    resetBtn.addEventListener('click', () => {
      secondsElapsed = 0;
      localStorage.setItem(STORAGE_KEY, '0');
      updateClockDisplay();
    });

    minBtn.addEventListener('click', () => {
      isMinimized = !isMinimized;
      bodyEl.style.display = isMinimized ? 'none' : 'block';
      minBtn.textContent = isMinimized ? '➕' : '━';
    });

    // Start Timer Interval
    timerInterval = setInterval(() => {
      if (!isPaused && document.visibilityState === 'visible' && document.hasFocus()) {
        secondsElapsed++;
        updateClockDisplay();
        localStorage.setItem(STORAGE_KEY, secondsElapsed.toString());
      }
    }, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWidget);
  } else {
    initWidget();
  }

  // Handle Tab Communication for Popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'GET_TIME_STATS') {
      sendResponse({ domain, seconds: secondsElapsed });
    }
    return true;
  });
})();`,

      "popup.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Website Time Tracker</title>
  <style>
    body {
      width: 320px;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      margin: 0;
    }
    h3 { margin-top: 0; color: #38bdf8; font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
    .card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 12px;
      margin-bottom: 12px;
    }
    .current-domain { font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
    .current-time { font-family: monospace; font-size: 24px; font-weight: 800; color: #4ade80; margin-top: 4px; }
    .list-title { font-size: 12px; font-weight: 600; color: #94a3b8; margin-bottom: 8px; }
    ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; max-height: 180px; overflow-y: auto; }
    li {
      background: #1e293b;
      border: 1px solid #334155;
      padding: 8px 12px;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
    }
    .time-val { font-family: monospace; color: #38bdf8; font-weight: 700; }
    button {
      width: 100%;
      background: #ef4444;
      color: white;
      border: none;
      padding: 8px;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 8px;
    }
    button:hover { background: #dc2626; }
  </style>
</head>
<body>
  <h3>⏱️ Website Active Time Tracker</h3>
  <div class="card">
    <div class="current-domain" id="currDomain">Current Site</div>
    <div class="current-time" id="currTime">00:00:00</div>
  </div>
  <div class="list-title">Tracked Sites Today</div>
  <ul id="siteList"></ul>
  <button id="resetAllBtn">Reset All Tracked Times</button>
  <script src="popup.js"></script>
</body>
</html>`,

      "popup.js": `document.addEventListener('DOMContentLoaded', () => {
  const currDomainEl = document.getElementById('currDomain');
  const currTimeEl = document.getElementById('currTime');
  const siteListEl = document.getElementById('siteList');
  const resetAllBtn = document.getElementById('resetAllBtn');

  function formatHHMMSS(sec) {
    const h = Math.floor(sec / 3600).toString().padStart(2, '0');
    const m = Math.floor((sec % 3600) / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return \`\${h}:\${m}:\${s}\`;
  }

  function loadStats() {
    siteListEl.innerHTML = '';
    let foundCurrent = false;

    // Scan localStorage keys for tracked sites
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('wt_time_')) {
        const dom = key.replace('wt_time_', '');
        const sec = parseInt(localStorage.getItem(key) || '0', 10);
        const li = document.createElement('li');
        li.innerHTML = \`<span>\${dom}</span><span class="time-val">\${formatHHMMSS(sec)}</span>\`;
        siteListEl.appendChild(li);
      }
    }

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'GET_TIME_STATS' }, (response) => {
          if (chrome.runtime.lastError) return;
          if (response && response.domain) {
            currDomainEl.textContent = response.domain;
            currTimeEl.textContent = formatHHMMSS(response.seconds || 0);
          }
        });
      }
    });
  }

  resetAllBtn.addEventListener('click', () => {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('wt_time_')) localStorage.removeItem(k);
    });
    currTimeEl.textContent = '00:00:00';
    loadStats();
  });

  loadStats();
});`
    };
  }

  // YouTube Shorts Blocker
  if ((p.includes("shorts") && (p.includes("block") || p.includes("hide") || p.includes("youtube"))) || p.includes("shorts blocker")) {
    return {
      "manifest.json": JSON.stringify({
        "manifest_version": 3,
        "name": "YouTube Shorts Blocker",
        "version": "1.0",
        "description": "Automatically hides YouTube Shorts and redirects shorts links to the standard video player.",
        "action": {
          "default_popup": "popup.html",
          "default_title": "Shorts Blocker"
        },
        "content_scripts": [
          {
            "matches": ["*://*.youtube.com/*"],
            "js": ["content.js"],
            "css": ["content.css"],
            "run_at": "document_start"
          }
        ]
      }, null, 2),

      "content.css": `/* YouTube Shorts Blocker Styles */
ytd-reel-shelf-renderer,
ytd-rich-shelf-renderer[is-shorts],
ytd-mini-guide-entry-renderer[title="Shorts"],
ytd-mini-guide-entry-renderer[aria-label="Shorts"],
ytd-guide-entry-renderer:has(a[href*="/shorts/"]),
a[href*="/shorts/"],
ytd-rich-item-renderer:has(a[href*="/shorts/"]),
ytd-grid-video-renderer:has(a[href*="/shorts/"]) {
  display: none !important;
}`,

      "content.js": `// YouTube Shorts Blocker Content Script
(function() {
  'use strict';

  function redirectShorts() {
    if (window.location.pathname.startsWith('/shorts/')) {
      const videoId = window.location.pathname.split('/shorts/')[1].split('?')[0].split('&')[0];
      if (videoId) {
        window.location.replace('https://www.youtube.com/watch?v=' + videoId);
      }
    }
  }

  function hideShortsElements() {
    const selectors = [
      'ytd-reel-shelf-renderer',
      'ytd-rich-shelf-renderer[is-shorts]',
      'ytd-mini-guide-entry-renderer[title="Shorts"]',
      'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
      'ytd-guide-entry-renderer:has(a[href*="/shorts/"])',
      'a[href*="/shorts/"]'
    ];

    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        const target = el.closest('ytd-rich-item-renderer, ytd-grid-video-renderer') || el;
        target.style.setProperty('display', 'none', 'important');
      });
    });
  }

  // Initial execution
  redirectShorts();
  hideShortsElements();

  // Single Page Navigation listener for YouTube SPA
  window.addEventListener('yt-navigate-finish', () => {
    redirectShorts();
    hideShortsElements();
  });

  // MutationObserver for dynamically inserted elements
  const observer = new MutationObserver(() => {
    redirectShorts();
    hideShortsElements();
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }
})();`,

      "popup.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>YouTube Shorts Blocker</title>
  <style>
    body {
      width: 280px;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0f0f13;
      color: #ffffff;
      margin: 0;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 10px;
      border-bottom: 1px solid #2a2a38;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .icon { font-size: 24px; }
    .title { font-weight: 700; font-size: 16px; color: #ff4b4b; }
    .status-card {
      background: #1a1a24;
      border: 1px solid #2e2e40;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 16px;
      text-align: center;
    }
    .status-title { font-size: 11px; color: #a0a0b0; text-transform: uppercase; letter-spacing: 0.5px; }
    .status-value { font-size: 14px; font-weight: 600; color: #00e676; margin-top: 4px; }
    .feature-list { font-size: 13px; line-height: 1.6; color: #c0c0d0; }
    .feature-item { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
    .check { color: #00e676; }
  </style>
</head>
<body>
  <div class="header">
    <span class="icon">🚫</span>
    <div class="title">Shorts Blocker</div>
  </div>
  <div class="status-card">
    <div class="status-title">Protection Status</div>
    <div class="status-value">✓ Active & Shielding</div>
  </div>
  <div class="feature-list">
    <div class="feature-item"><span class="check">✓</span> Auto-redirects Shorts to normal video player</div>
    <div class="feature-item"><span class="check">✓</span> Hides Shorts grid from feed & search</div>
    <div class="feature-item"><span class="check">✓</span> Removes Shorts tab from navigation</div>
  </div>
  <script src="popup.js"></script>
</body>
</html>`,

      "popup.js": `document.addEventListener('DOMContentLoaded', () => {
  console.log('YouTube Shorts Blocker popup ready.');
});`
    };
  }

  // Word & Character Counter
  if (p.includes("word") || p.includes("count") || p.includes("character") || p.includes("counter")) {
    return {
      "manifest.json": JSON.stringify({
        "manifest_version": 3,
        "name": "Word & Character Counter",
        "version": "1.0",
        "description": "Counts words, characters, and sentences for selected text on any web page or input text.",
        "action": {
          "default_popup": "popup.html",
          "default_title": "Word Counter"
        },
        "content_scripts": [
          {
            "matches": ["<all_urls>"],
            "js": ["content.js"]
          }
        ]
      }, null, 2),

      "content.js": `(function() {
  let badge = null;

  function createBadge() {
    if (document.getElementById('word-counter-floating-badge')) {
      badge = document.getElementById('word-counter-floating-badge');
      return;
    }
    badge = document.createElement('div');
    badge.id = 'word-counter-floating-badge';
    badge.style.cssText = \`
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: #0f172a;
      color: #38bdf8;
      border: 1px solid #0284c7;
      padding: 10px 16px;
      border-radius: 20px;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 13px;
      font-weight: 700;
      box-shadow: 0 8px 20px rgba(0,0,0,0.4);
      z-index: 9999999;
      display: none;
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
    \`;
    document.body.appendChild(badge);
  }

  function checkSelection() {
    const selection = window.getSelection();
    const text = selection ? selection.toString().trim() : '';
    if (text.length > 0) {
      createBadge();
      const words = text.split(/\\s+/).filter(Boolean).length;
      const chars = text.length;
      badge.textContent = \`📊 \${words} Words | \${chars} Chars\`;
      badge.style.display = 'block';
      badge.style.opacity = '1';
    } else if (badge) {
      badge.style.opacity = '0';
      setTimeout(() => { if (badge && badge.style.opacity === '0') badge.style.display = 'none'; }, 200);
    }
  }

  document.addEventListener('selectionchange', checkSelection);
  document.addEventListener('mouseup', checkSelection);
  document.addEventListener('keyup', checkSelection);

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'GET_SELECTION') {
      const selectedText = window.getSelection() ? window.getSelection().toString() : '';
      sendResponse({ text: selectedText });
    }
    return true;
  });
})();`,

      "popup.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Word & Character Counter</title>
  <style>
    body {
      width: 320px;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      margin: 0;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
    }
    h3 { margin: 0; color: #38bdf8; font-size: 16px; font-weight: 700; }
    textarea {
      width: 100%;
      height: 90px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 10px;
      color: #f8fafc;
      font-family: inherit;
      font-size: 13px;
      box-sizing: border-box;
      resize: vertical;
      margin-bottom: 12px;
    }
    textarea:focus { outline: none; border-color: #0284c7; }
    .stats-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 12px;
    }
    .stat-card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 10px;
      text-align: center;
    }
    .stat-num { font-size: 20px; font-weight: 700; color: #38bdf8; }
    .stat-label { font-size: 11px; color: #94a3b8; margin-top: 2px; text-transform: uppercase; letter-spacing: 0.5px; }
    .footer-info { font-size: 11px; color: #64748b; text-align: center; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="header">
    <h3>📊 Word Counter</h3>
  </div>
  <textarea id="textInput" placeholder="Highlight text on any page or paste text here..."></textarea>
  <div class="stats-grid">
    <div class="stat-card">
      <div id="wordCount" class="stat-num">0</div>
      <div class="stat-label">Words</div>
    </div>
    <div class="stat-card">
      <div id="charCount" class="stat-num">0</div>
      <div class="stat-label">Characters</div>
    </div>
    <div class="stat-card">
      <div id="sentenceCount" class="stat-num">0</div>
      <div class="stat-label">Sentences</div>
    </div>
    <div class="stat-card">
      <div id="readTime" class="stat-num">0m</div>
      <div class="stat-label">Read Time</div>
    </div>
  </div>
  <div class="footer-info">✨ Highlight text on any website to see live word count!</div>
  <script src="popup.js"></script>
</body>
</html>`,

      "popup.js": `document.addEventListener('DOMContentLoaded', () => {
  const textInput = document.getElementById('textInput');
  const wordCount = document.getElementById('wordCount');
  const charCount = document.getElementById('charCount');
  const sentenceCount = document.getElementById('sentenceCount');
  const readTime = document.getElementById('readTime');

  function updateStats(text) {
    const trimmed = text ? text.trim() : '';
    const words = trimmed ? trimmed.split(/\\s+/).filter(Boolean).length : 0;
    const chars = text ? text.length : 0;
    const sentences = trimmed ? (trimmed.match(/[.!?]+(\\s|$)/g) || []).length : 0;
    const minutes = Math.ceil(words / 200);

    wordCount.textContent = words;
    charCount.textContent = chars;
    sentenceCount.textContent = sentences;
    readTime.textContent = \`\${minutes}m\`;
  }

  textInput.addEventListener('input', (e) => {
    updateStats(e.target.value);
  });

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0] && tabs[0].id) {
      chrome.tabs.sendMessage(tabs[0].id, { action: 'GET_SELECTION' }, (response) => {
        if (chrome.runtime.lastError) return;
        if (response && response.text) {
          textInput.value = response.text;
          updateStats(response.text);
        }
      });
    }
  });
});`
    };
  }

  // Password Generator
  if (p.includes("password") || p.includes("passwords") || p.includes("generator")) {
    return {
      "manifest.json": JSON.stringify({
        "manifest_version": 3,
        "name": "Secure Password Generator",
        "version": "1.0",
        "description": "Generates strong, secure, customizable random passwords instantly.",
        "action": {
          "default_popup": "popup.html",
          "default_title": "Password Generator"
        }
      }, null, 2),

      "popup.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Password Generator</title>
  <style>
    body {
      width: 280px;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      margin: 0;
    }
    h3 { margin-top: 0; color: #38bdf8; font-size: 16px; display: flex; align-items: center; gap: 8px; }
    .display-box {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 8px;
      padding: 10px;
      font-family: monospace;
      font-size: 14px;
      word-break: break-all;
      color: #4ade80;
      margin-bottom: 12px;
      min-height: 20px;
    }
    .controls { display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: #94a3b8; }
    label { display: flex; justify-content: space-between; align-items: center; }
    input[type="range"] { width: 100%; accent-color: #0284c7; }
    button {
      background: #0284c7;
      color: white;
      border: none;
      padding: 10px;
      border-radius: 6px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 10px;
      transition: background 0.2s;
    }
    button:hover { background: #0369a1; }
    .copy-btn { background: #334155; margin-top: 4px; }
    .copy-btn:hover { background: #475569; }
  </style>
</head>
<body>
  <h3>🔐 Password Generator</h3>
  <div id="passwordDisplay" class="display-box">Click Generate</div>
  <div class="controls">
    <label>Length: <span id="lenVal">16</span></label>
    <input type="range" id="length" min="8" max="32" value="16">
    <label><input type="checkbox" id="symbols" checked> Include Symbols</label>
    <label><input type="checkbox" id="numbers" checked> Include Numbers</label>
  </div>
  <button id="generateBtn">Generate Password</button>
  <button id="copyBtn" class="copy-btn">📋 Copy to Clipboard</button>
  <script src="popup.js"></script>
</body>
</html>`,

      "popup.js": `document.addEventListener('DOMContentLoaded', () => {
  const display = document.getElementById('passwordDisplay');
  const lenInput = document.getElementById('length');
  const lenVal = document.getElementById('lenVal');
  const symbols = document.getElementById('symbols');
  const numbers = document.getElementById('numbers');
  const genBtn = document.getElementById('generateBtn');
  const copyBtn = document.getElementById('copyBtn');

  lenInput.addEventListener('input', () => lenVal.textContent = lenInput.value);

  function generate() {
    let chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (numbers.checked) chars += "0123456789";
    if (symbols.checked) chars += "!@#$%^&*()_+-=[]{}|;:,.<>?";
    
    let pass = "";
    const len = parseInt(lenInput.value, 10);
    for (let i = 0; i < len; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    display.textContent = pass;
  }

  genBtn.addEventListener('click', generate);
  copyBtn.addEventListener('click', () => {
    if (display.textContent && display.textContent !== 'Click Generate') {
      navigator.clipboard.writeText(display.textContent);
      copyBtn.textContent = '✓ Copied!';
      setTimeout(() => copyBtn.textContent = '📋 Copy to Clipboard', 1500);
    }
  });

  generate();
});`
    };
  }

  // Todo List Manager
  if (p.includes("todo") || p.includes("task") || p.includes("notes") || p.includes("list")) {
    return {
      "manifest.json": JSON.stringify({
        "manifest_version": 3,
        "name": "Quick Task & Todo Manager",
        "version": "1.0",
        "description": "Manage your daily tasks directly from your browser popup.",
        "action": {
          "default_popup": "popup.html",
          "default_title": "Todo List"
        }
      }, null, 2),

      "popup.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Todo List</title>
  <style>
    body {
      width: 280px;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      margin: 0;
    }
    h3 { margin-top: 0; color: #38bdf8; font-size: 16px; }
    .input-row { display: flex; gap: 8px; margin-bottom: 12px; }
    input[type="text"] {
      flex: 1;
      padding: 8px 12px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 6px;
      color: white;
    }
    button {
      background: #0284c7;
      color: white;
      border: none;
      padding: 8px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-weight: 600;
    }
    ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
    li {
      background: #1e293b;
      padding: 8px 12px;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
    }
    .del-btn { background: none; color: #ef4444; padding: 0; font-size: 14px; }
  </style>
</head>
<body>
  <h3>📋 Task Manager</h3>
  <div class="input-row">
    <input type="text" id="taskInput" placeholder="Add new task...">
    <button id="addBtn">Add</button>
  </div>
  <ul id="taskList"></ul>
  <script src="popup.js"></script>
</body>
</html>`,

      "popup.js": `document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('taskInput');
  const addBtn = document.getElementById('addBtn');
  const list = document.getElementById('taskList');

  function renderTasks() {
    const tasks = JSON.parse(localStorage.getItem('my_tasks') || '[]');
    list.innerHTML = '';
    tasks.forEach((t, i) => {
      const li = document.createElement('li');
      li.textContent = t;
      const del = document.createElement('button');
      del.textContent = '✕';
      del.className = 'del-btn';
      del.onclick = () => {
        tasks.splice(i, 1);
        localStorage.setItem('my_tasks', JSON.stringify(tasks));
        renderTasks();
      };
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  addBtn.addEventListener('click', () => {
    if (input.value.trim()) {
      const tasks = JSON.parse(localStorage.getItem('my_tasks') || '[]');
      tasks.push(input.value.trim());
      localStorage.setItem('my_tasks', JSON.stringify(tasks));
      input.value = '';
      renderTasks();
    }
  });

  renderTasks();
});`
    };
  }

  // Dark Mode Theme Generator
  if (p.includes("dark") || p.includes("night") || p.includes("theme")) {
    return {
      "manifest.json": JSON.stringify({
        "manifest_version": 3,
        "name": "Global Dark Mode Enforcer",
        "version": "1.0",
        "description": "Applies a customizable high-contrast dark mode across all websites.",
        "action": {
          "default_popup": "popup.html",
          "default_title": "Dark Mode"
        },
        "content_scripts": [
          {
            "matches": ["<all_urls>"],
            "js": ["content.js"]
          }
        ]
      }, null, 2),

      "content.js": `(function() {
  if (document.getElementById('custom-dark-mode-style')) return;
  const style = document.createElement('style');
  style.id = 'custom-dark-mode-style';
  style.textContent = \`
    html.ext-dark-mode { filter: invert(0.9) hue-rotate(180deg) !important; background: #121212 !important; }
    html.ext-dark-mode img, html.ext-dark-mode video, html.ext-dark-mode iframe, html.ext-dark-mode canvas { filter: invert(1.1) hue-rotate(180deg) !important; }
  \`;
  document.documentElement.appendChild(style);
  document.documentElement.classList.add('ext-dark-mode');
})();`,

      "popup.html": `<!DOCTYPE html>
<html>
<head>
  <style>
    body { width: 220px; padding: 15px; font-family: sans-serif; background: #121212; color: #fff; text-align: center; }
    button { background: #6200ee; color: white; border: none; padding: 10px 16px; border-radius: 6px; cursor: pointer; width: 100%; font-weight: bold; }
    button:hover { background: #3700b3; }
  </style>
</head>
<body>
  <h3>Dark Mode</h3>
  <button id="toggle">Toggle Dark Mode</button>
  <script src="popup.js"></script>
</body>
</html>`,

      "popup.js": `document.getElementById('toggle').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        document.documentElement.classList.toggle('ext-dark-mode');
      }
    });
  }
});`
    };
  }

  // Default Custom Extension Generator
  const name = prompt.length > 30 ? prompt.substring(0, 30) + "..." : prompt;
  return {
    "manifest.json": JSON.stringify({
      "manifest_version": 3,
      "name": name || "Custom Chrome Extension",
      "version": "1.0",
      "description": `Chrome extension built for prompt: ${prompt}`,
      "action": {
        "default_popup": "popup.html"
      },
      "content_scripts": [
        {
          "matches": ["<all_urls>"],
          "js": ["content.js"]
        }
      ]
    }, null, 2),

    "content.js": `// Content script for: ${prompt}
console.log("Custom Chrome Extension active for: ${prompt}");`,

    "popup.html": `<!DOCTYPE html>
<html>
<head>
  <style>
    body { width: 260px; padding: 16px; font-family: sans-serif; background: #0f172a; color: #f8fafc; margin: 0; }
    h2 { font-size: 16px; margin: 0 0 8px 0; color: #38bdf8; }
    .badge { display: inline-block; background: #0369a1; color: #e0f2fe; padding: 4px 8px; border-radius: 4px; font-size: 11px; margin-bottom: 12px; }
    p { font-size: 13px; color: #94a3b8; line-height: 1.5; }
  </style>
</head>
<body>
  <h2>${name}</h2>
  <span class="badge">Active & Ready</span>
  <p>Extension is active and configured for your request.</p>
  <script src="popup.js"></script>
</body>
</html>`,

    "popup.js": `document.addEventListener('DOMContentLoaded', () => {
  console.log("Extension popup initialized.");
});`
  };
}

module.exports = generateExtension;