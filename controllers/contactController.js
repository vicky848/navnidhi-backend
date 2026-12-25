const database = require("../db");

function addContact(req, res) {
  const { name, mobile_number, message } = req.body;

  database.run(
    "INSERT INTO contacts (name, mobile_number, message) VALUES (?, ?, ?)",
    [name, mobile_number, message || ""],
    (error) => {
      if (error) {
        console.error("Contact insert failed:", error.message);
        return res.status(500).send("Unable to save contact message.");
      }
      return res.status(200).send("✅ Message Saved");
    }
  );
}

function getContacts(req, res) {
  database.all("SELECT * FROM contacts ORDER BY id DESC", [], (error, rows) => {
    if (error) {
      console.error("Contact query failed:", error.message);
      return res.status(500).send("Unable to retrieve contact messages.");
    }
    return res.json(rows);
  });
}

function deleteContact(req, res) {
  database.run(
    "DELETE FROM contacts WHERE id = ?",
    [req.params.id],
    (error) => {
      if (error) {
        console.error("Contact delete failed:", error.message);
        return res.status(500).send("Unable to delete contact message.");
      }
      return res.send("🗑️ Deleted");
    }
  );
}

module.exports = { addContact, getContacts, deleteContact };
