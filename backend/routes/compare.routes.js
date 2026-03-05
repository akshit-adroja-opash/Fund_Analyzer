const express = require('express');
const router = express.Router();
const compareAMC = require('../services/amcCompare.service');

router.get("/", async (req, res) => {
  try {

    const { amcs, category } = req.query;

    const amcNames = amcs ? amcs.split(",") : [];

    const data = await compareAMC({
      amcNames,
      category
    });

    res.status(200).json({
      success: true,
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
