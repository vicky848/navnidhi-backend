const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { body } = require("express-validator");
const { loginAdmin } = require("../controllers/adminController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please try again later." },
});

router.post(
  "/login",
  loginLimiter,
  body("email")
    .isString()
    .withMessage("Enter a valid email address.")
    .bail()
    .trim()
    .isEmail()
    .withMessage("Enter a valid email address."),
  body("password")
    .isString()
    .withMessage("Email and password are required.")
    .bail()
    .isLength({ min: 1, max: 256 })
    .withMessage("Email and password are required."),
  validateRequest,
  loginAdmin
);

module.exports = router;
