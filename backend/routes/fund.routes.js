const express = require("express");
const router = express.Router();

const {
    createFund,
    getAllFunds,
    getFundsByCategory,
    getFundHoldings,
    getFundById
} = require("../controllers/fund.controller");

// Create a new Fund
router.post("/", createFund);

// Get all Funds
router.get("/", getAllFunds);

// Get Funds by Category (using specific /category/ prefix)
router.get("/category/:category", getFundsByCategory);

// Get a single Fund by ID
router.get("/:id", getFundById);

// Get Holdings by Fund ID
router.get("/:id/holdings", getFundHoldings);

module.exports = router;
