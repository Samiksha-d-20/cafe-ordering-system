const crypto = require("crypto");
const mongoose = require("mongoose");
const Joi = require("joi");
const Table = require("../models/table");
const Order = require("../models/order");

// Orders in these statuses are still in progress
const ACTIVE_ORDER_STATUSES = ["PLACED", "ACCEPTED", "PREPARING", "READY"];

const createTableSchema = Joi.object({
  tableNumber: Joi.number().integer().min(1).required(),
});

const updateTableSchema = Joi.object({
  tableNumber: Joi.number().integer().min(1),
  isActive: Joi.boolean(),
})
  .min(1)
  .required();

const createTable = async (req, res, next) => {
  try {
    const { error: validationError, value } = createTableSchema.validate(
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

    const existingTable = await Table.findOne({
      tableNumber: value.tableNumber,
    });

    if (existingTable) {
      const error = new Error("A table with this table number already exists");
      error.statusCode = 409;
      return next(error);
    }

    // Generated on the backend only; the client never provides it
    const identifier = `tbl_${crypto.randomBytes(8).toString("hex")}`;

    const table = await Table.create({
      tableNumber: value.tableNumber,
      identifier,
    });

    res.status(201).json({ success: true, data: table });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message =
        "A table with this table number or identifier already exists";
    }
    next(error);
  }
};

const getTables = async (req, res, next) => {
  try {
    // Includes both active and inactive tables for Admin/Staff management
    const tables = await Table.find();

    res.status(200).json({ success: true, data: tables });
  } catch (error) {
    next(error);
  }
};

const getTableById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid table ID");
      error.statusCode = 400;
      return next(error);
    }

    const table = await Table.findById(id);

    if (!table) {
      const error = new Error("Table not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

const getTableByIdentifier = async (req, res, next) => {
  try {
    const { identifier } = req.params;

    // Only active tables can be found through their QR identifier
    const table = await Table.findOne({ identifier, isActive: true });

    if (!table) {
      const error = new Error("Table not found");
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

const updateTable = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid table ID");
      error.statusCode = 400;
      return next(error);
    }

    const { error: validationError, value } = updateTableSchema.validate(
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

    const table = await Table.findById(id);

    if (!table) {
      const error = new Error("Table not found");
      error.statusCode = 404;
      return next(error);
    }

    // Duplicate table number check, excluding the table being updated
    if (value.tableNumber !== undefined) {
      const existingTable = await Table.findOne({
        tableNumber: value.tableNumber,
        _id: { $ne: table._id },
      });

      if (existingTable) {
        const error = new Error(
          "A table with this table number already exists",
        );
        error.statusCode = 409;
        return next(error);
      }
    }

    // A table with an in-progress order cannot be deactivated
    if (value.isActive === false) {
      const activeOrder = await Order.exists({
        table: table._id,
        status: { $in: ACTIVE_ORDER_STATUSES },
      });

      if (activeOrder) {
        const error = new Error(
          "Cannot deactivate a table that has an active order",
        );
        error.statusCode = 409;
        return next(error);
      }
    }

    table.set(value);
    await table.save();

    res.status(200).json({ success: true, data: table });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = "A table with this table number already exists";
    }
    next(error);
  }
};

const deactivateTable = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid table ID");
      error.statusCode = 400;
      return next(error);
    }

    const table = await Table.findById(id);

    if (!table) {
      const error = new Error("Table not found");
      error.statusCode = 404;
      return next(error);
    }

    const activeOrder = await Order.exists({
      table: table._id,
      status: { $in: ACTIVE_ORDER_STATUSES },
    });

    if (activeOrder) {
      const error = new Error(
        "Cannot deactivate a table that has an active order",
      );
      error.statusCode = 409;
      return next(error);
    }

    // Soft delete: the document, identifier and order history are kept
    table.isActive = false;
    await table.save();

    res.status(200).json({ success: true, data: table });
  } catch (error) {
    next(error);
  }
};

const permanentlyDeleteTable = async (req, res, next) => {
  try {
    const { id } = req.params;

    // 1. Validate table ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error("Invalid table ID");
      error.statusCode = 400;
      return next(error);
    }

    // 2. Find the table
    const table = await Table.findById(id);

    if (!table) {
      const error = new Error("Table not found");
      error.statusCode = 404;
      return next(error);
    }

    // 3. Check whether the table has any associated orders
    const existingOrder = await Order.exists({
      table: table._id,
    });

    if (existingOrder) {
      const error = new Error(
        "Cannot permanently delete a table with associated orders. Deactivate it instead.",
      );
      error.statusCode = 409;
      return next(error);
    }

    // 4. Permanently delete the table
    await Table.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "Table permanently deleted",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTable,
  getTables,
  getTableById,
  getTableByIdentifier,
  updateTable,
  deactivateTable,
  permanentlyDeleteTable,
};
