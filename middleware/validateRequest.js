const { validationResult } = require("express-validator");

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).type("text/plain").send(errors.array()[0].msg);
  }
  return next();
}

module.exports = validateRequest;
