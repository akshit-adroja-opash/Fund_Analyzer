const mongoose = require("mongoose");

const amcSchema = new mongoose.Schema({
  name: { type: String, required: true },
  website: String,
  logo: String,
  factsheetUrl: String   // 🔥 Moved here
}, { timestamps: true });

module.exports = mongoose.model("AMC", amcSchema);