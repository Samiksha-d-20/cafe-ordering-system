const express = require("express");
const {
  login,
  getSetupStatus,
  setupAdmin,
} = require("../controllers/authController");

const router = express.Router();

// Check initial admin setup status
router.get("/setup-status", getSetupStatus);

//Initial admin setup
router.post("/setup-admin", setupAdmin);

// Admin and staff login
router.post("/login", login);

module.exports = router;
