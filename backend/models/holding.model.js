const mongoose = require("mongoose");

const holdingSchema = new mongoose.Schema({
    fund: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Fund',
        required: true
    },
    stockName: { type: String, required: true },
    weight: {
        type: Number,
    },
    sector: String
}, { timestamps: true });

module.exports = mongoose.model("Holding", holdingSchema);


