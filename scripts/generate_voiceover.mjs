// Server-side voiceover generator for Check VAR using Gemini 3.8 Flash TTS (voice: Fenrir, Southern Vietnamese Saigon accent).
// Batches non-standalone segments into 6 total TTS requests to stay well within free-tier daily quotas,
// then splits batched WAVs cleanly at silence valleys aligned by Gemini 2.5 Flash timestamps.
// Usage: node scripts/generate_voiceover.mjs [--force]
import { GoogleGenAI, Type } from "@google/genai";
import { mkdir, writeFile, stat, readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

function loadDotEnv() {
  const envPath = path.resolve(".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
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
loadDotEnv();

const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY1;
if (!apiKey) {
  console.error("Missing GEMINI_API_KEY / GEMINI_API_KEY1 in environment.");
  process.exit(1);
}

const ttsAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const alignAi = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const FPS = 30;
const OUT_DIR = path.resolve("public/audio/check_var");
const MANIFEST_PATH = path.resolve("shorts/check_var/voice_manifest.json");

const VOICE_NAME = "Fenrir";
const VOICE_PROFILE =
  "Speak in a witty, expressive, energetic natural, warm, lively Southern Vietnamese (Saigon) accent, punchy pace, crisp Vietnamese numbers.";

const SOUTHERN_BASE =
  `${VOICE_PROFILE} ` +
  "Natural Southern Vietnamese pronunciation, soft open vowels, gentle Southern tone contours ('tui', 'hổng', 'giùm', 'coi', 'vô', 'nha'). " +
  "CRITICAL: Maintain 100% authentic Southern Vietnamese (Saigon / Mekong Delta) accent throughout — NEVER drift into Northern/Hanoi accent.";

const SEGMENTS = [
  {
    id: "s01_hook",
    speaker: "dad",
    padAfterFrames: 8,
    style: `${SOUTHERN_BASE} Tone: Sharp, exasperated, stressed father losing patience and scolding loudly at his 4th-grade son.`,
    text: "Bài dễ ẹt vậy mà cũng hổng biết làm! Đầu óc con để đâu vậy Khoa?",
  },
  {
    id: "s02_slam",
    speaker: "narrator",
    padAfterFrames: 12,
    style: `${SOUTHERN_BASE} Tone: Vivid, fast-paced personal storytelling, slightly tense and regretful as he recounts slamming the desk.`,
    text: "Tui đập tay xuống bàn cái rầm. Thằng Khoa lớp bốn giật bắn người, bóp chặt cây viết. Mắt nó rời khỏi quyển tập có ba vết gôm tẩy muốn rách giấy, liếc trộm lên mặt tui. Tui càng bực, kêu nó làm xong mới được đi ngủ rồi bỏ ra ngoài.",
  },
  {
    id: "s03_pause_var",
    speaker: "narrator",
    padAfterFrames: 12,
    style: `${SOUTHERN_BASE} Tone: Engaging, conversational, slightly playful pause-and-ask tone talking directly to fellow Vietnamese parents.`,
    text: "Khoan, dừng ngay ở đây! Mấy ba mẹ check VAR giùm tui pha này coi: giảng ba lần không hiểu, tui la vậy đúng hay sai? Gặp nhà mấy bạn thì xử sao? Comment trước rồi coi tiếp nha!",
  },
  {
    id: "s04_rewind_intro",
    speaker: "narrator",
    padAfterFrames: 10,
    style: `${SOUTHERN_BASE} Tone: Calm, late-night quiet reflection, realizing something important.`,
    text: "Khuya đó nằm bình tĩnh tua lại trong đầu, tui mới giật mình thấy tới ba chỗ bất thường mà lúc đang nóng máu tui bỏ qua sạch.",
  },
  {
    id: "s05_var1_clock",
    speaker: "narrator",
    padAfterFrames: 12,
    style: `${SOUTHERN_BASE} Tone: Honest, empathetic, clear storytelling pace as he explains the first detail about 9:30 PM.`,
    text: "Chỗ thứ nhất — Khoan vội trách tui! Nhìn lại đồng hồ lúc đó: chín giờ rưỡi tối. Tui chạy việc cả ngày muốn xỉu. Thằng nhỏ đi học từ sáng tới chiều, mắt đã díp lại. Cả hai cha con đều cạn pin. Ý tui muốn con hiểu bài cho kịp kiểm tra là hoàn toàn tốt — nhưng ép một đứa nhỏ buồn ngủ rũ rượi giải toán lúc nửa đêm là sai ngay từ giờ giấc rồi.",
  },
  {
    id: "s06_var2_eraser",
    speaker: "narrator",
    padAfterFrames: 12,
    style: `${SOUTHERN_BASE} Tone: Deep realization with heartfelt emphasis on the three torn eraser marks on the notebook.`,
    text: "Chỗ thứ hai — Ba vết gôm tẩy trên tập. Lúc nãy tui chửi nó lười, đầu óc trên mây. Nhưng tua kỹ lại đi: nếu nó lười, nó đã bỏ giấy trắng tinh. Đằng này nó tẩy tới muốn rách giấy! Tức là trước khi tui ngồi xuống, nó đã tự vắt óc làm đi làm lại ba lần mà vẫn kẹt. Nó đang cần người gỡ rối, chứ đâu cần thêm một ông ba ngồi kế bên đập bàn.",
  },
  {
    id: "s07_var3_eyes",
    speaker: "narrator",
    padAfterFrames: 14,
    style: `${SOUTHERN_BASE} Tone: Serious, eye-opening honesty explaining how yelling locked up his son's brain in defense mode.`,
    text: "Chỗ thứ ba — Đôi mắt nó liếc trộm mặt tui. Ngay giây tui quát câu đó, tay nó siết chặt cây viết, mắt rời khỏi đề toán. Nhìn thẳng vô sự thật đi: lúc đó não nó đâu còn giải toán nữa! Não nó bật chế độ phòng thủ, canh coi mặt ba còn giận hổng, sợ bị la tiếp. Chính câu quát của tui khóa cứng não nó lại, chứ không phải nó dốt.",
  },
  {
    id: "s08_next_night",
    speaker: "narrator",
    padAfterFrames: 8,
    style: `${SOUTHERN_BASE} Tone: Warmer, lighter, hopeful storytelling as he describes changing his approach the next evening at 7:30 PM.`,
    text: "Tối hôm sau, tui đổi bài. Bảy giờ rưỡi ăn cơm xong, nghỉ chút là vô bàn liền, không để tới khuya. Gặp câu khó, nó lại cắn viết. Máu nóng suýt dâng lên nữa, tui nuốt xuống, đổi cách nói trong đúng ba giây:",
  },
  {
    id: "s09_dad_apology",
    speaker: "dad",
    padAfterFrames: 10,
    style: `${SOUTHERN_BASE} Tone: Soft, gentle, sincere, loving father apologizing warmly to his young son.`,
    text: "Khoa, hôm qua ba hơi nóng, ba xin lỗi nha. Chỗ nào con đang kẹt, chỉ ba coi hai cha con mình gỡ chung thử.",
  },
  {
    id: "s10_khoa_try",
    speaker: "narrator",
    padAfterFrames: 6,
    style: `${SOUTHERN_BASE} Tone: Warm, slightly smiling, tender storytelling pace.`,
    text: "Nó không tự dưng hóa thiên tài làm cái rụp đâu. Nó vẫn gãi đầu, vẫn giải sai thêm lần nữa. Nhưng lần này tay nó không bóp chặt cây viết. Mắt nó dán thẳng vô đề toán, còn hỏi ngược lại tui:",
  },
  {
    id: "s11_khoa_question",
    speaker: "khoa",
    padAfterFrames: 10,
    style:
      `${VOICE_PROFILE} Innocent, curious 9-year-old Saigon boy tone, gentle and earnest asking his dad a math question. Strictly Southern Vietnamese pronunciation — NEVER Northern accent.`,
    text: "Ba ơi, chỗ này mình chia trước hay cộng trước?",
  },
  {
    id: "s12_ending",
    speaker: "narrator",
    padAfterFrames: 18,
    style: `${SOUTHERN_BASE} Tone: Warm, calm, heartfelt closing reflection that lingers gently.`,
    text: "Hóa ra con nít không sợ bài khó. Nó chỉ sợ cái mặt cau có của mình ngồi kế bên thôi.",
  },
];

// 6 total TTS requests so every segment gets authentic Fenrir Southern Vietnamese voice
// while staying within strict free-tier daily quotas.
const BATCHES = [
  ["s01_hook"],
  ["s02_slam", "s03_pause_var", "s04_rewind_intro", "s05_var1_clock"],
  ["s06_var2_eraser"],
  ["s07_var3_eyes"],
  ["s08_next_night", "s09_dad_apology"],
  ["s10_khoa_try", "s11_khoa_question", "s12_ending"],
];

const SEG_BY_ID = new Map(SEGMENTS.map((s) => [s.id, s]));

function parseWav(buf) {
  const sampleRate = buf.readUInt32LE(24) || 24000;
  const numChannels = buf.readUInt16LE(22) || 1;
  const bitsPerSample = buf.readUInt16LE(34) || 16;
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === "data") {
      return {
        sampleRate,
        numChannels,
        bitsPerSample,
        pcm: buf.subarray(offset + 8, Math.min(buf.length, offset + 8 + size)),
      };
    }
    offset += 8 + size;
  }
  return { sampleRate, numChannels, bitsPerSample, pcm: buf.subarray(44) };
}

function encodeWav(pcm, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const hdr = Buffer.alloc(44);
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  hdr.write("RIFF", 0);
  hdr.writeUInt32LE(36 + pcm.length, 4);
  hdr.write("WAVE", 8);
  hdr.write("fmt ", 12);
  hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(numChannels, 22);
  hdr.writeUInt32LE(sampleRate, 24);
  hdr.writeUInt32LE(byteRate, 28);
  hdr.writeUInt16LE(blockAlign, 32);
  hdr.writeUInt16LE(bitsPerSample, 34);
  hdr.write("data", 36);
  hdr.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([hdr, pcm]);
}

function wavDurationSec(buf) {
  if (buf.length < 44) return 0;
  const { sampleRate, numChannels, bitsPerSample, pcm } = parseWav(buf);
  const bytesPerSec = sampleRate * numChannels * (bitsPerSample / 8);
  return pcm.length / (bytesPerSec || 48000);
}

function applyTinyFade(pcm, sampleRate, fadeSec = 0.008) {
  const out = Buffer.from(pcm);
  const totalSamples = Math.floor(out.length / 2);
  const fadeSamples = Math.min(Math.floor(sampleRate * fadeSec), Math.floor(totalSamples / 4));
  for (let i = 0; i < fadeSamples; i++) {
    const g = i / fadeSamples;
    const sIn = Math.round(out.readInt16LE(i * 2) * g);
    out.writeInt16LE(sIn, i * 2);
    const tailIdx = totalSamples - 1 - i;
    const sOut = Math.round(out.readInt16LE(tailIdx * 2) * g);
    out.writeInt16LE(sOut, tailIdx * 2);
  }
  return out;
}

function trimEdges(pcm, sampleRate, keepPadSec = 0.08) {
  const totalSamples = Math.floor(pcm.length / 2);
  const win = Math.floor(sampleRate * 0.01);
  const threshold = 240; // ~ -42 dBFS
  let startSample = 0;
  for (let i = 0; i < totalSamples - win; i += win) {
    let peak = 0;
    for (let j = 0; j < win; j++) {
      const v = Math.abs(pcm.readInt16LE((i + j) * 2));
      if (v > peak) peak = v;
    }
    if (peak > threshold) {
      startSample = Math.max(0, i - Math.floor(sampleRate * keepPadSec));
      break;
    }
  }
  let endSample = totalSamples;
  for (let i = totalSamples - win; i > startSample + win; i -= win) {
    let peak = 0;
    for (let j = 0; j < win; j++) {
      const v = Math.abs(pcm.readInt16LE((i + j) * 2));
      if (v > peak) peak = v;
    }
    if (peak > threshold) {
      endSample = Math.min(totalSamples, i + win + Math.floor(sampleRate * keepPadSec));
      break;
    }
  }
  return applyTinyFade(pcm.subarray(startSample * 2, endSample * 2), sampleRate);
}

// Find the quietest silence valley (midpoint of lowest-RMS region) near targetSec within +/- radiusSec.
function snapToQuietValley(pcm, sampleRate, targetSec, radiusSec, minSec, maxSec) {
  const totalSamples = Math.floor(pcm.length / 2);
  const winSamples = Math.floor(sampleRate * 0.04); // 40ms window
  const stepSamples = Math.floor(sampleRate * 0.01); // 10ms hop
  const loSec = Math.max(minSec, targetSec - radiusSec);
  const hiSec = Math.min(maxSec, targetSec + radiusSec);
  const lo = Math.max(0, Math.floor(loSec * sampleRate));
  const hi = Math.min(totalSamples - winSamples, Math.floor(hiSec * sampleRate));
  if (hi <= lo) return Math.max(minSec, Math.min(maxSec, targetSec));

  let bestScore = Infinity;
  let bestSample = Math.floor(targetSec * sampleRate);

  for (let i = lo; i <= hi; i += stepSamples) {
    let sumSq = 0;
    for (let j = 0; j < winSamples; j += 2) {
      const s = pcm.readInt16LE((i + j) * 2);
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / (winSamples / 2));
    const sec = (i + winSamples / 2) / sampleRate;
    const distPenalty = Math.abs(sec - targetSec) * 45;
    const score = rms + distPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestSample = i + Math.floor(winSamples / 2);
    }
  }
  return bestSample / sampleRate;
}

async function getAlignedStartTimes(wavBuf, segs) {
  const totalSec = wavDurationSec(wavBuf);
  const weights = segs.map((s) => Math.max(10, s.text.length));
  const totalW = weights.reduce((a, b) => a + b, 0);
  const proportional = [];
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    proportional.push((acc / totalW) * totalSec);
    acc += weights[i];
  }

  try {
    const listText = segs
      .map((s, idx) => `${idx}: "${s.text.slice(0, 48)}..."`)
      .join("\n");
    const prompt =
      `This Vietnamese audio clip is ${totalSec.toFixed(2)} seconds long and contains ${segs.length} spoken segments in order:\n` +
      `${listText}\n\n` +
      `Listen carefully and return the exact start time in seconds (float, 0.00 to ${totalSec.toFixed(2)}) when each segment begins speaking. ` +
      `Segment 0 starts near 0.0. Be accurate to 0.1s so the audio can be split cleanly between segments without cutting any words.`;

    const res = await alignAi.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: "audio/wav",
                data: wavBuf.toString("base64"),
              },
            },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            startsSec: {
              type: Type.ARRAY,
              items: { type: Type.NUMBER },
            },
          },
          required: ["startsSec"],
        },
      },
    });
    const parsed = JSON.parse(res.text || "{}");
    const starts = parsed.startsSec;
    if (
      Array.isArray(starts) &&
      starts.length === segs.length &&
      starts.every((v, i) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < totalSec && (i === 0 || v > starts[i - 1] + 0.5))
    ) {
      console.log(`  Gemini audio alignment startsSec: [${starts.map((x) => x.toFixed(2)).join(", ")}] (total ${totalSec.toFixed(2)}s)`);
      return starts;
    }
  } catch (err) {
    console.warn(`  Gemini audio alignment fallback (using proportional + silence snap): ${err.message}`);
  }
  return proportional;
}

async function splitBatchWav(wavBuf, segs) {
  const { sampleRate, numChannels, bitsPerSample, pcm } = parseWav(wavBuf);
  const totalSec = wavDurationSec(wavBuf);
  if (segs.length === 1) {
    return [encodeWav(trimEdges(pcm, sampleRate), sampleRate, numChannels, bitsPerSample)];
  }
  const approxStarts = await getAlignedStartTimes(wavBuf, segs);
  const cutSecs = [0];
  for (let i = 1; i < segs.length; i++) {
    const prevCut = cutSecs[i - 1];
    const nextApprox = i + 1 < segs.length ? approxStarts[i + 1] : totalSec;
    const minSec = prevCut + 0.8;
    const maxSec = Math.max(minSec + 0.3, nextApprox - 0.8);
    const snapped = snapToQuietValley(pcm, sampleRate, approxStarts[i], 0.9, minSec, maxSec);
    cutSecs.push(snapped);
  }
  cutSecs.push(totalSec);

  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const sByte = Math.floor(cutSecs[i] * sampleRate) * 2;
    const eByte = Math.min(pcm.length, Math.floor(cutSecs[i + 1] * sampleRate) * 2);
    const slice = trimEdges(pcm.subarray(sByte, eByte), sampleRate, 0.06);
    out.push(encodeWav(slice, sampleRate, numChannels, bitsPerSample));
  }
  console.log(`  Split cuts at [${cutSecs.map((x) => x.toFixed(2)).join(", ")}]s`);
  return out;
}

function makeDeskSlamWav() {
  const sr = 24000;
  const dur = 0.45;
  const n = Math.floor(sr * dur);
  const pcm = Buffer.alloc(n * 2);
  let seed = 12345;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const thump = Math.sin(2 * Math.PI * (115 - 55 * Math.min(1, t * 14)) * t) * Math.exp(-t * 18);
    const wood = Math.sin(2 * Math.PI * 260 * t) * Math.exp(-t * 28) * 0.45;
    const slap = rand() * Math.exp(-t * 48) * 0.65;
    const sample = Math.max(-1, Math.min(1, (thump * 0.85 + wood + slap) * 0.85));
    pcm.writeInt16LE(Math.round(sample * 32767), i * 2);
  }
  return encodeWav(pcm, sr, 1, 16);
}

let activeModel = "gemini-3.8-flash-tts";

async function generateBatch(segs, attempt = 0) {
  const label = segs.map((s) => s.id).join("+");
  const input = segs.map((s, idx) => ({
    type: "text",
    text: idx < segs.length - 1 ? `${s.text} ...` : s.text,
    annotations: [
      {
        type: "speech_metadata",
        style: s.style,
      },
    ],
  }));

  try {
    const interaction = await ttsAi.interactions.create({
      model: activeModel,
      input,
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: "vi-VN",
            voice: VOICE_NAME,
          },
        ],
      },
      store: false,
    });
    const b64 = interaction.output_audio?.data;
    if (!b64) throw new Error("No audio data returned");
    return Buffer.from(b64, "base64");
  } catch (err) {
    const msg = String(err.message || "");
    const status = err && typeof err === "object" ? err.status : undefined;
    if ((msg.includes("PerDay") || msg.toLowerCase().includes("daily")) && activeModel === "gemini-3.8-flash-tts") {
      console.warn(`Daily free-tier quota reached on gemini-3.8-flash-tts; switching to gemini-3.8-flash-lite-tts (voice: ${VOICE_NAME})...`);
      activeModel = "gemini-3.8-flash-lite-tts";
      return generateBatch(segs, 0);
    }
    const isNonRetryable =
      (status === 400 || status === 401 || status === 403 || status === 404) &&
      !msg.includes("429") &&
      !msg.includes("RESOURCE_EXHAUSTED");
    if (!isNonRetryable && attempt < 5 && !msg.includes("PerDay")) {
      const m = msg.match(/retry in (\d+(?:\.\d+)?)s/i);
      const waitMs = m ? Math.ceil(Number(m[1]) * 1000) + 2000 : 22000;
      console.warn(`Rate limit / retry ${attempt + 1} for ${label} (${activeModel}): waiting ${(waitMs / 1000).toFixed(1)}s...`);
      await new Promise((r) => setTimeout(r, waitMs));
      return generateBatch(segs, attempt + 1);
    }
    throw err;
  }
}

await mkdir(OUT_DIR, { recursive: true });
await writeFile(path.join(OUT_DIR, "sfx_slam.wav"), makeDeskSlamWav());
console.log("Generated sfx_slam.wav");

const force = process.argv.includes("--force");

for (const batchIds of BATCHES) {
  const segs = batchIds.map((id) => SEG_BY_ID.get(id));
  let allCached = !force;
  if (allCached) {
    for (const s of segs) {
      try {
        const st = await stat(path.join(OUT_DIR, `${s.id}.wav`));
        if (st.size <= 1000) allCached = false;
      } catch {
        allCached = false;
      }
    }
  }
  if (allCached) {
    console.log(`Cached batch [${batchIds.join(", ")}]`);
    continue;
  }

  console.log(`Generating batch [${batchIds.join(", ")}] with ${activeModel} (voice: ${VOICE_NAME})...`);
  const rawWav = await generateBatch(segs);
  const splitWavs = await splitBatchWav(rawWav, segs);
  for (let i = 0; i < segs.length; i++) {
    const outPath = path.join(OUT_DIR, `${segs[i].id}.wav`);
    await writeFile(outPath, splitWavs[i]);
    console.log(`  saved ${segs[i].id}.wav (${wavDurationSec(splitWavs[i]).toFixed(2)}s)`);
  }
}

const manifestSegments = [];
let cursorFrame = 6;
for (const seg of SEGMENTS) {
  const fileName = `${seg.id}.wav`;
  const buf = await readFile(path.join(OUT_DIR, fileName));
  const durSec = wavDurationSec(buf);
  const audioFrames = Math.max(15, Math.ceil(durSec * FPS));
  const totalFrames = audioFrames + seg.padAfterFrames;
  manifestSegments.push({
    id: seg.id,
    speaker: seg.speaker,
    text: seg.text,
    audioFile: `audio/check_var/${fileName}`,
    durationSec: Number(durSec.toFixed(3)),
    audioFrames,
    startFrame: cursorFrame,
    endFrame: cursorFrame + totalFrames,
  });
  console.log(
    `manifest ${fileName}  ${durSec.toFixed(2)}s (${audioFrames}f)  [${cursorFrame}..${cursorFrame + totalFrames}]`
  );
  cursorFrame += totalFrames;
}

const manifest = {
  audioReady: true,
  model: activeModel,
  voice: VOICE_NAME,
  voiceProfile: VOICE_PROFILE,
  accent: "Southern Vietnamese (Saigon / Nam Bộ / Miền Tây)",
  fps: FPS,
  sfxSlam: "audio/check_var/sfx_slam.wav",
  totalFrames: cursorFrame,
  totalSec: Number((cursorFrame / FPS).toFixed(2)),
  segments: manifestSegments,
  short1Ids: ["s01_hook", "s06_var2_eraser", "s12_ending"],
  short2Ids: ["s01_hook", "s07_var3_eyes", "s09_dad_apology", "s12_ending"],
};

await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
console.log(`\nWrote ${MANIFEST_PATH} — full duration: ${manifest.totalSec}s (${manifest.totalFrames} frames)`);
