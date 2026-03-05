const fs = require("fs");
const path = require("path");
const axios = require("axios");

const downloadPDF = async (pdfUrl, fileName) => {
  try {
    // Extract base domain for Referer header
    const urlObj = new URL(pdfUrl);
    const referer = `${urlObj.protocol}//${urlObj.host}/`;

    const response = await axios({
      url: pdfUrl,
      method: "GET",
      responseType: "stream",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/pdf,text/html,application/xhtml+xml,*/*;q=0.8",
        "Referer": referer,
        "Connection": "keep-alive",
      },
      maxRedirects: 5,
      timeout: 30000,
    });

    const uploadPath = path.join(__dirname, "..", "uploads", fileName);
    const writer = fs.createWriteStream(uploadPath);

    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
        writer.on("finish", () =>{
            console.log("PDF downloaded successfully:", uploadPath);
            resolve(uploadPath);
        });
        writer.on("error", reject);
    });
  } catch (error) {
    console.error("Error downloading PDF:", error);
    throw error;
  }
};

module.exports = downloadPDF;