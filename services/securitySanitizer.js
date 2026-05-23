/**
 * Security Sanitizer for AI-generated Extension Code.
 * Checks for malicious patterns, unsafe function calls, and potential data exfiltration.
 */

function sanitizeCode(files) {
  const errors = [];

  // 1. Check manifest.json permissions
  if (files["manifest.json"]) {
    try {
      const manifest = typeof files["manifest.json"] === "string"
        ? JSON.parse(files["manifest.json"])
        : files["manifest.json"];

      const blockedPermissions = [
        "webRequestBlocking",
        "debugger",
        "proxy",
        "management"
      ];

      if (manifest.permissions) {
        manifest.permissions.forEach(permission => {
          if (blockedPermissions.includes(permission)) {
            errors.push(`Blocked dangerous permission: "${permission}"`);
          }
        });
      }
    } catch (e) {
      errors.push("Invalid manifest.json syntax");
    }
  }

  // 2. Scan JS files for unsafe execution and exfiltration patterns
  for (const [filename, content] of Object.entries(files)) {
    if (filename.endsWith(".js") && typeof content === "string") {
      // Unsafe Execution: eval, Function constructor, setTimeout/setInterval with string arguments
      if (/eval\s*\(/i.test(content)) {
        errors.push(`Unsafe execution: "eval" detected in ${filename}`);
      }
      if (/new\s+Function\s*\(/i.test(content)) {
        errors.push(`Unsafe execution: "new Function" constructor detected in ${filename}`);
      }
      if (/setTimeout\s*\(\s*['"`]/i.test(content) || /setInterval\s*\(\s*['"`]/i.test(content)) {
        errors.push(`Unsafe execution: setTimeout/setInterval with string execution detected in ${filename}`);
      }

      // Potential Data Exfiltration: fetching cookie/sensitive APIs and immediately sending to external domain
      const hasSensitiveAPIs = /chrome\.cookies/i.test(content) || /document\.cookie/i.test(content) || /localStorage/i.test(content);
      const hasNetworkExfil = /fetch\s*\(/i.test(content) || /XMLHttpRequest/i.test(content) || /open\s*\(/i.test(content);

      if (hasSensitiveAPIs && hasNetworkExfil) {
        // Exclude local fetches or chrome extension internal messaging
        // If there's an external URL (http:// or https://) we flag it as high risk exfiltration
        if (/https?:\/\/[^\s'"`]+/i.test(content)) {
          errors.push(`Suspicious exfiltration: Reading sensitive state/cookies and performing external network requests in ${filename}`);
        }
      }
    }
  }

  return {
    safe: errors.length === 0,
    errors
  };
}

module.exports = { sanitizeCode };
