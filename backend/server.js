require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const connectDB = require("./config/db");
const amcRoutes = require("./routes/amc.routes");
const fundRoutes = require("./routes/fund.routes");
const { runFactsheetUpdate } = require("./cron/updateFactsheet");
const analysisRoutes = require("./routes/analysis.routes");
const overlapRoutes = require("./routes/overlap.routes");
const compareRoutes = require("./routes/compare.routes");
const extractRoutes = require("./routes/extract.routes");

const app = express();
connectDB();
runFactsheetUpdate();

app.use(cors());
app.use(express.json());

app.use("/api/amc", amcRoutes);
app.use("/api/fund", fundRoutes);
app.use("/api/analysis", analysisRoutes);
app.use("/api/analysis", overlapRoutes);
app.use("/api/analysis/compare", compareRoutes);
app.use("/api/extract", extractRoutes);



app.get("/", (req, res) => {
    res.json({ message: "fund analyzer API is running" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

module.exports = app;