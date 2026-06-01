const express = require("express");
const router = express.Router();
const { connect } = require("../db/mongo");

/**
 * Streams a GridFS file by filename.
 * Client must URL-encode the filename (so "images/img_413150.jpg" => "images%2Fimg_413150.jpg").
 * Example: /images/file/images%2Fimg_413150.jpg
 */
router.get("/file/:name", async (req, res) => {
  const filename = decodeURIComponent(req.params.name); // "images/img_413150.jpg"
  try {
    const { db, gridfs } = await connect();

    const fileDoc = await db.collection("fs.files").findOne({ filename });
    if (!fileDoc) return res.redirect("/static/img/placeholder.png");

    res.set("Content-Type", fileDoc.contentType || "image/jpeg");
    res.set("Cache-Control", "public, max-age=86400");
    res.set("Content-Disposition", "inline");

    gridfs
      .openDownloadStreamByName(filename)
      .on("error", () => res.redirect("/static/img/placeholder.png"))
      .pipe(res);
  } catch (err) {
    console.error("GridFS stream error:", err);
    res.redirect("/static/img/placeholder.png");
  }
});

module.exports = router;
