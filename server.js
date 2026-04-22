require("dotenv").config();
const express = require("express");
const path = require("path");
const generateExtension = require("./ai");

const app = express();
app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "frontend", "index.html"));
});

app.post("/generate", async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt required" });

  const files = await generateExtension(prompt);
  res.json(files);
});

app.listen(5000, () => console.log("Server running on port 5000 🚀"));