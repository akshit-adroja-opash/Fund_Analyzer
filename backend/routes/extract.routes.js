const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Import existing services
const { extractHoldingsWithOllama, extractFundNamesWithOllama } = require("../services/ollamaExtractor.service");
const { extractHoldingsWithGenAI, extractFundNamesWithGenAI } = require("../services/aiExtractor.service");
const parsePDF = require("../services/pdfParser.service");

/**
 * ============================================
 * MULTER CONFIGURATION
 * ============================================
 * Configure multer for PDF file uploads
 * - Store files in backend/uploads directory
 * - Generate unique filenames to prevent conflicts
 * - Accept only PDF files
 */
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = path.join(__dirname, "..", "uploads");
        // Ensure uploads directory exists
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        // Generate unique filename: timestamp + original name
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

// File filter to accept only PDFs
const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
        cb(null, true);
    } else {
        cb(new Error('Only PDF files are allowed!'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    }
});

/**
 * ============================================
 * TEXT CLEANING FUNCTION
 * ============================================
 * Cleans extracted PDF text to remove noise such as:
 * - Page numbers
 * - Disclaimers
 * - Portfolio turnover ratios
 * - Other irrelevant information
 */
function cleanPDFText(text) {
    let cleaned = text;

    // Remove page numbers (standalone numbers at beginning/end of lines)
    cleaned = cleaned.replace(/^\s*\d+\s*$/gm, '');
    
    // Remove common disclaimer patterns
    const disclaimerPatterns = [
        /mutual fund investments are subject to market risks/i,
        /past performance is not indicative of future results/i,
        /please read the scheme information document/i,
        /risk factor.*disclaimer/i,
        /standard risk factors/i,
        /the factsheet is for information purposes only/i,
    ];
    
    disclaimerPatterns.forEach(pattern => {
        cleaned = cleaned.replace(pattern, '');
    });

    // Remove portfolio turnover and ratio information
    const ratioPatterns = [
        /portfolio turnover[\s:]*[\d.]+%/gi,
        /standard deviation[\s:]*[\d.]+%/gi,
        /beta[\s:]*[\d.]+/gi,
        /sharpe ratio[\s:]*[\d.]+/gi,
        /portfolio turnover ratio[\s:]*[\d.]+%/gi,
        /turnover[\s:]*[\d.]+%/gi,
    ];
    
    ratioPatterns.forEach(pattern => {
        cleaned = cleaned.replace(pattern, '');
    });

    // Remove NAV and benchmark information
    const navPatterns = [
        /NAV.*?[\d,]+\.?\d*/gi,
        /Benchmark.*?\n/gi,
        /BSE SENSEX.*?\n/gi,
        /NIFTY 50.*?\n/gi,
    ];
    
    navPatterns.forEach(pattern => {
        cleaned = cleaned.replace(pattern, '');
    });

    // Remove date patterns (common in factsheets)
    const datePatterns = [
        /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
        /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}\b/gi,
    ];
    
    datePatterns.forEach(pattern => {
        cleaned = cleaned.replace(pattern, '');
    });

    // Remove email addresses and URLs
    cleaned = cleaned.replace(/[\w.-]+@[\w.-]+\.\w+/g, '');
    cleaned = cleaned.replace(/https?:\/\/[^\s]+/g, '');

    // Remove excessive whitespace and newlines
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    cleaned = cleaned.replace(/[ \t]+/g, ' ');

    return cleaned.trim();
}

/**
 * ============================================
 * TOP HOLDINGS EXTRACTION FUNCTION
 * ============================================
 * Detects the section containing "Top Holdings", "Portfolio Holdings", 
 * or "Top 10 Holdings" and extracts company names with their weights
 * 
 * Handles various PDF formats:
 * - "Company Name 8.2%" (space before percentage)
 * - "Company Name Ltd.9.9" (no space, dot before number)
 * - "Company Name Ltd12" (no space, integer percentage)
 * - "Company.9.9" (shorthand format)
 */
function extractTopHoldings(text) {
    // Clean the text first
    const cleanedText = cleanPDFText(text);
    
    // Define patterns to detect holdings section
    const sectionPatterns = [
        /top\s*holdings/i,
        /portfolio\s*holdings/i,
        /top\s*10\s*holdings/i,
        /holdings/i,
        /major\s*holdings/i,
    ];

    let holdingsSection = '';
    let foundSection = false;

    // Find the holdings section
    for (const pattern of sectionPatterns) {
        const match = cleanedText.match(pattern);
        if (match) {
            const startIndex = match.index;
            // Get text from the matched section onwards (take ~3000 chars)
            holdingsSection = cleanedText.substring(startIndex, startIndex + 3000);
            foundSection = true;
            break;
        }
    }

    if (!foundSection) {
        // If no specific section found, use first 4000 chars
        holdingsSection = cleanedText.substring(0, 4000);
    }

    const holdings = [];

    // Exclude patterns for non-company entries
    const excludePatterns = [
        /^(total|cash|treps|cblo|repo|nav|benchmark|return|yield|fund|category|scheme|plan|option|purpose|derivative|net|grand|scrip|weightage)$/i,
        /^\d+$/,
        /^(a|b|c|d|e|f|g|h|i|j|k|l|m|n|o|p|q|r|s|t|u|v|w|x|y|z)$/i,
    ];

    const isExcluded = (name) => excludePatterns.some(pattern => pattern.test(name));

    // Pattern 1: "Company Name 8.2%" - space before percentage
    const pattern1 = /(?:^|\n)\s*(?:\d+\.)?\s*([A-Z][A-Za-z\s&.,'-]+?)\s+(\d{1,2}(?:\.\d{1,2})?)\s*%/gim;
    
    // Pattern 2: "Company Name Ltd.9.9" - no space, dot before number (common in PDFs)
    // This matches: Company Name Ltd.9.9, Company Name Ltd9.9, Company Name.9.9
    const pattern2 = /(?:^|\n)\s*(?:\d+\.)?\s*([A-Za-z][A-Za-z\s&.,'()-]+?(?:\s+(?:Ltd|Limited|Inc|Corp|Company|Holdings))?\.?)\.(\d{1,2}(?:\.\d{1,2})?)(?:\s|$)/gim;

    // Pattern 3: "Company9.9" - company name immediately followed by number
    const pattern3 = /(?:^|\n)\s*(?:\d+\.)?\s*([A-Z][A-Za-z\s&.,'()-]+?)(\d{1,2}\.\d{1,2})(?:\s|$)/gim;

    // Try Pattern 1 first (space-separated)
    let match;
    while ((match = pattern1.exec(holdingsSection)) !== null) {
        const companyName = match[1].trim();
        const weight = match[2].trim();
        
        if (!isExcluded(companyName) && companyName.length > 2) {
            holdings.push({ company: companyName, weight: weight + '%' });
        }
        if (holdings.length >= 15) break;
    }

    // If Pattern 1 didn't find enough, try Pattern 2 (no space - like "Ltd.9.9")
    if (holdings.length < 3) {
        holdings.length = 0; // Clear and try again
        while ((match = pattern2.exec(holdingsSection)) !== null) {
            const companyName = match[1].trim();
            const weight = match[2].trim();
            
            if (!isExcluded(companyName) && companyName.length > 2 && !isNaN(parseFloat(weight))) {
                holdings.push({ company: companyName, weight: weight + '%' });
            }
            if (holdings.length >= 15) break;
        }
    }

    // If still not enough, try Pattern 3
    if (holdings.length < 3) {
        holdings.length = 0;
        while ((match = pattern3.exec(holdingsSection)) !== null) {
            const companyName = match[1].trim();
            const weight = match[2].trim();
            
            if (!isExcluded(companyName) && companyName.length > 2 && !isNaN(parseFloat(weight))) {
                holdings.push({ company: companyName, weight: weight + '%' });
            }
            if (holdings.length >= 15) break;
        }
    }

    // Remove duplicates (same company appearing multiple times)
    const uniqueHoldings = [];
    const seen = new Set();
    for (const h of holdings) {
        const key = h.company.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            uniqueHoldings.push(h);
        }
    }

    return uniqueHoldings.slice(0, 10);
}

/**
 * ============================================
 * API ENDPOINT: POST /api/extract/upload
 * ============================================
 * Upload a PDF factsheet and extract top holdings
 * 
 * Request: Multipart form data with PDF file
 * Response: JSON with holdings array
 * 
 * Example:
 * POST /api/extract/upload
 * Content-Type: multipart/form-data
 * Body: { file: <PDF file> }
 * 
 * Returns:
 * {
 *   "holdings":[
 *     {"company":"Reliance Industries","weight":"8.2%"},
 *     {"company":"HDFC Bank","weight":"7.5%"},
 *     {"company":"ICICI Bank","weight":"6.1%"}
 *   ]
 * }
 */
router.post("/upload", upload.single('file'), async (req, res) => {
    try {
        // Check if file was uploaded
        if (!req.file) {
            return res.status(400).json({ error: "No PDF file uploaded" });
        }

        console.log("📄 Received PDF file:", req.file.originalname);
        console.log("📁 File saved to:", req.file.path);

        // Step 1: Parse PDF to extract text
        const pdfText = await parsePDF(req.file.path);
        
        if (!pdfText || pdfText.trim().length === 0) {
            // Clean up the uploaded file
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: "Could not extract text from PDF" });
        }

        console.log("📃 Extracted PDF text length:", pdfText.length);

        // Step 2: Try regex-based extraction first (fastest)
        let holdings = extractTopHoldings(pdfText);

        // Step 3: If regex extraction didn't find enough holdings, try AI extraction
        if (holdings.length < 3) {
            console.log("🤖 Regex extraction found only", holdings.length, "holdings, trying AI...");
            
            try {
                // Try Ollama first (local AI)
                const aiHoldings = await extractHoldingsWithOllama(pdfText);
                
                if (aiHoldings && aiHoldings.length > 0) {
                    // Convert AI format to our format
                    holdings = aiHoldings.map(h => ({
                        company: h.stockName || h.company || h.name,
                        weight: typeof h.weight === 'number' ? h.weight.toFixed(1) + '%' : h.weight
                    }));
                    console.log("✅ AI extracted", holdings.length, "holdings");
                }
            } catch (aiError) {
                console.log("⚠️ AI extraction failed, using regex results:", aiError.message);
            }
        }

        // Clean up the uploaded file after processing
        try {
            fs.unlinkSync(req.file.path);
            console.log("🗑️ Cleaned up uploaded file");
        } catch (cleanupError) {
            console.warn("⚠️ Failed to cleanup file:", cleanupError.message);
        }

        // Return the results
        if (holdings.length > 0) {
            console.log("✅ Successfully extracted", holdings.length, "top holdings");
            return res.json({ holdings: holdings.slice(0, 10) });
        } else {
            console.log("⚠️ No holdings could be extracted from the PDF");
            return res.status(400).json({ error: "Could not extract holdings from PDF" });
        }

    } catch (error) {
        console.error("❌ PDF Extraction Error:", error);
        
        // Cleanup file on error
        if (req.file && req.file.path) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (cleanupError) {
                // Ignore cleanup errors
            }
        }
        
        res.status(500).json({ error: "Failed to process PDF: " + error.message });
    }
});

/**
 * POST /api/extract/holdings
 * Extract mutual fund holdings from text using Ollama AI
 * Body: { "text": "Top Holdings: Reliance Industries 8%, HDFC Bank 7%, ICICI Bank 6%" }
 */
router.post("/holdings", async (req, res) => {
    try {
        const { text } = req.body;
        
        if (!text) {
            return res.status(400).json({ error: "Text is required" });
        }

        console.log("📥 Received extraction request");
        const holdings = await extractHoldingsWithOllama(text);
        
        res.json({ holdings });
    } catch (error) {
        console.error("❌ Extraction Error:", error);
        res.status(500).json({ error: "AI extraction failed" });
    }
});

/**
 * POST /api/extract/funds
 * Extract mutual fund names from text using Ollama AI
 * Body: { "text": "PDF text content..." }
 */
router.post("/funds", async (req, res) => {
    try {
        const { text } = req.body;
        
        if (!text) {
            return res.status(400).json({ error: "Text is required" });
        }

        console.log("📥 Received fund extraction request");
        const funds = await extractFundNamesWithOllama(text);
        
        res.json({ funds });
    } catch (error) {
        console.error("❌ Fund Extraction Error:", error);
        res.status(500).json({ error: "AI fund extraction failed" });
    }
});

module.exports = router;

