const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 8080;

// Health check
app.get("/", (req, res) => {
    res.json({
        status: "HUMAN ECG Backend running",
        timestamp: Date.now()
    });
});

// === ECG SIMULATION ===
let t = 0;

function generateECG() {
    // jednoduchá simulace
    const base = Math.sin(t) * 0.15;
    const qrs = Math.exp(-Math.pow((t % 6) - 0.5, 2) * 30) * 1.2;
    t += 0.05;
    return base + qrs;
}

wss.on("connection", (ws) => {
    console.log("Client connected");

    const interval = setInterval(() => {
        const ecgValue = generateECG();

        ws.send(JSON.stringify({
            timestamp: Date.now(),
            ecg: ecgValue
        }));
    }, 20); // 50 Hz

    ws.on("close", () => {
        clearInterval(interval);
        console.log("Client disconnected");
    });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
