require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const os = require("os");
const fs = require("fs-extra");
const archiver = require("archiver");
const { v4: uuidv4 } = require("uuid");
const generateExtension = require("./ai");


const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "frontend", "index.html"));
});

app.post("/generate", async (req, res) => {
  try {

    const { prompt } = req.body;

    if (!prompt) {
      return res.status(400).json({
        error: "Prompt required"
      });
    }

    console.log("PROMPT:", prompt);

    const files = await generateExtension(prompt);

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
