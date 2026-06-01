// src/routes/comments.js
const express = require("express");
const router = express.Router();
const { connect } = require("../db/mongo");

function pickReturnTo(req, appidFallback) {
  const rt = (req.body && req.body.returnTo) || req.get("referer") || (appidFallback ? `/reviews/${appidFallback}` : "/games");
  try {
    const u = new URL(rt, `http://${req.headers.host}`);
    return u.pathname + u.search + u.hash;
  } catch {
    return appidFallback ? `/reviews/${appidFallback}` : "/games";
  }
}

router.post("/:appid", async (req, res) => {
  const appid = Number(req.params.appid);
  const dest = pickReturnTo(req, Number.isFinite(appid) ? appid : undefined);

  try {
    if (!Number.isFinite(appid)) return res.redirect("/games");

    if (!req.session?.user) {
      // Not signed in: send them back so the inline login can be used
      return res.redirect(dest);
    }

    const body = String(req.body.body || "").trim();
    if (!body) return res.redirect(dest);

    const text = body.slice(0, 2000);
    const { db } = await connect();
    const comments = db.collection("Comments");

    await comments.insertOne({
      appid,
      userId: req.session.user.id,
      username: req.session.user.name,
      body: text,
      createdAt: new Date(),
    });

    comments.createIndex({ appid: 1, createdAt: -1 }).catch(() => {});
    res.redirect(dest);
  } catch (err) {
    console.error("POST /comments/:appid error:", err);
    res.redirect(dest);
  }
});

module.exports = router;