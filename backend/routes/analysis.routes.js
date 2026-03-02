const express = require("express");
const router = express.Router();
const getBestStocksByCategory = require("../services/stockScoring.service");

router.get("/best-stocks/:category", async (req, res) => {
    try{
        const category = req.params.category;
        const bestStocks = await getBestStocksByCategory(category);
        res.status(200).json({ success: true, data: bestStocks , category, count:bestStocks.length});
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }

});

module.exports = router;


    