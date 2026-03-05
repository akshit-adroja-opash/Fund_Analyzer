const Holding = require('../models/holding.model');
const Fund = require('../models/fund.model');
const AMC = require('../models/amc.model');

const compareAMC = async ({ amcNames = [], category = null }) => {

    // get AMCs

    const amcFilters = amcNames.length > 0 ? { name: { $in: amcNames } } : {};
    const amcs = await AMC.find(amcFilters);

    if (amcs.length < 2) {
        throw new Error("At least 2 AMCs are required for comparison");
    }

    const results = {};

    for (const amc of amcs) {

        //filter funds by category if provided
        const fundFilters = { amc: amc._id };

        if (category) {
            fundFilters.category = category;
        }

        const funds = await Fund.find(fundFilters);

        const fundIds = funds.map(f => f._id);

        const holdings = await Holding.find({ fund: { $in: fundIds } });


        // compare holdings
        const  comparison = [];

        const amckeys = Object.keys(results);

        for(let i=0; i<amckeys.length; i++) {
            for(let j=i+1; j<amckeys.length; j++) {

                const amc1 = amckeys[i];
                const amc2 = amckeys[j];

                const stocks1 = results[amc1];
                const stocks2 = results[amc2];

                const commanStocks = stocks1.filter(s => stocks2.includes(s));
                const totalUniqueStocks = new Set([...stocks1, ...stocks2]).size;

                 const similarity =
        totalUnique === 0
          ? 0
          : ((commonStocks.length / totalUnique) * 100).toFixed(2);

      comparisons.push({
        amc1,
        amc2,
        commonStocks: commonStocks.length,
        similarityScore: similarity
      });
    }
  }
}

   return {
    category: category || "All Categories",
    totalAMCs: amcs.length,
    comparisons
   };
};

module.exports = compareAMC;