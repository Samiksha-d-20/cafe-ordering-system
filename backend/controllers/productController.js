const mongoose = require("mongoose");
const Joi = require("joi");
const Product = require("../models/product");
const Category = require("../models/category");

const createProductSchema = Joi.object({
  name: Joi.string().trim().min(1).required(),
  description: Joi.string().trim(),
  price: Joi.number().min(0).required(),
  image: Joi.string().trim(),
  category: Joi.string().required(),
  isAvailable: Joi.boolean(),
  isActive: Joi.boolean(),
});

const updateProductSchema = Joi.object({
  name: Joi.string().trim().min(1),
  description: Joi.string().trim(),
  price: Joi.number().min(0),
  image: Joi.string().trim(),
  category: Joi.string(),
  isAvailable: Joi.boolean(),
  isActive: Joi.boolean(),
})
  .min(1)
  .required();

const getProducts = async (req, res, next) => {
  try {
    const products = await Product.find();

    res.status(200).json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid product ID");
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.findById(id);

    if (!product) {
      const error = new Error("Product not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const { error: validationError, value } = createProductSchema.validate(
      req.body,
      {
        abortEarly: true,
        allowUnknown: false,
      },
    );

    if (validationError) {
      const error = new Error(validationError.details[0].message);
      error.statusCode = 400;
      return next(error);
    }

    if (!mongoose.Types.ObjectId.isValid(value.category)) {
      const error = new Error("Invalid category ID");
      error.statusCode = 400;
      return next(error);
    }

    const categoryExists = await Category.exists({ _id: value.category });

    if (!categoryExists) {
      const error = new Error("Category does not exist");
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.create(value);

    res.status(201).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid product ID");
      error.statusCode = 400;
      return next(error);
    }

    const { error: validationError, value } = updateProductSchema.validate(
      req.body,
      {
        abortEarly: true,
        allowUnknown: false,
      },
    );

    if (validationError) {
      const error = new Error(validationError.details[0].message);
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.findById(id);

    if (!product) {
      const error = new Error("Product not found");
      error.statusCode = 404;
      return next(error);
    }

    // Verify the new category only when it is being changed
    if (value.category !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(value.category)) {
        const error = new Error("Invalid category ID");
        error.statusCode = 400;
        return next(error);
      }

      const categoryExists = await Category.exists({ _id: value.category });

      if (!categoryExists) {
        const error = new Error("Category does not exist");
        error.statusCode = 400;
        return next(error);
      }
    }

    product.set(value);
    await product.save();

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid product ID");
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { isActive: false },
      { new: true, runValidators: true },
    );

    if (!product) {
      const error = new Error("Product not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
