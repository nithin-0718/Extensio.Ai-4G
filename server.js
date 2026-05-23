require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const os = require("os");
const fs = require("fs-extra");
const archiver = require("archiver");
const { v4: uuidv4 } = require("uuid");
const generateExtension = require("./ai");
const { sanitizeCode } = require("./services/securitySanitizer");
const db = require("./services/db");


const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "frontend", "index.html"));
});

// Authentication Routes
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }
    const user = await db.createUser({ username, email, password });
    res.status(201).json({
      message: "Registration successful",
      user: {
        username: user.username,
        email: user.email,
        tier: user.tier
      }
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const user = await db.verifyUser(email, password);
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = Buffer.from(email + ":" + Date.now()).toString("base64");
    res.json({
      message: "Login successful",
      token,
      user
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/upgrade", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Missing email address" });
    }
    const user = await db.updateUserTier(email, "premium");
    res.json({
      message: "Upgraded successfully",
      user: {
        username: user.username,
        email: user.email,
        tier: user.tier
      }
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/generate", async (req, res) => {
  try {

    const { prompt, existingFiles, tier, email } = req.body;

    if (!prompt) {
      return res.status(400).json({
        error: "Prompt required"
      });
    }

    // Securely verify user tier from DB if email is provided
    let activeTier = tier;
    if (email) {
      try {
        const user = await db.getUser(email);
        if (user) {
          activeTier = user.tier;
        }
      } catch (e) {
        console.error("DB tier check error:", e);
      }
    }

    console.log("PROMPT:", prompt);
    console.log("TIER:", activeTier);

    const files = await generateExtension(prompt, existingFiles);

    // 1. Run security sanitization
    const sanitization = sanitizeCode(files);
    if (!sanitization.safe) {
      return res.status(400).json({
        unsafe: true,
        errors: sanitization.errors,
        error: "Security Check Failed: Generated code contains unsafe patterns (such as 'eval' or data exfiltration)."
      });
    }

    // 2. Run subscription gating check for Free tier users
    if (activeTier !== "premium") {
      let requiresPro = false;
      let proReason = "";

      // Check manifest permissions & background worker
      if (files["manifest.json"]) {
        try {
          const manifest = typeof files["manifest.json"] === "string"
            ? JSON.parse(files["manifest.json"])
            : files["manifest.json"];

          const proPermissions = ["storage", "unlimitedStorage", "cookies", "webRequest", "declarativeNetRequest", "identity"];
          if (manifest.permissions) {
            for (const p of manifest.permissions) {
              if (proPermissions.includes(p)) {
                requiresPro = true;
                proReason = `requires the "${p}" permission`;
                break;
              }
            }
          }

          if (manifest.background) {
            requiresPro = true;
            proReason = "uses background service workers";
          }
        } catch (e) {
          // ignore manifest parse error here, sanitizer handles it
        }
      }

      // Check JS files for network requests (fetch, XMLHttpRequest, WebSocket)
      if (!requiresPro) {
        for (const [filename, content] of Object.entries(files)) {
          if (filename.endsWith(".js") && typeof content === "string") {
            if (/fetch\s*\(|XMLHttpRequest|WebSocket/i.test(content)) {
              requiresPro = true;
              proReason = "performs external network requests (APIs)";
              break;
            }
          }
        }
      }

      if (requiresPro) {
        return res.status(403).json({
          gated: true,
          error: `Advanced Feature Gated: This extension ${proReason} which requires a Pro Subscription. Upgrade to Pro to generate it!`
        });
      }
    }

    console.log("FILES:", files);

    res.json(files);

  } catch (error) {

    console.error("SERVER ERROR:");
    console.error(error);

    res.status(500).json({
      error: error.toString()
    });
  }
});

app.post("/download", async (req, res) => {
  try {
    const files = req.body;

    if (!files || Object.keys(files).length === 0) {
      return res.status(400).json({
        error: "No files provided"
      });
    }

    const tmpDir = path.join(os.tmpdir(), `ext-${uuidv4()}`);

    await fs.ensureDir(tmpDir);

    for (const [filename, content] of Object.entries(files)) {

      const filePath = path.join(tmpDir, filename);

      const fileContent =
        typeof content === "string"
          ? content
          : JSON.stringify(content, null, 2);

      if (!filePath.startsWith(tmpDir)) continue;

      await fs.writeFile(filePath, fileContent);
    }

    res.attachment("extension.zip");

    const archive = archiver("zip", {
      zlib: { level: 9 }
    });

    archive.on("error", (err) => {
      console.error("Archiver error:", err);

      if (!res.headersSent) {
        res.status(500).end();
      }
    });

    archive.pipe(res);

    archive.directory(tmpDir, false);

    archive.on("end", async () => {
      try {
        await fs.remove(tmpDir);
      } catch (err) {
        console.error("Cleanup error:", err);
      }
    });

    await archive.finalize();

  } catch (error) {

    console.error("Download Error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        error: "Failed to generate zip file"
      });
    }
  }
});

app.listen(5000, () => {
  console.log("Server running on port 5000 🚀");
});
