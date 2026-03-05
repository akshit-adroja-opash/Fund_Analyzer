const express = require("express");
const router = express.Router();

const {
    createAMC,
    getAllAMCs,
    getAMCById,
    triggerFactsheetUpdate
} = require("../controllers/amc.controller");

// Trigger manual factsheet update
router.post("/update-factsheet", triggerFactsheetUpdate);

// Create a new AMC
router.post("/", createAMC);

// Get all AMCs
router.get("/", getAllAMCs);

// Get AMC by ID
router.get("/:id", getAMCById);

module.exports = router;