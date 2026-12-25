const bcrypt = require("bcrypt");
const database = require("../db");
const jwt = require("jsonwebtoken");

async function loginAdmin(req, res, next) {
  try {
    const user = await new Promise((resolve, reject) => {
      database.get(
        "SELECT * FROM admins WHERE email = ?",
        [req.body.email],
        (error, row) => {
          if (error) return reject(error);
          resolve(row);
        }
      );
    });

    if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d", algorithm: "HS256" }
    );

    return res.json({
      message: "Login Successful",
      token,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { loginAdmin };
