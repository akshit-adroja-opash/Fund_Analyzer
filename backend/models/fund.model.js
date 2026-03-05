const mongoose = require('mongoose');

const fundSchema = new mongoose.Schema({
    name: { type: String, required: true },
    category: { type: String, required: true },
    aum: { type: Number },
    factsheetUrl: { type: String },
    amc: { type: mongoose.Schema.Types.ObjectId, ref: 'AMC', required: true }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Virtual for holdings
fundSchema.virtual('holdings', {
    ref: 'Holding',
    localField: '_id',
    foreignField: 'fund'
});

module.exports = mongoose.model('Fund', fundSchema);