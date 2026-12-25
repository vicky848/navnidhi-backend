const database = require("../db");

function addAdmission(req, res) {
  const {
    child_name,
    age,
    gender,
    disability_type,
    parent_name,
    mobile_number,
    address,
  } = req.body;

  database.run(
    `INSERT INTO admissions
      (child_name, age, gender, disability_type, parent_name, mobile_number, address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      child_name,
      age,
      gender,
      disability_type,
      parent_name,
      mobile_number,
      address || "",
    ],
    (error) => {
      if (error) {
        console.error("Admission insert failed:", error.message);
        return res.status(500).send("Unable to save admission.");
      }
      return res.status(200).send("✅ Admission Added");
    }
  );
}

function getAdmissions(req, res) {
  database.all("SELECT * FROM admissions ORDER BY id DESC", [], (error, rows) => {
    if (error) {
      console.error("Admission query failed:", error.message);
      return res.status(500).send("Unable to retrieve admissions.");
    }
    return res.json(rows);
  });
}

function deleteAdmission(req, res) {
  database.run(
    "DELETE FROM admissions WHERE id = ?",
    [req.params.id],
    (error) => {
      if (error) {
        console.error("Admission delete failed:", error.message);
        return res.status(500).send("Unable to delete admission.");
      }
      return res.send("🗑️ Deleted");
    }
  );
}

module.exports = { addAdmission, getAdmissions, deleteAdmission };
