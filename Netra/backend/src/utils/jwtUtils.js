const jwt = require("jsonwebtoken");

// Function to generate JWT token
const generateToken = (userId, roleId) => {
  const payload = {
    userId,
    roleId,
  };
  
  if (roleId === 4) {
    return jwt.sign(payload, process.env.JWT_SECRET); // no expiry
  }
  
  // Generate JWT token with payload and secret key
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1D" });

  return token;
};

module.exports = generateToken;
