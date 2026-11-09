const mongoose = require("mongoose");
const Joi = require("joi");
const Category = require("../models/category");

const createCategorySchema = Joi.object({
  name: Joi.string().trim().min(1).required(),
  description: Joi.string().trim(),
});

const updateCategorySchema = Joi.object({
  name: Joi.string().trim().min(1),
  description: Joi.string().trim(),
})
  .min(1)
  .required();

const getCategories = async (req, res, next) => {
  try {
    const categories = await Category.find();

    res.status(200).json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid category ID");
      error.statusCode = 400;
      return next(error);
    }

    const category = await Category.findById(id);

    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const { error: validationError, value } = createCategorySchema.validate(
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

    // Case-insensitive duplicate check ("Beverages" vs "beverages")
    const existing = await Category.findOne({ name: value.name }).collation({
      locale: "en",
      strength: 2,
    });

    if (existing) {
      const error = new Error("A category with this name already exists");
      error.statusCode = 409;
      return next(error);
    }

    const category = await Category.create(value);

    res.status(201).json({ success: true, data: category });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = "A category with this name already exists";
    }
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid category ID");
      error.statusCode = 400;
      return next(error);
    }

    const { error: validationError, value } = updateCategorySchema.validate(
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

    const category = await Category.findById(id);

    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      return next(error);
    }

    // Case-insensitive duplicate check, excluding the category being updated
    if (value.name !== undefined) {
      const existing = await Category.findOne({
        name: value.name,
        _id: { $ne: category._id },
      }).collation({
        locale: "en",
        strength: 2,
      });

      if (existing) {
        const error = new Error("A category with this name already exists");
        error.statusCode = 409;
        return next(error);
      }
    }

    category.set(value);
    await category.save();

    res.status(200).json({ success: true, data: category });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = "A category with this name already exists";
    }
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid category ID");
      error.statusCode = 400;
      return next(error);
    }

    const category = await Category.findByIdAndDelete(id);

    if (!category) {
      const error = new Error("Category not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
