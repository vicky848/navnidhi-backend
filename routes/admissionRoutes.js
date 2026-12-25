const express = require("express");
const { body, param } = require("express-validator");
const verifyToken = require("../middleware/auth");
const validateRequest = require("../middleware/validateRequest");
const {
  addAdmission,
  getAdmissions,
  deleteAdmission,
} = require("../controllers/admissionController");

const router = express.Router();

router.post(
  "/",
  body("child_name")
    .isString()
    .withMessage("Enter the child's name.")
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("Child name must be between 2 and 120 characters."),
  body("age")
    .isInt({ min: 1, max: 50 })
    .withMessage("Age must be a whole number between 1 and 50.")
    .bail()
    .toInt(),
  body("gender")
    .isString()
    .withMessage("Select a gender.")
    .bail()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage("Select a valid gender."),
  body("disability_type")
    .isString()
    .withMessage("Select a disability type.")
    .bail()
    .trim()
    .isLength({ min: 1, max: 150 })
    .withMessage("Select a valid disability type."),
  body("parent_name")
    .isString()
    .withMessage("Enter a parent or guardian name.")
    .bail()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage("Parent or guardian name must be 1 to 120 characters."),
  body("mobile_number")
    .isString()
    .withMessage("Enter a valid 10-digit mobile number.")
    .bail()
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Enter a valid 10-digit mobile number."),
  body("address")
    .optional()
    .isString()
    .withMessage("Address must be text.")
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Address must be 500 characters or fewer."),
  validateRequest,
  addAdmission
);

router.get("/", verifyToken, getAdmissions);
router.delete(
  "/:id",
  verifyToken,
  param("id").isInt({ min: 1 }).withMessage("Invalid admission ID."),
  validateRequest,
  deleteAdmission
);

module.exports = router;
