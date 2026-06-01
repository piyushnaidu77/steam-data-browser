// src/routes/auth.js
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { connect } = require("../db/mongo");
const { randomUUID } = require("crypto");

function genId() {
  try { return randomUUID(); } catch { return Math.random().toString(36).slice(2); }
}

function pickReturnTo(req) {
  const rt = (req.body && req.body.returnTo) || req.get("referer") || "/games";
  try {
    const u = new URL(rt, `http://${req.headers.host}`);
    return u.pathname + u.search + u.hash;
  } catch {
    return "/games";
  }
}

function sanitizeUsername(u) {
  return String(u || "").trim().slice(0, 40);
}
function validatePassword(pw) {
  const s = String(pw || "");
  return s.length >= 8 ? s : null;
}

// POST /auth/register
router.post("/register", async (req, res) => {
  const dest = pickReturnTo(req);
  try {
    const username = sanitizeUsername(req.body.username);
    const password = validatePassword(req.body.password);

    if (!username || !password) {
      const msg = !username ? "username" : "password";
      return res.redirect(dest + (dest.includes("?") ? "&" : "?") + `authError=Missing+${msg}+or+too+short`);
    }

    const { db } = await connect();
    const users = db.collection("Users");
    // ensure unique index (safe to call)
    users.createIndex({ usernameLower: 1 }, { unique: true }).catch(() => {});

    const usernameLower = username.toLowerCase();
    const existing = await users.findOne({ usernameLower });
    if (existing) {
      return res.redirect(dest + (dest.includes("?") ? "&" : "?") + "authError=Username+already+taken");
    }

    const hash = await bcrypt.hash(password, 10);
    const now = new Date();
    const insert = await users.insertOne({
      username,
      usernameLower,
      passHash: hash,
      createdAt: now,
      lastLoginAt: now,
    });

    // log in after registering
    req.session.user = { id: insert.insertedId.toString(), name: username };
    res.redirect(dest);
  } catch (err) {
    console.error("POST /auth/register error:", err);
    res.redirect(dest + (dest.includes("?") ? "&" : "?") + "authError=Registration+failed");
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  const dest = pickReturnTo(req);
  try {
    const username = sanitizeUsername(req.body.username);
    const password = String(req.body.password || "");

    if (!username || !password) {
      return res.redirect(dest + (dest.includes("?") ? "&" : "?") + "authError=Missing+username+or+password");
    }

    const { db } = await connect();
    const users = db.collection("Users");
    const usernameLower = username.toLowerCase();

    const user = await users.findOne({ usernameLower });
    if (!user) {
      return res.redirect(dest + (dest.includes("?") ? "&" : "?") + "authError=Invalid+credentials");
    }

    const ok = await bcrypt.compare(password, user.passHash);
    if (!ok) {
      return res.redirect(dest + (dest.includes("?") ? "&" : "?") + "authError=Invalid+credentials");
    }

    await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } }).catch(() => {});
    req.session.user = { id: user._id.toString(), name: user.username };
    res.redirect(dest);
  } catch (err) {
    console.error("POST /auth/login error:", err);
    res.redirect(dest + (dest.includes("?") ? "&" : "?") + "authError=Login+failed");
  }
});

// POST /auth/logout
router.post("/logout", (req, res) => {
  const dest = pickReturnTo(req);
  req.session.destroy(() => res.redirect(dest));
});

module.exports = router;