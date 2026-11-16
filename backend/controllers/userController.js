const mongoose = require("mongoose");
const Joi = require("joi");
const User = require("../models/user");

// Create Staff validation schema
const createStaffSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().min(8).required(),
});

// Update Staff details validation schema (only name and email)
const updateStaffSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50),
  email: Joi.string().trim().lowercase().email(),
})
  .min(1)
  .required();

// Reset Staff password validation schema
const resetPasswordSchema = Joi.object({
  password: Joi.string().min(8).required(),
});

// Returns only the fields that are safe to send to the client
const toSafeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const createStaff = async (req, res, next) => {
  try {
    // 1. Validate request body
    const { error, value } = createStaffSchema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.details.map((detail) => detail.message),
      });
    }

    const { name, email, password } = value;

    // 2. Check whether email is already registered
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    // 3. Create Staff account
    const staff = await User.create({
      name,
      email,
      password,
      role: "STAFF",
    });

    // 4. Send response without password
    return res.status(201).json({
      success: true,
      message: "Staff account created successfully",
      user: {
        id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        isActive: staff.isActive,
      },
    });
  } catch (error) {
    // Handle duplicate email in case of concurrent requests
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return next(error);
  }
};

const getStaff = async (req, res, next) => {
  try {
    // Includes both active and deactivated staff; ADMIN accounts are excluded
    const staffMembers = await User.find({ role: "STAFF" });

    return res.status(200).json({
      success: true,
      users: staffMembers.map(toSafeUser),
    });
  } catch (error) {
    return next(error);
  }
};

const getStaffById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const staff = await User.findOne({ _id: id, role: "STAFF" });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: toSafeUser(staff),
    });
  } catch (error) {
    return next(error);
  }
};

const updateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;

    // 1. Validate ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    // 2. Validate request body (unknown fields such as role are rejected)
    const { error, value } = updateStaffSchema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.details.map((detail) => detail.message),
      });
    }

    // 3. Find the STAFF account
    const staff = await User.findOne({ _id: id, role: "STAFF" });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    // 4. Check whether the new email belongs to another user
    if (value.email !== undefined) {
      const existingUser = await User.findOne({
        email: value.email,
        _id: { $ne: staff._id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "Email is already registered",
        });
      }
    }

    // 5. Save the changes
    staff.set(value);
    await staff.save();

    return res.status(200).json({
      success: true,
      message: "Staff account updated successfully",
      user: toSafeUser(staff),
    });
  } catch (error) {
    // Handle duplicate email in case of concurrent requests
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return next(error);
  }
};

const resetStaffPassword = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const { error, value } = resetPasswordSchema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.details.map((detail) => detail.message),
      });
    }

    const staff = await User.findOne({ _id: id, role: "STAFF" });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    // .save() runs the pre("save") hook, which hashes the new password
    staff.password = value.password;
    await staff.save();

    return res.status(200).json({
      success: true,
      message: "Staff password reset successfully",
    });
  } catch (error) {
    return next(error);
  }
};

const deactivateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const staff = await User.findOne({ _id: id, role: "STAFF" });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    // Already deactivated: nothing to update
    if (staff.isActive === false) {
      return res.status(200).json({
        success: true,
        message: "Staff account is already deactivated",
        user: toSafeUser(staff),
      });
    }

    staff.isActive = false;
    await staff.save();

    return res.status(200).json({
      success: true,
      message: "Staff account deactivated successfully",
      user: toSafeUser(staff),
    });
  } catch (error) {
    return next(error);
  }
};

const activateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const staff = await User.findOne({ _id: id, role: "STAFF" });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff not found",
      });
    }

    // Already active: nothing to update
    if (staff.isActive) {
      return res.status(200).json({
        success: true,
        message: "Staff account is already active",
        user: toSafeUser(staff),
      });
    }

    staff.isActive = true;
    await staff.save();

    return res.status(200).json({
      success: true,
      message: "Staff account activated successfully",
      user: toSafeUser(staff),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createStaff,
  getStaff,
  getStaffById,
  updateStaff,
  resetStaffPassword,
  deactivateStaff,
  activateStaff,
};
