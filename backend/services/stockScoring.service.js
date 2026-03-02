const Fund = require("../models/fund.model");
const Holding = require("../models/holding.model");

const getBestStocksByCategory = async (category) => {
  try {

    const funds = await Fund.find({ category });

    const fundIds = funds.map(fund => fund._id);

    if (fundIds.length === 0) {
      return [];
    }

    const result = await Holding.aggregate([
      {
        $match: { fund: { $in: fundIds } }
      },
      {
        $group: {
          _id: "$stockName",
          totalWeight: { $sum: "$weight" },
          avgWeight: { $avg: "$weight" },
          fundCount: { $sum: 1 }
        }
      },
      {
        $sort: { totalWeight: -1 }
      }
    ]);

    return result;

  } catch (error) {
    console.error("Stock Scoring Error:", error);
    throw error;
  }
};

module.exports = getBestStocksByCategory;