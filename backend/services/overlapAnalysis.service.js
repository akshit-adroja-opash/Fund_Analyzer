const Holding = require("../models/holding.model");
const Fund = require("../models/fund.model");

const getOverLappingStocks = async (amcId = null) => {
    try {

        // Build match condition - filter by AMC if provided
        const matchCondition = amcId ? { amc: amcId } : {};

        // First get fund IDs that match the criteria
        const funds = await Fund.find(matchCondition).select('_id');
        const fundIds = funds.map(f => f._id);

        const result = await Holding.aggregate([
            {
                $match: {
                    fund: { $in: fundIds }
                }
            },
            {
                $lookup: {
                    from: "funds",
                    localField: "fund",
                    foreignField: "_id",
                    as: "fundDetails"
                }
            },
            {
                $unwind: "$fundDetails"
            },
            {
                $group: {
                    _id: "$stockName",
                    totalWeight: { $sum: "$weight" },
                    avgWeight: { $avg: "$weight" },
                    funds: { $addToSet: "$fund" },
                    amcs: { $addToSet: "$fundDetails.amc" }
                }
            },
            {
                $project: {
                    stock: "$_id",
                    totalWeight: 1,
                    avgWeight: 1,
                    fundCount: { $size: "$funds" },
                    amcCount: { $size: "$amcs" },
                    _id: 0
                }
            },
            {
                $sort: { fundCount: -1, totalWeight: -1 }
            }
        ]);

        return result;

    } catch (error) {
        console.error("Stock Overlapping Error:", error);
        throw error;
    }
};
module.exports = getOverLappingStocks;
