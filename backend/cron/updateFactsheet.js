const cron = require("node-cron");
const AMC = require("../models/amc.model");
const Fund = require("../models/fund.model");
const downloadPDF = require("../services/pdfDownloader.service");
const parsePDF = require("../services/pdfParser.service");
const extractAndStoreHoldings = require("../services/holdingExtractor.service");

const runFactsheetUpdate = () => {

  cron.schedule("* * * * *", async () => {  // 🔥 every minute for testing

    console.log("Running AMC-based factsheet update...");

    try {

      const amcs = await AMC.find();

      for (const amc of amcs) {

        if (!amc.factsheetUrl) continue;

        console.log("Processing AMC:", amc.name);

        const fileName = `${amc._id}_factsheet.pdf`;

        //  Download AMC PDF
        const filePath = await downloadPDF(amc.factsheetUrl, fileName);

        //  Parse entire PDF
        const fullText = await parsePDF(filePath);

        //  Get funds of this AMC
        const funds = await Fund.find({ amc: amc._id });

        for (const fund of funds) {

          console.log("Extracting for fund:", fund.name);

          //  Extract only this fund section
          const fundSection = extractFundSection(fullText, fund.name);

          if (!fundSection) continue;

          // 5Store holdings for this fund
          await extractAndStoreHoldings(fund._id, fundSection);
        }
      }

      console.log("AMC factsheet update completed.");

    } catch (error) {
      console.error("Cron Job Error:", error);
    }

  });

};

module.exports = runFactsheetUpdate;


function extractFundSection(fullText, fundName) {

  const startIndex = fullText.indexOf(fundName);

  if (startIndex === -1) return null;

  const nextSectionIndex = fullText.indexOf("Fund", startIndex + fundName.length);

  if (nextSectionIndex === -1) {
    return fullText.substring(startIndex);
  }

  return fullText.substring(startIndex, nextSectionIndex);
}