const fs = require('fs-extra');
const path = require('path');

async function writeFiles(filesJSON, sessionDir) {
  await fs.ensureDir(sessionDir); // creates the folder
  for (const [filename, content] of Object.entries(filesJSON)) {
    await fs.writeFile(path.join(sessionDir, filename), content);
  }
}

module.exports = writeFiles;