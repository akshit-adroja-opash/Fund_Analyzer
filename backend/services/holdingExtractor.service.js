const Holding = require("../models/holding.model");

const extractAndStoreHoldings = async (fundId, pdfText) => {
  try {

    await Holding.deleteMany({ fund: fundId });

    // Regex to match: StockName 5.67%
    const regex = /([A-Za-z &.-]+)\s+(\d+\.\d+)%/g;

    let match;

   while ((match = regex.exec(pdfText)) !== null) {

  const stockName = match[1] ? match[1].trim() : "";
  const weight = match[2] ? parseFloat(match[2]) : null;

  // Skip invalid matches
  if (!stockName || !weight) continue;

  await Holding.create({
    fund: fundId,
    stockName,
    weight
  });
}

    console.log("Holdings updated for fund:", fundId);

  } catch (error) {
    console.error("Holding Extraction Error:", error);
  }
};

module.exports = extractAndStoreHoldings;