const express = require("express");
const {
  createStaff,
  getStaff,
  getStaffById,
  updateStaff,
  resetStaffPassword,
  deactivateStaff,
  activateStaff,
} = require("../controllers/userController");
const { protect, authorize } = require("../middlewares/authMiddleware");

const router = express.Router();

// ADMIN-only routes
router.post("/", protect, authorize("ADMIN"), createStaff);
router.get("/", protect, authorize("ADMIN"), getStaff);
router.get("/:id", protect, authorize("ADMIN"), getStaffById);
router.patch("/:id", protect, authorize("ADMIN"), updateStaff);
router.patch("/:id/password", protect, authorize("ADMIN"), resetStaffPassword);
router.patch("/:id/deactivate", protect, authorize("ADMIN"), deactivateStaff);
router.patch("/:id/activate", protect, authorize("ADMIN"), activateStaff);

module.exports = router;
