const mongoose = require("mongoose");

const setupSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

module.exports = mongoose.model("Setup", setupSchema);
