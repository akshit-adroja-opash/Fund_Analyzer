const express = require("express");
const router = express.Router();

const {
    createFund,
    getAllFunds,
    getFundsByCategory,
    getFundHoldings
}= require("../controllers/fund.controller");

// Create a new Fund
router.post("/", createFund);

// Get all Funds
router.get("/", getAllFunds);

// Get Funds by Category
router.get("/:category", getFundsByCategory);

// Get Holdings by Fund ID
router.get("/:id/holdings", getFundHoldings);

module.exports = router;
