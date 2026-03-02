const fs = require("fs");
const path = require("path");
const axios = require("axios");

const downloadPDF = async (pdfUrl, fileName) => {
  try {
    const response = await axios({
    url: pdfUrl,
    method: "GET",
    responseType: "stream"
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