const express = require("express");
const router = express.Router();
const getBestStocksByCategory = require("../services/stockScoring.service");
const AMC = require("../models/amc.model");
const Fund = require("../models/fund.model");
const downloadPDF = require("../services/pdfDownloader.service");
const parsePDF = require("../services/pdfParser.service");
const extractAndStoreHoldings = require("../services/holdingExtractor.service");

router.get("/best-stocks/:category", async (req, res) => {
    try {
        const category = req.params.category;
        const bestStocks = await getBestStocksByCategory(category);
        res.status(200).json({ success: true, data: bestStocks, category, count: bestStocks.length });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }

});

// Manual trigger for factsheet update
router.post("/trigger-update", async (req, res) => {
    try {
        console.log("Manual factsheet update triggered...");

        const amcs = await AMC.find();

        for (const amc of amcs) {

            if (!amc.factsheetUrl) continue;

            console.log("Processing AMC:", amc.name);

            const fileName = `${amc._id}_factsheet.pdf`;

            // Download AMC PDF
            const filePath = await downloadPDF(amc.factsheetUrl, fileName);

            // Parse entire PDF
            const fullText = await parsePDF(filePath);

            // Get funds of this AMC
            const funds = await Fund.find({ amc: amc._id });

            for (const fund of funds) {

                console.log("Extracting for fund:", fund.name);

                // Extract only this fund section
                const fundSection = extractFundSection(fullText, fund.name);

                if (!fundSection) continue;

                await extractAndStoreHoldings(fund._id, fundSection);
            }
        }

        res.status(200).json({ success: true, message: "Factsheet update completed" });

    } catch (error) {
        console.error("Manual Update Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Helper function to extract fund section (duplicated for the manual endpoint)
function extractFundSection(fullText, fundName) {

    const lowerFullText = fullText.toLowerCase();
    const lowerFundName = fundName.toLowerCase().trim();

    // Find all occurrences of the fund name
    let occurrences = [];
    let pos = lowerFullText.indexOf(lowerFundName);
    while (pos !== -1) {
        occurrences.push(pos);
        pos = lowerFullText.indexOf(lowerFundName, pos + 1);
    }

    if (occurrences.length === 0) {
        console.log(`Fund name ${fundName} not found in PDF`);
        return null;
    }

    // Find the occurrence that contains "portfolio" or "holdings" or "stock" within 1500 chars
    let selectedPos = occurrences[0];
    for (const pos of occurrences) {
        const nextChunk = lowerFullText.substring(pos, pos + 1500);
        if (nextChunk.includes("portfolio") || nextChunk.includes("holding") || nextChunk.includes("stock")) {
            selectedPos = pos;
            break;
        }
    }

    // Get text after the selected position
    const textAfterFund = fullText.substring(selectedPos);

    let endPos = 4000; // Default: reasonable max holdings section size

    // Look for patterns like numbers at the end of holdings (often total or count)
    const holdingsEndPatterns = [
        /total\s*(\d+\.?\d*)?\s*%/i,
        /\d+\s*stocks?/i,
        /number of holdings/i,
    ];

    // Find where the holdings table likely ends
    const searchRange = Math.min(5000, textAfterFund.length);
    const searchText = textAfterFund.substring(0, searchRange).toLowerCase();

    for (const pattern of holdingsEndPatterns) {
        const match = searchText.match(pattern);
        if (match && match.index) {
            if (match.index > 300 && match.index < endPos) {
                endPos = match.index + 200;
                break;
            }
        }
    }

    return fullText.substring(selectedPos, selectedPos + endPos);
}

module.exports = router;


