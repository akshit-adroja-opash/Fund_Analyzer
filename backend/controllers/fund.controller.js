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
