const bcrypt = require("bcrypt");
const { createInterface } = require("node:readline");

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

async function createInitialAdmin(email, password) {
  const normalizedEmail = typeof email === "string" ? email.trim() : "";
  if (!isValidEmail(normalizedEmail)) {
    throw new Error("Enter a valid admin email address.");
  }
  if (
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new Error("Password must be between 12 and 72 UTF-8 bytes.");
  }

  const database = require("../db");
  await database.initializeDatabase();
  const hashedPassword = await bcrypt.hash(password, 12);
  const get = (sql) =>
    new Promise((resolve, reject) => {
      database.get(sql, (error, row) => {
        if (error) return reject(error);
        resolve(row);
      });
    });
  const run = (sql, parameters = []) =>
    new Promise((resolve, reject) => {
      database.run(sql, parameters, (error) => {
        if (error) return reject(error);
        resolve();
      });
    });

  await run("BEGIN IMMEDIATE");
  try {
    const { count } = await get("SELECT COUNT(*) AS count FROM admins");
    if (count !== 0) {
      throw new Error(
        "An admin already exists; bootstrap only works on an empty admin table."
      );
    }

    await run("INSERT INTO admins (email, password) VALUES (?, ?)", [
      normalizedEmail,
      hashedPassword,
    ]);
    await run("COMMIT");
  } catch (error) {
    try {
      await run("ROLLBACK");
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        "Admin bootstrap failed and its transaction could not be rolled back."
      );
    }
    throw error;
  }
}

function readHiddenInput(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== "function") {
      return reject(new Error("Admin bootstrap requires an interactive terminal."));
    }

    let value = "";
    let finished = false;
    const finish = (error) => {
      if (finished) return;
      finished = true;
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
      if (error) return reject(error);
      return resolve(value);
    };

    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          return finish(new Error("Admin bootstrap cancelled."));
        }
        if (character === "\r" || character === "\n") {
          if (value) return finish();
          continue;
        }
        if (character === "\u0008" || character === "\u007f") {
          if (value) {
            value = Array.from(value).slice(0, -1).join("");
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (character >= " ") {
          value += character;
          process.stdout.write("*");
        }
      }
    };

    process.stdout.write(prompt);
    input.setEncoding("utf8");
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

function closeDatabase(database) {
  return new Promise((resolve, reject) => {
    database.close((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

async function runInteractive() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Admin bootstrap requires an interactive terminal.");
  }

  let database;
  try {
    const prompt = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const email = (await prompt.question("Admin email: ")).trim();
    prompt.close();

    const password = await readHiddenInput("Admin password (hidden): ");
    const confirmation = await readHiddenInput("Confirm password (hidden): ");
    if (password !== confirmation) {
      throw new Error("Passwords do not match.");
    }

    await createInitialAdmin(email, password);
    console.log("Initial admin created.");
  } finally {
    if (require.cache[require.resolve("../db")]) {
      database = require("../db");
    }
    if (database) await closeDatabase(database);
  }
}

if (require.main === module) {
  runInteractive().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { createInitialAdmin };
