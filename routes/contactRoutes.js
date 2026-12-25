const express = require("express");
const { body, param } = require("express-validator");
const verifyToken = require("../middleware/auth");
const validateRequest = require("../middleware/validateRequest");
const {
  addContact,
  getContacts,
  deleteContact,
} = require("../controllers/contactController");

const router = express.Router();

router.post(
  "/",
  body("name")
    .isString()
    .withMessage("Enter your name.")
    .bail()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage("Name must be 1 to 120 characters."),
  body("mobile_number")
    .isString()
    .withMessage("Enter a valid 10-digit mobile number.")
    .bail()
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Enter a valid 10-digit mobile number."),
  body("message")
    .optional()
    .isString()
    .withMessage("Message must be text.")
    .bail()
    .trim()
    .isLength({ max: 1500 })
    .withMessage("Message must be 1500 characters or fewer."),
  validateRequest,
  addContact
);

router.get("/", verifyToken, getContacts);
router.delete(
  "/:id",
  verifyToken,
  param("id").isInt({ min: 1 }).withMessage("Invalid contact ID."),
  validateRequest,
  deleteContact
);

module.exports = router;
