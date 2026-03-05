const axios = require("axios");

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "phi3";

const MAX_RETRIES = 5;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getRetryDelay(error, attempt) {
  // Try to parse "Please retry in XX.XXs" from the error message
  const match = error.message && error.message.match(/retry in (\d+\.?\d*)/i);
  if (match) {
    return parseFloat(match[1]) * 1000; // convert seconds to ms
  }
  // Exponential backoff: 15s, 30s, 60s, 120s, 240s
  return Math.min(15000 * Math.pow(2, attempt), 240000);
}

async function extractHoldingsWithGenAI(text) {
  // Limit text to first 8000 chars to avoid token limits. 
  // Keep it conservative for local AI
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

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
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

      console.log("🤖 AI Raw Response:", aiResponse.substring(0, 200));

      // Parse the JSON response
      try {
        const holdings = JSON.parse(aiResponse);
        console.log(`✅ AI Extracted ${holdings.length} holdings`);
        return holdings;
      } catch (parseError) {
        console.error("❌ AI JSON Parse Error:", parseError.message);
        console.error("❌ AI Response was:", aiResponse.substring(0, 500));
        return [];
      }

    } catch (error) {
      const isRateLimit = error.response?.status === 429 || (error.message && error.message.includes('429'));

      if (isRateLimit && attempt < MAX_RETRIES) {
        const delayMs = getRetryDelay(error, attempt);
        console.warn(`⏳ Rate limited (attempt ${attempt + 1}/${MAX_RETRIES + 1}). Retrying in ${(delayMs / 1000).toFixed(1)}s...`);
        await sleep(delayMs);
        continue;
      }

      console.error("❌ AI Extraction Error:", error.message);
      if (error.code === 'ECONNREFUSED') {
        console.error("❌ Ollama is not running. Start it with: ollama serve");
      }
      return [];
    }
  }

  return [];
}

async function extractFundNamesWithGenAI(text) {
  // Limit text to first 25000 chars which should contain index/table of contents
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

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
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
        console.log(`✅ AI Detected ${funds.length} funds from PDF`);
        return funds;
      } catch (parseError) {
        console.error("❌ AI JSON Parse Error (Funds):", parseError.message);
        return [];
      }

    } catch (error) {
      const isRateLimit = error.response?.status === 429 || (error.message && error.message.includes('429'));

      if (isRateLimit && attempt < MAX_RETRIES) {
        const delayMs = getRetryDelay(error, attempt);
        console.warn(`⏳ Rate limited (attempt ${attempt + 1}/${MAX_RETRIES + 1}). Retrying in ${(delayMs / 1000).toFixed(1)}s...`);
        await sleep(delayMs);
        continue;
      }

      console.error("❌ AI Extraction Error (Funds):", error.message);
      return [];
    }
  }

  return [];
}

module.exports = { extractHoldingsWithGenAI, extractFundNamesWithGenAI };

