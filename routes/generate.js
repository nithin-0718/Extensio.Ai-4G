const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');
const writeFiles = require('../services/fileWriter');
const zipFolder = require('../services/zipService');

router.post('/generate', async (req, res) => {
  const filesJSON = req.body.files;
  const sessionId = uuidv4();
  const sessionDir = path.join(__dirname, '../tmp', sessionId);
  const zipPath = path.join(__dirname, '../tmp', sessionId + '.zip');

  try {
    await writeFiles(filesJSON, sessionDir);
    await zipFolder(sessionDir, zipPath);
    res.download(zipPath, 'extension.zip', async () => {
      await fs.remove(sessionDir);
      await fs.remove(zipPath);
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

module.exports = router;
