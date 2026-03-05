const Holding = require("../models/holding.model");
const { extractHoldingsWithGenAI } = require("./aiExtractor.service");

const extractAndStoreHoldings = async (fundId, pdfText) => {
  try {
    // Clear existing holdings for this fund
    await Holding.deleteMany({ fund: fundId });

    console.log(`🤖 Using AI (Gemini) to extract holdings for fund: ${fundId}`);

    // Use AI Extractor instead of regex
    const holdings = await extractHoldingsWithGenAI(pdfText);

    if (holdings && holdings.length > 0) {
      const bulkData = holdings.map(h => ({
        fund: fundId,
        stockName: h.stockName,
        weight: h.weight
      }));

      await Holding.insertMany(bulkData);
      console.log(`✅ AI Successfully saved ${bulkData.length} holdings`);
    } else {
      console.log(`❌ AI: No valid holdings found for fund: ${fundId}`);
    }

  } catch (error) {
    console.error("AI Extraction Error:", error);
  }
};

module.exports = extractAndStoreHoldings;
