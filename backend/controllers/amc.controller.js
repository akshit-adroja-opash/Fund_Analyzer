const AMC = require("../models/amc.model");
const { performFactsheetUpdate } = require("../cron/updateFactsheet");

// Create a new AMC 

exports.createAMC = async (req, res) => {
  try {
    const { name, website, logo, factsheetUrl } = req.body;

    const newAMC = new AMC({ name, website, logo, factsheetUrl });
    await newAMC.save();
    res.status(201).json(newAMC);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get all AMCs
exports.getAllAMCs = async (req, res) => {
  try {
    const amcs = await AMC.find();
    res.status(200).json(amcs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getAMCById = async (req, res) => {
  try {
    const amc = await AMC.findById(req.params.id);
    if (!amc) {
      return res.status(404).json({ error: "AMC not found" });
    }
    res.status(200).json(amc);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.triggerFactsheetUpdate = async (req, res) => {
  try {
    // Start the process in background but return response immediately
    performFactsheetUpdate();
    res.status(200).json({ message: "Factsheet update started in background" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};