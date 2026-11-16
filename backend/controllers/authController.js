const Joi = require("joi");
const mongoose = require("mongoose");
const User = require("../models/user");
const Setup = require("../models/setUp");
const crypto = require("crypto");
const generateToken = require("../utils/generateToken");

// Login validation schema
const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
});

// Setup Admin validation schema
const setupAdminSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).required(),

  email: Joi.string().trim().lowercase().email().required(),

  password: Joi.string().min(8).required(),

  setupSecret: Joi.string().required(),
});

const login = async (req, res, next) => {
  try {
    // 1. Validate request body
    const { error, value } = loginSchema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.details.map((detail) => detail.message),
      });
    }

    const { email, password } = value;

    // 2. Find user and explicitly include password hash
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 3. Verify password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // 4. Check account activation status
    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Contact Admin.",
      });
    }

    // 5. Generate JWT
    const token = generateToken(user);

    // 6. Send response without password
    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getSetupStatus = async (req, res, next) => {
  try {
    const setup = await Setup.findById("initial-admin");

    return res.status(200).json({
      success: true,
      setupRequired: !setup,
    });
  } catch (error) {
    return next(error);
  }
};

const setupAdmin = async (req, res, next) => {
  let session;

  try {
    // 1. Validate request body
    const { error, value } = setupAdminSchema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: error.details.map((detail) => detail.message),
      });
    }

    const { name, email, password, setupSecret } = value;

    // 2. Get expected secret from environment variables
    const expectedSecret = process.env.ADMIN_SETUP_SECRET;

    if (!expectedSecret) {
      throw new Error("Admin setup secret is not configured");
    }

    // 3. Compare setup secrets securely
    const providedBuffer = Buffer.from(setupSecret);
    const expectedBuffer = Buffer.from(expectedSecret);

    if (
      providedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid setup secret",
      });
    }

    // 4. Start MongoDB session
    session = await mongoose.startSession();

    let admin;

    // 5. Execute operations inside a transaction
    await session.withTransaction(async () => {
      // Claim the one-time setup
      await Setup.create([{ _id: "initial-admin" }], { session });

      // Create the initial Admin
      const createdAdmins = await User.create(
        [
          {
            name,
            email,
            password,
            role: "ADMIN",
          },
        ],
        { session },
      );

      admin = createdAdmins[0];
    });

    // 6. Send success response
    return res.status(201).json({
      success: true,
      message: "Initial Admin account created successfully",
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    });
  } catch (error) {
    // 7. Handle duplicate key errors
    if (error.code === 11000) {
      if (error.keyPattern?._id) {
        return res.status(403).json({
          success: false,
          message: "Initial Admin setup has already been completed",
        });
      }

      if (error.keyPattern?.email) {
        return res.status(409).json({
          success: false,
          message: "Email is already registered",
        });
      }
    }

    return next(error);
  } finally {
    // 8. Always close the session if it was created
    if (session) {
      await session.endSession();
    }
  }
};

module.exports = { login, getSetupStatus, setupAdmin };
