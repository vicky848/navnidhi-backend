if (require.main === module) {
  require("dotenv").config();
}

const cors = require("cors");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const helmet = require("helmet");
const database = require("./db");

function getAllowedOrigins() {
  const configuredOrigins = process.env.CORS_ORIGINS;
  if (!configuredOrigins) return [];

  return configuredOrigins.split(",").map((value) => {
    const origin = value.trim();
    if (!origin || origin === "*") {
      throw new Error("CORS_ORIGINS must contain explicit HTTP(S) origins.");
    }

    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error("CORS_ORIGINS contains an invalid origin.");
    }

    if (
      !["http:", "https:"].includes(parsed.protocol) ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash ||
      parsed.username ||
      parsed.password
    ) {
      throw new Error("CORS_ORIGINS must contain origins without paths.");
    }

    return parsed.origin;
  });
}

function validateRuntimeConfig() {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || Buffer.byteLength(jwtSecret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes.");
  }

  if (getAllowedOrigins().length === 0) {
    throw new Error("Configure at least one origin in CORS_ORIGINS.");
  }

  const proxyHops = process.env.TRUST_PROXY_HOPS || "0";
  if (!/^\d+$/.test(proxyHops)) {
    throw new Error("TRUST_PROXY_HOPS must be a non-negative integer.");
  }

  return Number(proxyHops);
}

const allowedOrigins = getAllowedOrigins();
const app = express();

app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 0));
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin denied."));
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  })
);
app.use(express.json({ limit: "32kb" }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many requests. Please try again later." },
  })
);

app.use("/admin", require("./routes/adminRoutes"));
app.use("/admissions", require("./routes/admissionRoutes"));
app.use("/contacts", require("./routes/contactRoutes"));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.message === "CORS origin denied.") {
    return res.status(403).json({ message: "Origin not allowed." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).send("Request body too large.");
  }
  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).send("Invalid JSON request body.");
  }

  console.error("Request failed:", error.message);
  return res.status(500).send("Internal server error.");
});

async function startServer(port = process.env.PORT || 5000) {
  const proxyHops = validateRuntimeConfig();
  app.set("trust proxy", proxyHops);
  await database.initializeDatabase();

  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => resolve(server));
    server.once("error", reject);
  });
}

if (require.main === module) {
  startServer()
    .then(() => console.log(`Server running on port ${process.env.PORT || 5000}`))
    .catch(async (error) => {
      console.error("Server startup failed:", error.message);
      await new Promise((resolve) => database.close(() => resolve()));
      process.exitCode = 1;
    });
}

module.exports = { app, startServer, validateRuntimeConfig, database };
