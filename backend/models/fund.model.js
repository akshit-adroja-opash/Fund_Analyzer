const mongoose = require('mongoose');

const fundSchema = new mongoose.Schema({
    name: { type: String, required: true },
    category: { type: String, required: true },
    aum:{ type: Number},
    factsheetUrl:{ type: String},
    amc: { type: mongoose.Schema.Types.ObjectId, ref: 'AMC', required: true }
 }, { timestamps: true });

module.exports = mongoose.model('Fund', fundSchema);