const express = require("express");
const router = express.Router();
const getOverLappingStocks = require("../services/overlapAnalysis.service");

router.get("/overlap", async (req, res) => {
  try {
    const amcId = req.query.amcId || null;
    const data = await getOverLappingStocks(amcId);

    res.status(200).json({
      success: true,
      count: data.length,
      data
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
