const jwt = require("jsonwebtoken");

function verifyToken(req, res, next) {
  const authorization = req.get("authorization");
  const match = authorization && authorization.match(/^Bearer ([^\s]+)$/i);

  if (!match) {
    return res.status(401).send("Access Denied");
  }

  try {
    const verified = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (
      !verified ||
      typeof verified !== "object" ||
      !Number.isInteger(verified.id) ||
      typeof verified.email !== "string"
    ) {
      return res.status(401).send("Invalid Token");
    }

    req.user = verified;
    return next();
  } catch {
    return res.status(401).send("Invalid Token");
  }
}

module.exports = verifyToken;
