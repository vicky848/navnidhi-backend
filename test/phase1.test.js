const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const temporaryDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), "navnidhi-phase1-")
);
const temporaryDatabasePath = path.join(temporaryDirectory, "phase1.sqlite");

process.env.NAVNIDHI_DB_PATH = temporaryDatabasePath;
process.env.JWT_SECRET = "phase1-isolated-test-secret-with-at-least-32-bytes";
process.env.CORS_ORIGINS = "http://localhost:3000";
process.env.TRUST_PROXY_HOPS = "0";
process.env.ADMIN_EMAIL = "startup-must-not-create@example.com";
process.env.ADMIN_PASSWORD = "startup-bootstrap-disabled-test-only";

const jwt = require("jsonwebtoken");
const { createInitialAdmin } = require("../scripts/bootstrap-admin");
const { app, startServer, database } = require("../server");

function getRow(sql, parameters = []) {
  return new Promise((resolve, reject) => {
    database.get(sql, parameters, (error, row) => {
      if (error) return reject(error);
      resolve(row);
    });
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

function closeDatabase() {
  return new Promise((resolve, reject) => {
    database.close((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
}

test("Phase 1 APIs and bootstrap use only an isolated SQLite database", async (t) => {
  const isolatedPrefix = `${path.resolve(temporaryDirectory)}${path.sep}`;
  assert.ok(
    database.databasePath.toLowerCase().startsWith(isolatedPrefix.toLowerCase()),
    "test database path must be inside the test-created temporary directory"
  );
  assert.notEqual(database.databasePath, path.resolve("database.db"));

  let server;
  t.after(async () => {
    if (server) await closeServer(server);
    await closeDatabase();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });
  server = await startServer(0);

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const request = (route, options = {}) =>
    fetch(`${baseUrl}${route}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Origin: "http://localhost:3000",
      },
    });

  assert.equal((await getRow("SELECT COUNT(*) AS count FROM admins")).count, 0);

  const createAdminResponse = await request("/admin/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "attacker@example.com",
      password: "not-a-bootstrap-password",
    }),
  });
  assert.equal(createAdminResponse.status, 404);
  assert.equal((await getRow("SELECT COUNT(*) AS count FROM admins")).count, 0);

  await assert.rejects(
    createInitialAdmin("admin@example.com", "short"),
    /12 and 72 UTF-8 bytes/
  );
  await createInitialAdmin("admin@example.com", "test-bootstrap-password-123");
  await assert.rejects(
    createInitialAdmin("other@example.com", "another-bootstrap-password-123"),
    /An admin already exists/
  );

  const loginResponse = await request("/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@example.com",
      password: "test-bootstrap-password-123",
    }),
  });
  assert.equal(loginResponse.status, 200);
  const loginData = await loginResponse.json();
  assert.equal(loginData.message, "Login Successful");
  assert.equal(typeof loginData.token, "string");
  assert.equal(loginResponse.headers.get("x-content-type-options"), "nosniff");
  assert.ok(loginResponse.headers.get("ratelimit-policy"));

  const invalidLoginResponse = await request("/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@example.com",
      password: "incorrect-password",
    }),
  });
  assert.equal(invalidLoginResponse.status, 401);
  assert.equal(typeof (await invalidLoginResponse.json()).message, "string");

  const noTokenResponse = await request("/admissions");
  assert.equal(noTokenResponse.status, 401);

  const invalidTokenResponse = await request("/admissions", {
    headers: { Authorization: "Bearer malformed-token" },
  });
  assert.equal(invalidTokenResponse.status, 401);

  const expiredToken = jwt.sign(
    { id: 1, email: "admin@example.com" },
    process.env.JWT_SECRET,
    { expiresIn: "-1s" }
  );
  const expiredTokenResponse = await request("/admissions", {
    headers: { Authorization: `Bearer ${expiredToken}` },
  });
  assert.equal(expiredTokenResponse.status, 401);

  const legacyToken = jwt.sign(
    { id: 1, email: "admin@example.com" },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
  const oldFormatTokenResponse = await request("/admissions", {
    headers: { Authorization: `Bearer ${legacyToken}` },
  });
  assert.equal(oldFormatTokenResponse.status, 200);
  assert.equal(
    oldFormatTokenResponse.headers.get("access-control-allow-origin"),
    "http://localhost:3000"
  );

  const disallowedOriginResponse = await fetch(`${baseUrl}/admissions`, {
    headers: { Origin: "https://not-allowed.example" },
  });
  assert.equal(disallowedOriginResponse.status, 403);

  const invalidAdmissionResponse = await request("/admissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ child_name: "Missing required fields" }),
  });
  assert.equal(invalidAdmissionResponse.status, 400);
  assert.match(await invalidAdmissionResponse.text(), /age|gender|disability/i);
  assert.equal(
    (await getRow("SELECT COUNT(*) AS count FROM admissions")).count,
    0
  );

  const admissionResponse = await request("/admissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      child_name: "Test Child",
      age: "8",
      gender: "Female",
      disability_type: "Other",
      parent_name: "Test Parent",
      mobile_number: "9876543210",
      address: "",
    }),
  });
  assert.equal(admissionResponse.status, 200);
  assert.equal(await admissionResponse.text(), "✅ Admission Added");

  const admissionsResponse = await request("/admissions", {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  const admissions = await admissionsResponse.json();
  assert.equal(admissions.length, 1);
  assert.equal(admissions[0].child_name, "Test Child");

  const invalidContactResponse = await request("/contacts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Contact",
      mobile_number: "123",
      message: "Invalid test input",
    }),
  });
  assert.equal(invalidContactResponse.status, 400);
  assert.equal((await getRow("SELECT COUNT(*) AS count FROM contacts")).count, 0);

  const contactResponse = await request("/contacts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Contact",
      mobile_number: "9876543210",
      message: "Temporary test message",
    }),
  });
  assert.equal(contactResponse.status, 200);
  assert.equal(await contactResponse.text(), "✅ Message Saved");

  const contactsResponse = await request("/contacts", {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  const contacts = await contactsResponse.json();
  assert.equal(contacts.length, 1);
  assert.equal(contacts[0].name, "Test Contact");

  await database.initializeDatabase();
  assert.equal(
    (await getRow("SELECT COUNT(*) AS count FROM admissions")).count,
    1,
    "reinitialization must preserve the test admission record"
  );
  assert.equal(
    (await getRow("SELECT COUNT(*) AS count FROM admins")).count,
    1,
    "reinitialization must not replace or add admin records"
  );

  const deleteResponse = await request(`/admissions/${admissions[0].id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(deleteResponse.status, 200);
  assert.equal(await deleteResponse.text(), "🗑️ Deleted");
});
