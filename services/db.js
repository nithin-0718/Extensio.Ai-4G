const path = require("path");
const fs = require("fs-extra");
const crypto = require("crypto");

const dbFile = path.join(__dirname, "../users.json");

// Helper to ensure database file exists
async function ensureDb() {
  await fs.ensureFile(dbFile);
  const content = await fs.readFile(dbFile, "utf8");
  if (!content || content.trim() === "") {
    await fs.writeJson(dbFile, {});
  }
}

// Load all users from file
async function loadUsers() {
  await ensureDb();
  return await fs.readJson(dbFile);
}

// Save all users to file
async function saveUsers(users) {
  await ensureDb();
  await fs.writeJson(dbFile, users, { spaces: 2 });
}

// Generate salt and hash password
function hashPassword(password, salt = null) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString("hex");
  }
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return { salt, hash };
}

// Get user by email (case-insensitive)
async function getUser(email) {
  if (!email) return null;
  const users = await loadUsers();
  const lowerEmail = email.toLowerCase();
  return users[lowerEmail] || null;
}

// Create new user
async function createUser({ username, email, password }) {
  if (!username || !email || !password) {
    throw new Error("Missing username, email, or password");
  }
  const users = await loadUsers();
  const lowerEmail = email.toLowerCase();

  if (users[lowerEmail]) {
    throw new Error("User already exists");
  }

  const { salt, hash } = hashPassword(password);

  users[lowerEmail] = {
    username,
    email: lowerEmail,
    passwordHash: hash,
    salt,
    tier: "free",
    createdAt: new Date().toISOString()
  };

  await saveUsers(users);
  return users[lowerEmail];
}

// Verify credentials
async function verifyUser(email, password) {
  if (!email || !password) return null;
  const user = await getUser(email);
  if (!user) return null;

  const { hash } = hashPassword(password, user.salt);
  if (hash === user.passwordHash) {
    // Return user without sensitive info
    return {
      username: user.username,
      email: user.email,
      tier: user.tier
    };
  }
  return null;
}

// Update user's tier
async function updateUserTier(email, tier) {
  if (!email || !tier) return null;
  const users = await loadUsers();
  const lowerEmail = email.toLowerCase();

  if (!users[lowerEmail]) {
    throw new Error("User not found");
  }

  users[lowerEmail].tier = tier;
  await saveUsers(users);
  return users[lowerEmail];
}

module.exports = {
  getUser,
  createUser,
  verifyUser,
  updateUserTier
};
