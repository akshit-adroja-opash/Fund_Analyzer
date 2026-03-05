const Fund = require("../models/fund.model");
const Holding = require("../models/holding.model");


exports.createFund = async (req, res) => {
  try {
    const { name, category, aum, factsheetUrl, amc } = req.body;

    const fund = await Fund.create({
      name,
      category,
      aum,
      factsheetUrl,
      amc
    });

    res.status(201).json({
      success: true,
      data: fund
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.deleteFund = async (req, res) => {
  try {
    const fundId = req.params.id;
    
    // First delete all holdings associated with this fund
    await Holding.deleteMany({ fund: fundId });
    
    // Then delete the fund
    const fund = await Fund.findByIdAndDelete(fundId);

    if (!fund) {
      return res.status(404).json({
        success: false,
        message: "Fund not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Fund and associated holdings deleted"
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};



exports.getAllFunds = async (req, res) => {
  try {
    const funds = await Fund.find().populate("amc");

    res.status(200).json({
      success: true,
      count: funds.length,
      data: funds
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};



exports.getFundsByCategory = async (req, res) => {
  try {
    const funds = await Fund.find({
      category: req.params.category
    }).populate("amc");

    res.status(200).json({
      success: true,
      count: funds.length,
      data: funds
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getFundHoldings = async (req, res) => {
  try {
    const fundId = req.params.id;

    const holdings = await Holding.find({ fund: fundId });

    res.status(200).json({
      success: true,
      count: holdings.length,
      data: holdings
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.getFundById = async (req, res) => {
  try {
    const fund = await Fund.findById(req.params.id)
      .populate("amc")
      .populate("holdings");

    if (!fund) {
      return res.status(404).json({
        success: false,
        message: "Fund not found"
      });
    }

    res.status(200).json({
      success: true,
      data: fund
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
