import { useEffect, useState } from "react";
import API from "../services/api";
import "./dashboard.css";

const Dashboard = () => {
    const [midcapStocks, setMidcapStocks] = useState([]);
    const [overlapStocks, setOverlapStocks] = useState([]);
    const [amcs, setAmcs] = useState([]);
    const [selectedAmc, setSelectedAmc] = useState("");
    const [isUpdating, setIsUpdating] = useState(false);
    const [darkMode, setDarkMode] = useState(() => {
        // Check local storage for preference
        return localStorage.getItem("theme") === "dark";
    });

    useEffect(() => {
        fetchMidcap();
        fetchAmcs();
        fetchOverlap();
    }, []);

    // Sync theme with body class and local storage
    useEffect(() => {
        if (darkMode) {
            document.body.classList.add("dark");
            localStorage.setItem("theme", "dark");
        } else {
            document.body.classList.remove("dark");
            localStorage.setItem("theme", "light");
        }
    }, [darkMode]);

    // Fetch overlap when AMC filter changes
    useEffect(() => {
        fetchOverlap();
    }, [selectedAmc]);

    const fetchMidcap = async () => {
        try {
            const res = await API.get("/analysis/best-stocks/midcap");
            setMidcapStocks(res.data.data);
        } catch (err) {
            console.error("Error fetching midcap stocks:", err);
        }
    };

    const fetchAmcs = async () => {
        try {
            const res = await API.get("/amc");
            setAmcs(res.data);
        } catch (err) {
            console.error("Error fetching AMCs:", err);
        }
    };

    const fetchOverlap = async () => {
        try {
            const query = selectedAmc ? `?amcId=${selectedAmc}` : "";
            const res = await API.get(`/analysis/overlap${query}`);
            setOverlapStocks(res.data.data);
        } catch (err) {
            console.error("Error fetching overlap stocks:", err);
        }
    };

    const toggleDarkMode = () => {
        setDarkMode(!darkMode);
    };

    const handleManualUpdate = async () => {
        try {
            setIsUpdating(true);
            const res = await API.post("/amc/update-factsheet");
            alert("🚀 Factsheet update started in background! Data will appear soon as AI processes it.");
        } catch (err) {
            console.error("Error triggering update:", err);
            alert("❌ Failed to start update. Check console for details.");
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <div className="dashboard">
            <div className="header-area">
                <h1>📊 Mutual Fund Intelligence Dashboard</h1>
                <div style={{ display: "flex", gap: "10px" }}>
                    <button
                        className={`manual-update ${isUpdating ? 'disabled' : ''}`}
                        onClick={handleManualUpdate}
                        disabled={isUpdating}
                    >
                        {isUpdating ? "🤖 AI Processing..." : "🔄 Update PDF Data"}
                    </button>
                    <button className="theme-toggle" onClick={toggleDarkMode}>
                        {darkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}
                    </button>
                </div>
            </div>

            <div className="card">
                <h2>🔥 Top Midcap Stocks</h2>
                <table className="table">
                    <thead>
                        <tr>
                            <th>Stock</th>
                            <th>Total Weight</th>
                            <th>Avg Weight</th>
                            <th>Fund Count</th>
                        </tr>
                    </thead>
                    <tbody>
                        {midcapStocks.map((stock, index) => (
                            <tr key={index}>
                                <td>{stock._id}</td>
                                <td className="highlight">
                                    {stock.totalWeight?.toFixed(2)}
                                </td>
                                <td>{stock.avgWeight?.toFixed(2)}</td>
                                <td>{stock.fundCount}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
                    <h2>🤝 Overlapping Stocks</h2>
                    <select
                        value={selectedAmc}
                        onChange={(e) => setSelectedAmc(e.target.value)}
                        style={{ padding: "8px", borderRadius: "4px", border: "1px solid #ccc" }}
                    >
                        <option value="">All AMCs</option>
                        {amcs.map(amc => (
                            <option key={amc._id} value={amc._id}>
                                {amc.name}
                            </option>
                        ))}
                    </select>
                </div>
                <table className="table">
                    <thead>
                        <tr>
                            <th>Stock</th>
                            <th>Total Funds</th>
                            <th>Total AMCs</th>
                            <th>Avg Weight</th>
                        </tr>
                    </thead>
                    <tbody>
                        {overlapStocks.map((stock, index) => (
                            <tr key={index}>
                                <td>{stock.stock}</td>
                                <td>{stock.fundCount}</td>
                                <td className="highlight">{stock.amcCount}</td>
                                <td>{stock.avgWeight?.toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default Dashboard;
