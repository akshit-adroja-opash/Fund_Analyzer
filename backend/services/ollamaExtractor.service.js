const axios = require("axios");

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "phi3";

/**
 * Extract mutual fund holdings using Ollama local AI
 * @param {string} text - The text from PDF factsheet to extract holdings from
 * @returns {Promise<Array>} - Array of holdings with stockName and weight
 */
async function extractHoldingsWithOllama(text) {
  try {
    // Limit text to avoid token limits
    const truncatedText = text.substring(0, 8000);

    const prompt = `You are a financial data extractor. Extract ALL stock holdings and their percentage weights from the following mutual fund factsheet text.

Return ONLY a valid JSON array (no markdown, no extra text) in this format:
[
  { "stockName": "Company Name", "weight": 8.5 },
  { "stockName": "Another Company", "weight": 5.2 }
]

Rules:
- Include only actual company/stock names (like HDFC Bank, Reliance Industries, TCS, etc.)
- Weight must be a number between 0 and 100
- Ignore rows like "Total", "Cash", "TREPS", "CBLO", "REPO", dates, ratios, NAV, benchmarks, returns
- If no valid stocks found, return []

Factsheet text:
${truncatedText}`;

    console.log("🤖 Calling Ollama AI for extraction...");

    const response = await axios.post(
      `${OLLAMA_HOST}/api/generate`,
      {
        model: OLLAMA_MODEL,
        prompt: prompt,
        stream: false,
        format: "json"
      },
      {
        timeout: 120000 // 2 minute timeout for local AI
      }
    );

    const aiResponse = response.data.response?.trim() || "[]";

    console.log("🤖 Ollama Raw Response:", aiResponse.substring(0, 200));

    // Parse the JSON response
    try {
      const holdings = JSON.parse(aiResponse);
      console.log(`✅ Ollama Extracted ${holdings.length} holdings`);
      return holdings;
    } catch (parseError) {
      console.error("❌ Ollama JSON Parse Error:", parseError.message);
      console.error("❌ Ollama Response was:", aiResponse.substring(0, 500));
      return [];
    }

  } catch (error) {
    console.error("❌ Ollama Extraction Error:", error.message);
    if (error.code === 'ECONNREFUSED') {
      console.error("❌ Ollama is not running. Start it with: ollama serve");
    }
    return [];
  }
}

/**
 * Extract mutual fund names using Ollama local AI
 * @param {string} text - The text from PDF factsheet to extract fund names from
 * @returns {Promise<Array>} - Array of funds with name and category
 */
async function extractFundNamesWithOllama(text) {
  try {
    const truncatedText = text.substring(0, 25000);

    const prompt = `You are a financial data extractor. Extract the names of ALL mutual funds present in this AMC factsheet document. A mutual fund factsheet lists multiple funds managed by the AMC. Also guess a general category for each fund (e.g., "Equity - Large Cap", "Equity - Mid Cap", "Debt", "Hybrid", etc. Default to "Equity" if unsure).

Return ONLY a valid JSON array (no markdown, no extra text) in this format:
[
  { "name": "Motilal Oswal Midcap Fund", "category": "Equity - Mid Cap" },
  { "name": "Motilal Oswal Flexi Cap Fund", "category": "Equity - Flexi Cap" }
]

Rules:
- Include ONLY actual mutual fund names. Ignore generic terms, index names, or company names (like "HDFC Bank").
- Ensure the JSON is properly formatted.
- If no mutual funds are found, return []

Factsheet text prefix:
${truncatedText}`;

    console.log("🤖 Calling Ollama AI to detect funds...");

    const response = await axios.post(
      `${OLLAMA_HOST}/api/generate`,
      {
        model: OLLAMA_MODEL,
        prompt: prompt,
        stream: false,
        format: "json"
      },
      {
        timeout: 120000
      }
    );

    const aiResponse = response.data.response?.trim() || "[]";

    try {
      const funds = JSON.parse(aiResponse);
      console.log(`✅ Ollama Detected ${funds.length} funds from PDF`);
      return funds;
    } catch (parseError) {
      console.error("❌ Ollama JSON Parse Error (Funds):", parseError.message);
      return [];
    }

  } catch (error) {
    console.error("❌ Ollama Extraction Error (Funds):", error.message);
    return [];
  }
}

module.exports = { extractHoldingsWithOllama, extractFundNamesWithOllama };

