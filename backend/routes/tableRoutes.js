const express = require("express");
const {
  createTable,
  getTables,
  getTableById,
  getTableByIdentifier,
  updateTable,
  deactivateTable,
  permanentlyDeleteTable,
} = require("../controllers/tableController");

const { protect, authorize } = require("../middlewares/authMiddleware");
const router = express.Router();

//Public route - Customer QR scanning
router.get("/identifier/:identifier", getTableByIdentifier);

//Admin-only routes
router.post("/", protect, authorize("ADMIN"), createTable);
router.get("/", protect, authorize("ADMIN"), getTables);
router.get("/:id", protect, authorize("ADMIN"), getTableById);
router.patch("/:id", protect, authorize("ADMIN"), updateTable);
router.delete("/:id", protect, authorize("ADMIN"), deactivateTable);
router.delete(
  "/:id/permanent",
  protect,
  authorize("ADMIN"),
  permanentlyDeleteTable,
);

module.exports = router;
