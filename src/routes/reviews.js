// src/routes/reviews.js
const express = require("express");
const router = express.Router();
const { connect } = require("../db/mongo");

/**
 * Reviews page: /reviews/:appid
 * Query params:
 *   q           - text (partial, case-insensitive) on review, personaname, realname
 *   sort        - newest | oldest | playtime_desc | playtime_asc | name
 *   page        - 1-based page number
 *   limit       - 1..50 (default 10)
 *   geoMode     - none | within | near
 *   lat,lng     - numbers
 *   radiusKm    - number > 0
 */
router.get("/:appid", async (req, res) => {
  try {
    const appid = Number(req.params.appid);
    if (!Number.isFinite(appid)) return res.status(400).send("Invalid appid");

    // read/normalize query
    const q = (req.query.q || "").trim();
    const sort = String(req.query.sort || "newest");
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10)));
    const skip = (page - 1) * limit;

    const geoMode = (req.query.geoMode || "none").toLowerCase(); // none | within | near

    // parse + normalize coords/radius
    const latRaw = req.query.lat;
    let lat = latRaw !== undefined && latRaw !== "" ? Number(latRaw) : null;

    const lngRaw = req.query.lng;
    let lng = lngRaw !== undefined && lngRaw !== "" ? Number(lngRaw) : null;

    const radiusRaw = req.query.radiusKm;
    let radiusKm =
      radiusRaw !== undefined && radiusRaw !== "" ? Number(radiusRaw) : null;

    if (!Number.isFinite(lat)) lat = null;
    else lat = Math.max(-90, Math.min(90, lat));

    if (!Number.isFinite(lng)) lng = null;
    else lng = ((lng + 180) % 360 + 360) % 360 - 180; // wrap to [-180, 180]

    if (!Number.isFinite(radiusKm)) radiusKm = null;
    else radiusKm = Math.max(0, radiusKm);

    const hasGeo =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Number.isFinite(radiusKm) &&
      radiusKm > 0;

    const { db } = await connect();
    const gamesCol = db.collection("Games");
    const reviewsCol = db.collection("Reviews");
    const commentsCol = db.collection("Comments");

    // fetch game header (include as many details as your schema provides)
    const game = await gamesCol.findOne(
      { appid },
      {
        projection: {
          appid: 1,
          name: 1,
          icon: 1,
          price: 1,
          rating: 1,
          release: 1,
          follows: 1,
          peak: 1,
          developer: 1,
          "publisher.name": 1,
          "publisher.location.City": 1,
          "publisher.location.Country": 1,
          "publisher.location.location": 1, // GeoJSON point
          positive: 1,
          negative: 1,
        },
      }
    );

    // --- compute header fields for the hero ---
    const pickIconPath = (g) => {
      if (g?.icon && typeof g.icon === "string") {
        return g.icon.startsWith("images/") ? g.icon : `images/${g.icon}`;
      }
      return g?.appid ? `images/img_${g.appid}.jpg` : null;
    };
    const iconPath = pickIconPath(game);
    const bannerUrl = iconPath
      ? `/images/file/${encodeURIComponent(iconPath)}`
      : `/static/img/placeholder.png`;

    const toNum = (s) => {
      if (typeof s === "number") return s;
      if (typeof s === "string") {
        const cleaned = s.replace(/[,%\s,]/g, "");
        const n = Number(cleaned);
        return Number.isFinite(n) ? n : null;
      }
      return null;
    };
    const formatNumber = (v) =>
      v == null ? "—" : Number(String(v).replace(/,/g, "")).toLocaleString();

    const ratingPercent = (() => {
      if (typeof game?.rating === "string") {
        const n = Number(game.rating.replace("%", "").trim());
        if (!Number.isNaN(n)) return n;
      }
      if (typeof game?.positive === "number" && typeof game?.negative === "number") {
        const tot = game.positive + game.negative;
        if (tot > 0) return Math.round((game.positive / tot) * 100);
      }
      return null;
    })();

    const gameHeader = {
      appid,
      name: game?.name || `App ${appid}`,
      bannerUrl,
      priceText: game?.price || "—",
      ratingText: ratingPercent != null ? `${ratingPercent}%` : game?.rating || "—",
      releaseText: game?.release || "—",
      followsText: formatNumber(game?.follows),
      peakText: formatNumber(game?.peak),
      developer: game?.developer || "—",
      publisherName: game?.publisher?.name || "—",
      publisherCity: game?.publisher?.location?.City || null,
      publisherCountry: game?.publisher?.location?.Country || null,
      publisherCoords:
        game?.publisher?.location?.location?.coordinates || null, // [lng, lat]
    };

    // text filter
    const textFilter = { appid };
    if (q) {
      const rx = new RegExp(q, "i");
      textFilter.$or = [{ review: rx }, { personaname: rx }, { realname: rx }];
    }

    // sort mapping (skip when using $geoNear since it sorts by distance)
    let sortSpec = {};
    if (sort === "oldest") sortSpec.timestamp_created = 1;
    else if (sort === "playtime_desc") sortSpec.playtime_forever = -1;
    else if (sort === "playtime_asc") sortSpec.playtime_forever = 1;
    else if (sort === "name") sortSpec.personaname = 1;
    else sortSpec.timestamp_created = -1; // newest

    // projection
    const projectFields = {
      _id: 0,
      appid: 1,
      recommendationid: 1,
      steamid: 1,
      personaname: 1,
      realname: 1,
      review: 1,
      playtime_forever: 1,
      timestamp_created: 1,
      loccountrycode: 1,
      locstatecode: 1,
      loccityid: 1,
      location: 1, // GeoJSON Point
    };

    let raw = [];
    let total = 0;
    let pages = 1;

    if (geoMode === "near" && hasGeo) {
      // geoNear must be first stage; include appid + text filter inside query
      const geoNearStage = {
        $geoNear: {
          near: { type: "Point", coordinates: [lng, lat] },
          key: "location",
          spherical: true,
          maxDistance: radiusKm * 1000,
          distanceField: "dist",
          query: textFilter,
        },
      };

      // page data
      const dataPipeline = [
        geoNearStage,
        { $project: { ...projectFields, dist: 1 } },
        { $skip: skip },
        { $limit: limit },
      ];
      raw = await reviewsCol.aggregate(dataPipeline).toArray();

      // total count
      const countPipeline = [geoNearStage, { $count: "total" }];
      const countDoc = await reviewsCol.aggregate(countPipeline).toArray();
      total = countDoc[0]?.total || 0;
      pages = Math.max(1, Math.ceil(total / limit));
    } else {
      // none / within
      const filter = { ...textFilter };

      if (geoMode === "within" && hasGeo) {
        filter.location = {
          $geoWithin: {
            $centerSphere: [[lng, lat], radiusKm / 6378.1],
          },
        };
      }

      const cursor = reviewsCol
        .find(filter)
        .project(projectFields)
        .sort(sortSpec)
        .skip(skip)
        .limit(limit);

      raw = await cursor.toArray();
      total = await reviewsCol.countDocuments(filter);
      pages = Math.max(1, Math.ceil(total / limit));
    }

    // map to view model
    const fmtDate = (ts) => {
      if (!Number.isFinite(ts)) return "—";
      try {
        // timestamps appear to be seconds; convert to ms if looks like seconds
        const ms = ts < 2_000_000_000 ? ts * 1000 : ts;
        return new Date(ms).toISOString().slice(0, 10);
      } catch {
        return "—";
      }
    };
    const playtimeHours = (m) =>
      Number.isFinite(m) ? Math.round((m / 60) * 10) / 10 : null;

    const items = raw.map((r) => ({
      ...r,
      display: {
        date: fmtDate(r.timestamp_created),
        hours: playtimeHours(r.playtime_forever),
        distanceKm:
          typeof r.dist === "number" ? Number((r.dist / 1000).toFixed(1)) : null,
      },
    }));

    // Load latest comments for this app
    const commentsRaw = await commentsCol
      .find({ appid })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();

    const comments = commentsRaw.map((c) => ({
      username: c.username || "User",
      body: c.body || "",
      createdAt: c.createdAt ? new Date(c.createdAt) : null,
      display: {
        when: c.createdAt
          ? new Date(c.createdAt).toISOString().slice(0, 16).replace("T", " ")
          : "—",
      },
    }));

    res.render("reviews", {
      // header
      gameHeader,
      appid,
      gameName: gameHeader.name,
      gameIcon: iconPath,
      // list + filters
      q,
      sort,
      page,
      limit,
      total,
      pages,
      items,
      geoMode,
      lat,
      lng,
      radiusKm,
      // comments
      comments,
      // for redirects
      currentUrl: req.originalUrl,
      // show auth error if present
      authError: req.query.authError || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal server error");
  }
});

module.exports = router;