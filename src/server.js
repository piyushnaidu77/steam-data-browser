// src/server.js
require("dotenv").config();
const path = require("path");
const express = require("express");
const morgan = require("morgan");
const session = require("express-session");
const { connect } = require("./db/mongo");
const gamesRouter = require("./routes/games");
const imagesRouter = require("./routes/images");
const reviewsRouter = require("./routes/reviews");
// NEW: auth + comments routers
const authRouter = require("./routes/auth");
const commentsRouter = require("./routes/comments");

const app = express();

// middleware
app.use(morgan("dev"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-secret-change-me",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    },
  })
);

// expose user to views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.use("/static", express.static(path.join(__dirname, "public")));

// view engine setup
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use("/games", gamesRouter);
app.use("/images", imagesRouter);
app.use("/reviews", reviewsRouter);
app.use("/auth", authRouter);
app.use("/comments", commentsRouter);

app.get("/", (req, res) => res.redirect("/games"));

// health route
app.get("/", (req, res) => {
  res.send("<h2>Steam Explorer is running ✅</h2>");
});

const port = process.env.PORT || 3000;

connect()
  .then(() => {
    app.listen(port, () => {
      console.log(`🚀 Server running on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error("❌ Failed to connect to MongoDB:", err);
    process.exit(1);
  });