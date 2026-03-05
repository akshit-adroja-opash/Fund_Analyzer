const cron = require("node-cron");
const AMC = require("../models/amc.model");
const Fund = require("../models/fund.model");
const downloadPDF = require("../services/pdfDownloader.service");
const parsePDF = require("../services/pdfParser.service");
const extractAndStoreHoldings = require("../services/holdingExtractor.service");
const { extractFundNamesWithGenAI } = require("../services/aiExtractor.service");


const DELAY_BETWEEN_FUNDS_MS = 15000;  // 15 seconds between each fund API call
const DELAY_BETWEEN_AMCS_MS = 5000;    // 5 seconds between AMCs

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let isRunning = false;

const performFactsheetUpdate = async () => {
  // Prevent overlapping runs (previous run may still be retrying due to rate limits)
  if (isRunning) {
    console.log("⏭️  Skipping factsheet update — previous run still in progress.");
    return;
  }

  isRunning = true;
  console.log("Running AMC-based factsheet update...");

  try {

    const amcs = await AMC.find();

    for (let i = 0; i < amcs.length; i++) {
      const amc = amcs[i];

      if (!amc.factsheetUrl) continue;

      console.log("Processing AMC:", amc.name);

      const fileName = `${amc._id}_factsheet.pdf`;

      //  Download AMC PDF
      const filePath = await downloadPDF(amc.factsheetUrl, fileName);

      //  Parse entire PDF
      const fullText = await parsePDF(filePath);

      //  Auto-detect and create funds
      console.log("🔍 Auto-detecting funds from PDF...");
      const detectedFunds = await extractFundNamesWithGenAI(fullText);

      if (detectedFunds && detectedFunds.length > 0) {
        for (const df of detectedFunds) {
          // Check if fund exists
          // Ignore case check
          const existingFund = await Fund.findOne({
            name: { $regex: new RegExp(`^${df.name}$`, "i") },
            amc: amc._id
          });

          if (!existingFund) {
            console.log(`✨ Auto-creating new fund: ${df.name} (${df.category})`);
            await Fund.create({
              name: df.name,
              category: df.category || "Equity",
              amc: amc._id
            });
          }
        }
      }

      //  Get funds of this AMC
      const funds = await Fund.find({ amc: amc._id });


      for (let j = 0; j < funds.length; j++) {
        const fund = funds[j];

        console.log("Extracting for fund:", fund.name);

        //  Extract only this fund section
        const fundSection = extractFundSection(fullText, fund.name);

        if (!fundSection) continue;

        await extractAndStoreHoldings(fund._id, fundSection);

        // Wait between fund API calls to avoid rate limits
        if (j < funds.length - 1) {
          console.log(`⏳ Waiting ${DELAY_BETWEEN_FUNDS_MS / 1000}s before next fund...`);
          await sleep(DELAY_BETWEEN_FUNDS_MS);
        }
      }

      // Wait between AMCs
      if (i < amcs.length - 1) {
        console.log(`⏳ Waiting ${DELAY_BETWEEN_AMCS_MS / 1000}s before next AMC...`);
        await sleep(DELAY_BETWEEN_AMCS_MS);
      }
    }

    console.log("AMC factsheet update completed.");

  } catch (error) {
    console.error("Cron Job Error:", error);
  } finally {
    isRunning = false;
  }
};

const runFactsheetUpdate = () => {
  cron.schedule("0 * * * *", () => {  // 🔥 every hour for rate limit protection
    performFactsheetUpdate();
  });
};

module.exports = { runFactsheetUpdate, performFactsheetUpdate };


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

  // Find the end of this fund's section by looking for the next potential fund header
  // Common patterns that indicate start of a new fund section:
  // - Another fund name (in uppercase or title case)
  // - "fund" followed by a new name
  // - Section headers like "Portfolio", "Facts", "Performance" with new names

  // Get text after the selected position
  const textAfterFund = fullText.substring(selectedPos);

  // Look for common patterns that indicate end of holdings section
  // 1. Next fund name appearing as a header (usually followed by "portfolio" or "holdings" or appears on its own line)
  // 2. Section boundaries like "top 10", "complete portfolio", etc.

  // Try to find where the next fund section starts
  // Look for patterns like:
  // - Another fund name in the next 3000 chars followed by portfolio/holdings
  // - "Top 10" or "Portfolio" appearing again

  let endPos = 4000; // Default: reasonable max holdings section size

  // Look for the next occurrence of common section headers that indicate a new fund
  const sectionMarkers = [
    'top 10',
    'complete portfolio',
    'portfolio as on',
    'holdings as on',
    'stock portfolio',
    '\n\n',  // Double newline often indicates new section
  ];

  // Try to find a shorter, more specific section by looking for the end of holdings
  // Look for patterns like numbers at the end of holdings (often total or count)
  const holdingsEndPatterns = [
    /total\s*(\d+\.?\d*)?\s*%/i,
    /\d+\s*stocks?/i,
    /number of holdings/i,
  ];

  // Find where the holdings table likely ends (look for totals or counts within reasonable range)
  const searchRange = Math.min(5000, textAfterFund.length);
  const searchText = textAfterFund.substring(0, searchRange).toLowerCase();

  for (const pattern of holdingsEndPatterns) {
    const match = searchText.match(pattern);
    if (match && match.index) {
      // Found a potential end, but make sure it's not right at the start (within first 500 chars)
      if (match.index > 300 && match.index < endPos) {
        endPos = match.index + 200; // Add some buffer
        break;
      }
    }
  }

  // Extract the section with the calculated end position
  return fullText.substring(selectedPos, selectedPos + endPos);
}
