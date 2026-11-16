const express = require("express");
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require("../controllers/productController");

const { protect, authorize } = require("../middlewares/authMiddleware");

const router = express.Router();

//Public routes
router.get("/", getProducts);
router.get("/:id", getProductById);

//Admin-only routes
router.post("/", protect, authorize("ADMIN"), createProduct);
router.patch("/:id", protect, authorize("ADMIN"), updateProduct);
router.delete("/:id", protect, authorize("ADMIN"), deleteProduct);

module.exports = router;
