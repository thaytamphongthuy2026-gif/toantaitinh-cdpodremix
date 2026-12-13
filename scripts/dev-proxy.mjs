import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

const LISTEN_PORT = Number(process.env.PORT || 3000);
const UPSTREAM_PORT = 3001;
const UPSTREAM_HOST = "127.0.0.1";
const UPSTREAM_ORIGIN = `http://${UPSTREAM_HOST}:${UPSTREAM_PORT}`;
const MANIFEST_PATH = path.resolve("shorts/check_var/voice_manifest.json");
const AUDIO_DIR = path.resolve("public/audio/check_var");

const REQUIRED_AUDIO = [
  "s01_hook.wav",
  "s02_slam.wav",
  "s03_pause_var.wav",
  "s04_rewind_intro.wav",
  "s05_var1_clock.wav",
  "s06_var2_eraser.wav",
  "s07_var3_eyes.wav",
  "s08_next_night.wav",
  "s09_dad_apology.wav",
  "s10_khoa_try.wav",
  "s11_khoa_question.wav",
  "s12_ending.wav",
  "sfx_slam.wav",
];

function loadDotEnv() {
  const envPath = path.resolve(".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key] && val) process.env[key] = val;
  }
}

function voiceAssetsReady() {
  try {
    const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
    if (!raw.audioReady) return false;
  } catch {
    return false;
  }
  for (const f of REQUIRED_AUDIO) {
    try {
      const st = fs.statSync(path.join(AUDIO_DIR, f));
      if (st.size < 1000) return false;
    } catch {
      return false;
    }
  }
  return true;
}

let bootState = "starting";
let bootError = null;
const bootLogs = [];
let studio = null;

function logBoot(line) {
  const text = String(line).trimEnd();
  if (!text) return;
  bootLogs.push(text);
  if (bootLogs.length > 80) bootLogs.shift();
  console.log(text);
}

function startStudio() {
  if (studio) return;
  bootState = "studio";
  const remotionBin = path.resolve("node_modules/.bin/remotion");
  studio = spawn(
    remotionBin,
    ["studio", "shorts/check_var/index.ts", `--port=${UPSTREAM_PORT}`, "--no-open"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_OPTIONS: "--max-old-space-size=1024",
      },
    }
  );
  studio.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}

function ensureVoiceThenStudio() {
  loadDotEnv();
  if (voiceAssetsReady()) {
    logBoot("Voiceover assets already ready — launching Remotion Studio.");
    startStudio();
    return;
  }
  if (!process.env.GEMINI_API_KEY1 && !process.env.GEMINI_API_KEY) {
    logBoot("GEMINI_API_KEY1 / GEMINI_API_KEY not yet set — launching Remotion Studio (run `npm run generate-voice` once key is injected).");
    startStudio();
    return;
  }
  bootState = "generating_voice";
  logBoot("Generating Southern Vietnamese Mako voiceover with Gemini 3.8 TTS...");
  const gen = spawn(process.execPath, [path.resolve("scripts/generate_voiceover.mjs")], {
    env: { ...process.env },
  });
  gen.stdout.on("data", (d) => logBoot(d.toString()));
  gen.stderr.on("data", (d) => logBoot(d.toString()));
  gen.on("exit", (code) => {
    if (code === 0 && voiceAssetsReady()) {
      logBoot("Voiceover generation succeeded — launching Remotion Studio.");
    } else {
      bootError = `generate_voiceover.mjs exited with code ${code}`;
      logBoot(`${bootError} — launching Remotion Studio anyway.`);
    }
    startStudio();
  });
}

const shutdown = () => {
  if (studio && !studio.killed) {
    studio.kill("SIGTERM");
  }
};
process.on("SIGINT", () => { shutdown(); process.exit(0); });
process.on("SIGTERM", () => { shutdown(); process.exit(0); });
process.on("exit", shutdown);

const rewriteHeaders = (rawHeaders) => {
  const headers = { ...rawHeaders };
  headers.host = `${UPSTREAM_HOST}:${UPSTREAM_PORT}`;
  if (typeof headers.origin === "string") {
    headers.origin = UPSTREAM_ORIGIN;
  }
  if (typeof headers.referer === "string") {
    try {
      const refUrl = new URL(headers.referer);
      headers.referer = `${UPSTREAM_ORIGIN}${refUrl.pathname}${refUrl.search}`;
    } catch {
      delete headers.referer;
    }
  }
  return headers;
};

const forwardRequest = (req, res, bodyChunks, attempt = 0) => {
  const proxyReq = http.request(
    {
      hostname: UPSTREAM_HOST,
      port: UPSTREAM_PORT,
      path: req.url,
      method: req.method,
      headers: rewriteHeaders(req.headers),
    },
    (proxyRes) => {
      const respHeaders = { ...proxyRes.headers };
      if ((respHeaders["content-type"] || "").includes("text/event-stream")) {
        respHeaders["x-accel-buffering"] = "no";
        respHeaders["cache-control"] = "no-cache";
      }
      res.writeHead(proxyRes.statusCode || 502, respHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("error", (err) => {
    if (err.code === "ECONNREFUSED" && attempt < 40 && !res.headersSent) {
      setTimeout(() => forwardRequest(req, res, bodyChunks, attempt + 1), 250);
      return;
    }
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "text/plain" });
      res.end("Remotion Studio is starting...");
    } else {
      res.end();
    }
  });

  res.on("close", () => {
    if (!res.writableEnded) {
      proxyReq.destroy();
    }
  });

  if (bodyChunks.length > 0) {
    for (const chunk of bodyChunks) {
      proxyReq.write(chunk);
    }
  }
  proxyReq.end();
};

const server = http.createServer((req, res) => {
  if (req.url === "/__boot_status") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        bootState,
        bootError,
        voiceReady: voiceAssetsReady(),
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY1 || process.env.GEMINI_API_KEY),
        logs: bootLogs.slice(-25),
      })
    );
    return;
  }

  if (bootState !== "studio") {
    res.writeHead(503, {
      "content-type": "text/plain; charset=utf-8",
      "retry-after": "3",
    });
    res.end("Generating Southern Vietnamese Mako voiceover, starting Remotion Studio shortly...");
    return;
  }

  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => forwardRequest(req, res, chunks));
});

server.on("upgrade", (req, socket, head) => {
  if (bootState !== "studio") {
    socket.destroy();
    return;
  }
  const upstream = net.connect(UPSTREAM_PORT, UPSTREAM_HOST, () => {
    const headers = rewriteHeaders(req.headers);
    let raw = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
    for (const [k, v] of Object.entries(headers)) {
      if (Array.isArray(v)) {
        for (const item of v) raw += `${k}: ${item}\r\n`;
      } else if (v !== undefined) {
        raw += `${k}: ${v}\r\n`;
      }
    }
    raw += "\r\n";
    upstream.write(raw);
    if (head && head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

server.listen(LISTEN_PORT, "0.0.0.0", () => {
  console.log(`Proxy listening on http://0.0.0.0:${LISTEN_PORT} -> ${UPSTREAM_ORIGIN}`);
  ensureVoiceThenStudio();
});
