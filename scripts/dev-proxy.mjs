import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";

const LISTEN_PORT = Number(process.env.PORT || 3000);
const UPSTREAM_PORT = 3001;
const UPSTREAM_HOST = "127.0.0.1";
const UPSTREAM_ORIGIN = `http://${UPSTREAM_HOST}:${UPSTREAM_PORT}`;
const APP_ROOT = path.resolve(".");
const MANIFEST_PATH = path.resolve("shorts/check_var/voice_manifest.json");
const AUDIO_DIR = path.resolve("public/audio/check_var");

const ALLOWED_OUTPUT_EXTS = new Set([
  "aac", "flac", "jpeg", "jpg", "mkv", "mov", "mp3", "mp4", "ogg", "png", "wav", "webm", "webp",
]);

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

// Client-side fetch shim injected into Remotion Studio HTML so:
// 1. Large rendered MP4s upload in 512 KB chunks (staying under nginx / Cloud Run limits) and auto-download.
// 2. Clicking "Open" / "Reveal" in the Jobs tab (/api/open-in-file-explorer) downloads the file to the browser
//    instead of trying to run xdg-open on the headless Linux server.
const CHUNK_UPLOAD_SHIM = `<script>(function(){
  if (window.__remotionChunkUploadPatched) return;
  window.__remotionChunkUploadPatched = true;
  var origFetch = window.fetch.bind(window);
  var CHUNK = 512 * 1024;
  function triggerBrowserDownload(filePath) {
    if (!filePath) return;
    var du = new URL("/api/download-output", window.location.origin);
    du.searchParams.set("filePath", filePath);
    var a = document.createElement("a");
    a.href = du.toString();
    a.download = filePath.split("/").pop() || "render.mp4";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){ a.remove(); }, 1000);
  }
  window.fetch = async function(input, init) {
    try {
      var urlStr = typeof input === "string" ? input : (input instanceof URL ? input.href : (input && input.url ? input.url : ""));
      var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
      if (method === "POST" && urlStr.indexOf("/api/open-in-file-explorer") !== -1) {
        var raw = init && typeof init.body === "string" ? init.body : "";
        var parsed = raw ? JSON.parse(raw) : {};
        if (parsed && parsed.directory) {
          triggerBrowserDownload(parsed.directory);
          return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
      if (method === "POST" && urlStr.indexOf("/api/upload-output") !== -1 && urlStr.indexOf("/api/upload-output-chunk") === -1) {
        var body = init && init.body;
        var blob = body instanceof Blob ? body : (body instanceof ArrayBuffer || ArrayBuffer.isView(body) ? new Blob([body]) : null);
        if (blob) {
          var u = new URL(urlStr, window.location.origin);
          var filePath = u.searchParams.get("filePath") || "";
          var total = Math.max(1, Math.ceil(blob.size / CHUNK));
          for (var i = 0; i < total; i++) {
            var slice = blob.slice(i * CHUNK, Math.min(blob.size, (i + 1) * CHUNK));
            var cu = new URL("/api/upload-output-chunk", window.location.origin);
            cu.searchParams.set("filePath", filePath);
            cu.searchParams.set("index", String(i));
            cu.searchParams.set("total", String(total));
            var r = await origFetch(cu.toString(), { method: "POST", body: slice });
            if (!r.ok) {
              var msg = "HTTP " + r.status;
              try { var j = await r.json(); if (j && j.error) msg = j.error; } catch (_) {}
              return new Response(JSON.stringify({ error: msg }), { status: r.status, headers: { "Content-Type": "application/json" } });
            }
          }
          triggerBrowserDownload(filePath);
          return new Response(JSON.stringify({ success: true }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
    } catch (_) {}
    return origFetch(input, init);
  };
})();</script>`;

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

const TARGET_VOICE = "Fenrir";
const TARGET_VOICE_PROFILE =
  "Speak in a witty, expressive, energetic natural, warm, lively Southern Vietnamese (Saigon) accent, punchy pace, crisp Vietnamese numbers.";

function voiceNeedsRegen() {
  try {
    const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
    return raw.voice !== TARGET_VOICE || raw.voiceProfile !== TARGET_VOICE_PROFILE;
  } catch {
    return true;
  }
}

function voiceAssetsReady() {
  try {
    const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
    if (!raw.audioReady || raw.voice !== TARGET_VOICE || raw.voiceProfile !== TARGET_VOICE_PROFILE) return false;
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

function patchStudioDuplicateShortcutKey() {
  try {
    const studioDist = path.resolve("node_modules/@remotion/studio/dist");
    const candidates = [
      path.join(studioDist, "components", "KeyboardShortcutsSettings.js"),
    ];
    const esmDir = path.join(studioDist, "esm");
    if (fs.existsSync(esmDir)) {
      for (const f of fs.readdirSync(esmDir)) {
        if (f.endsWith(".mjs")) candidates.push(path.join(esmDir, f));
      }
    }
    for (const file of candidates) {
      if (!fs.existsSync(file)) continue;
      let src = fs.readFileSync(file, "utf8");
      if (!src.includes("ShortcutChords")) continue;
      let updated = src;
      // Fix outer chord Fragment key: keys.join("-") / keys.join('-') -> chordIndex + "-" + keys.join("-")
      updated = updated.replace(
        /(ShortcutChords\s*=\s*\(\{\s*values\s*\}\)\s*=>\s*\{[\s\S]{0,900}?\}\s*,\s*)keys\.join\((['"])-\2\)/,
        "$1`${chordIndex}-${keys.join(\"-\")}`"
      );
      // Fix inner kbd key in case a chord repeats a key symbol
      updated = updated.replace(
        /(ShortcutChords\s*=\s*\(\{\s*values\s*\}\)\s*=>\s*\{[\s\S]{0,600}?)keys\.map\(\(keyboardKey\)\s*=>([\s\S]{0,300}?),\s*keyboardKey\)\)/,
        "$1keys.map((keyboardKey, keyIndex) =>$2, `${keyIndex}-${keyboardKey}`))"
      );
      if (updated !== src) {
        fs.writeFileSync(file, updated, "utf8");
        logBoot(`Patched duplicate ShortcutChords React key in ${path.relative(APP_ROOT, file)}`);
      }
    }
  } catch (err) {
    logBoot(`Warning: could not patch ShortcutChords key: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function startStudio() {
  if (studio) return;
  patchStudioDuplicateShortcutKey();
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
  const forceRegen = voiceNeedsRegen();
  logBoot(`Generating Southern Vietnamese ${TARGET_VOICE} voiceover with Gemini 3.8 TTS${forceRegen ? " (forced refresh)" : ""}...`);
  const genArgs = [path.resolve("scripts/generate_voiceover.mjs")];
  if (forceRegen) genArgs.push("--force");
  const gen = spawn(process.execPath, genArgs, {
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

function resolveSafeOutputPath(rawFilePath) {
  if (!rawFilePath || rawFilePath.includes("\0")) {
    throw new Error("Invalid filePath");
  }
  const abs = path.resolve(APP_ROOT, rawFilePath);
  const rel = path.relative(APP_ROOT, abs);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Output path must stay inside project directory");
  }
  const ext = path.extname(abs).slice(1).toLowerCase();
  if (!ALLOWED_OUTPUT_EXTS.has(ext)) {
    throw new Error(`Not allowed to upload a .${ext || "unknown"} file`);
  }
  return abs;
}

function handleUploadChunk(req, res) {
  try {
    const u = new URL(req.url, "http://localhost");
    const filePath = u.searchParams.get("filePath") || "";
    const index = Number(u.searchParams.get("index"));
    const total = Number(u.searchParams.get("total"));
    if (!Number.isInteger(index) || !Number.isInteger(total) || index < 0 || total < 1 || index >= total) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid chunk index/total" }));
      return;
    }
    const absPath = resolveSafeOutputPath(filePath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    if (fs.existsSync(absPath) && fs.lstatSync(absPath).isSymbolicLink()) {
      res.writeHead(403, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Symlink targets are not allowed" }));
      return;
    }
    const ws = fs.createWriteStream(absPath, { flags: index === 0 ? "w" : "a" });
    ws.on("finish", () => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ success: true, index, total }));
    });
    ws.on("error", (err) => {
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    req.on("error", (err) => {
      ws.destroy();
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    req.pipe(ws);
  } catch (err) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  }
}

const MIME_BY_EXT = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  aac: "audio/aac",
  ogg: "audio/ogg",
  flac: "audio/flac",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

function handleDownloadOutput(req, res) {
  try {
    const u = new URL(req.url, "http://localhost");
    const filePath = u.searchParams.get("filePath") || "";
    if (!filePath) {
      const outDir = path.resolve(APP_ROOT, "out");
      const files = fs.existsSync(outDir)
        ? fs.readdirSync(outDir).filter((f) => ALLOWED_OUTPUT_EXTS.has(path.extname(f).slice(1).toLowerCase()))
        : [];
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          files: files.map((f) => ({
            name: f,
            sizeBytes: fs.statSync(path.join(outDir, f)).size,
            downloadUrl: `/api/download-output?filePath=${encodeURIComponent(`out/${f}`)}`,
          })),
        })
      );
      return;
    }
    const absPath = resolveSafeOutputPath(filePath);
    if (!fs.existsSync(absPath)) {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Rendered file not found" }));
      return;
    }
    const real = fs.realpathSync(absPath);
    const realRoot = fs.realpathSync(APP_ROOT);
    if (real !== realRoot && !real.startsWith(realRoot + path.sep)) {
      res.writeHead(403, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Access denied" }));
      return;
    }
    const st = fs.statSync(real);
    const ext = path.extname(real).slice(1).toLowerCase();
    const baseName = path.basename(real).replace(/["\r\n]/g, "_");
    res.writeHead(200, {
      "content-type": MIME_BY_EXT[ext] || "application/octet-stream",
      "content-length": String(st.size),
      "content-disposition": `attachment; filename="${baseName}"`,
      "cache-control": "no-store",
    });
    fs.createReadStream(real).pipe(res);
  } catch (err) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  }
}

const rewriteHeaders = (rawHeaders, stripEncoding = false) => {
  const headers = { ...rawHeaders };
  headers.host = `${UPSTREAM_HOST}:${UPSTREAM_PORT}`;
  if (stripEncoding) {
    delete headers["accept-encoding"];
  }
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

const forwardStreamingRequest = (req, res) => {
  const proxyReq = http.request(
    {
      hostname: UPSTREAM_HOST,
      port: UPSTREAM_PORT,
      path: req.url,
      method: req.method,
      headers: rewriteHeaders(req.headers, false),
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );
  proxyReq.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Upstream unavailable" }));
    } else {
      res.end();
    }
  });
  res.on("close", () => {
    if (!res.writableEnded) proxyReq.destroy();
  });
  req.pipe(proxyReq);
};

const forwardRequest = (req, res, bodyChunks, attempt = 0) => {
  const wantsHtml = req.method === "GET" && (req.headers.accept || "").includes("text/html");
  const proxyReq = http.request(
    {
      hostname: UPSTREAM_HOST,
      port: UPSTREAM_PORT,
      path: req.url,
      method: req.method,
      headers: rewriteHeaders(req.headers, wantsHtml),
    },
    (proxyRes) => {
      const respHeaders = { ...proxyRes.headers };
      const ct = respHeaders["content-type"] || "";
      if (ct.includes("text/event-stream")) {
        respHeaders["x-accel-buffering"] = "no";
        respHeaders["cache-control"] = "no-cache";
      }
      if (wantsHtml && ct.includes("text/html") && !respHeaders["content-encoding"]) {
        const htmlChunks = [];
        proxyRes.on("data", (c) => htmlChunks.push(c));
        proxyRes.on("end", () => {
          let html = Buffer.concat(htmlChunks).toString("utf8");
          if (html.includes("</head>")) {
            html = html.replace("</head>", `${CHUNK_UPLOAD_SHIM}</head>`);
          }
          const buf = Buffer.from(html, "utf8");
          delete respHeaders["content-length"];
          respHeaders["content-length"] = String(buf.length);
          res.writeHead(proxyRes.statusCode || 200, respHeaders);
          res.end(buf);
        });
        return;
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

  if (req.method === "GET" && req.url && req.url.startsWith("/api/download-output")) {
    handleDownloadOutput(req, res);
    return;
  }

  if (req.method === "POST" && req.url && req.url.startsWith("/api/upload-output-chunk")) {
    handleUploadChunk(req, res);
    return;
  }

  if (bootState !== "studio") {
    res.writeHead(503, {
      "content-type": "text/plain; charset=utf-8",
      "retry-after": "3",
    });
    res.end("Generating Southern Vietnamese Fenrir voiceover, starting Remotion Studio shortly...");
    return;
  }

  if (req.method === "POST" && req.url && req.url.startsWith("/api/upload-output")) {
    forwardStreamingRequest(req, res);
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
