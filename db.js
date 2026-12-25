const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();

const databasePath = path.resolve(
  process.env.NAVNIDHI_DB_PATH || "database.db"
);
const db = new sqlite3.Database(databasePath);

function run(sql) {
  return new Promise((resolve, reject) => {
    db.run(sql, (error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

let initialization;

function initializeDatabase() {
  if (!initialization) {
    initialization = (async () => {
      await run(`CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT
      )`);
      await run(`CREATE TABLE IF NOT EXISTS admissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        child_name TEXT,
        age INTEGER,
        gender TEXT,
        disability_type TEXT,
        parent_name TEXT,
        mobile_number TEXT,
        address TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);
      await run(`CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        mobile_number TEXT,
        message TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }

  return initialization;
}

db.initializeDatabase = initializeDatabase;
db.databasePath = databasePath;

module.exports = db;
