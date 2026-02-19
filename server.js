const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 8080;

app.get("/", (req, res) => {
    res.json({ status: "HUMAN ECG backend running" });
});

/* ===== PROFIL OSOBY ===== */
const profile = {
    age: 35,
    restingHR: 67,
    maxDayHR: 110,
    baselineHRV: 45, // ms RMSSD průměr
};

/* ===== STAV ===== */
let time = 0;
let lastBeatTime = Date.now();
let currentRR = 900; // ms start
let nextBeat = Date.now() + currentRR;

/* ===== CIRKADIÁNNÍ MODEL ===== */
function circadianFactor() {
    const hour = new Date().getHours();
    return Math.sin((hour / 24) * Math.PI * 2);
}

/* ===== KOF EIN SPIKE ===== */
function caffeineBoost() {
    const hour = new Date().getHours();
    if (hour >= 6 && hour <= 10) return 8; // ranní zvýšení tepu
    return 0;
}

/* ===== RESPIRAČNÍ SINUSOVÁ ARYTMIE ===== */
function respiratoryModulation() {
    return Math.sin(time * 0.2) * 30; // ±30ms
}

/* ===== HR MODEL ===== */
function generateRR() {
    let baseHR = profile.restingHR;

    // cirkadiánní drift
    baseHR += circadianFactor() * 5;

    // kofein
    baseHR += caffeineBoost();

    // náhodná aktivita (např. chůze)
    baseHR += Math.random() * 8;

    // limitace
    baseHR = Math.min(profile.maxDayHR, Math.max(60, baseHR));

    let rr = 60000 / baseHR;

    // HRV noise
    rr += (Math.random() - 0.5) * profile.baselineHRV;

    // respirační modulace
    rr += respiratoryModulation();

    return rr;
}

/* ===== ECG WAVEFORM ===== */
function ecgWaveform(t, beatStart) {
    const x = t - beatStart;

    // P wave
    const p = Math.exp(-Math.pow(x - 100, 2) / 400) * 0.15;

    // QRS
    const qrs = Math.exp(-Math.pow(x - 200, 2) / 50) * 1.2;

    // T wave
    const tWave = Math.exp(-Math.pow(x - 350, 2) / 600) * 0.35;

    return p + qrs + tWave;
}

/* ===== STREAM ===== */
wss.on("connection", (ws) => {

    const interval = setInterval(() => {

        const now = Date.now();

        if (now >= nextBeat) {
            currentRR = generateRR();
            lastBeatTime = now;
            nextBeat = now + currentRR;
        }

        const ecgValue = ecgWaveform(now - lastBeatTime, 0);

        ws.send(JSON.stringify({
            timestamp: now,
            ecg: ecgValue
        }));

        time += 0.02;

    }, 20); // 50 Hz

    ws.on("close", () => clearInterval(interval));
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
