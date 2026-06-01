// src/db/mongo.js
const { MongoClient, GridFSBucket } = require("mongodb");

let client;
let db;
let gridfs;

/**
 * Connects once and reuses the same client.
 */
async function connect() {
  if (db) return { db, gridfs };

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI not set in .env");

  client = new MongoClient(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  await client.connect();
  db = client.db(); // uses the db from URI (steam)
  gridfs = new GridFSBucket(db, { bucketName: "fs" });

  console.log("✅ Connected to MongoDB");
  return { db, gridfs };
}

/**
 * Gracefully close connection (optional for shutdown hooks)
 */
async function close() {
  if (client) await client.close();
  client = null;
  db = null;
  gridfs = null;
  console.log("🔌 MongoDB connection closed");
}

module.exports = { connect, close };
