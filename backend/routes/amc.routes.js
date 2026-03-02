const express = require("express");
const router = express.Router();

const {
    createAMC,
    getAllAMCs,
    getAMCById
}= require("../controllers/amc.controller");

// Create a new AMC
router.post("/", createAMC);

// Get all AMCs
router.get("/", getAllAMCs);

// Get AMC by ID
router.get("/:id", getAMCById);

module.exports = router;