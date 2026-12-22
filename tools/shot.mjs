// CDP screenshot + console + metrics helper
// usage: node shot.mjs <url> <out.png> <width> <height> [full|view] [evalJs]
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [, , url, out, w = "1440", h = "1000", mode = "full", evalJs = ""] = process.argv;
const width = parseInt(w, 10), height = parseInt(h, 10);
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const prof = path.join(process.env.TEMP || "C:\\Users\\HADI\\AppData\\Local\\Temp", "cdp-shot-" + Math.random().toString(36).slice(2));
const proc = spawn(chrome, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
  "--remote-debugging-port=" + port, "--user-data-dir=" + prof, "about:blank"
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error("no devtools");
}
let ws, id = 0;
const pending = new Map();
const logs = [];
const errors = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
try {
  ws = new WebSocket(await getWs());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      errors.push("EXCEPTION: " + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    } else if (msg.method === "Runtime.consoleAPICalled") {
      const t = msg.params.type;
      if (t === "error" || t === "warning") logs.push(t + ": " + msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    } else if (msg.method === "Log.entryAdded") {
      if (msg.params.entry.level === "error") logs.push("LOG: " + msg.params.entry.text);
    }
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 700 });
  if (width < 700) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await send("Page.navigate", { url });
  await sleep(2600);
  if (evalJs) {
    const r = await send("Runtime.evaluate", { expression: evalJs, awaitPromise: true, returnByValue: true });
    console.log("EVAL:", JSON.stringify(r.result?.value !== undefined ? r.result.value : (r.exceptionDetails ? { exception: (r.exceptionDetails.exception?.description || r.exceptionDetails.text) } : null)));
    await sleep(900);
  }
  let clip;
  if (mode === "full") {
    const m = await send("Page.getLayoutMetrics");
    const s = m.cssContentSize || m.contentSize;
    clip = { x: 0, y: 0, width: s.width, height: s.height, scale: 1 };
  }
  const params = { format: "png", fromSurface: true, captureBeyondViewport: mode === "full" };
  if (clip) params.clip = clip;
  const shot = await send("Page.captureScreenshot", params);
  fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
  const metrics = await send("Runtime.evaluate", { expression: `JSON.stringify({title:document.title,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,vw:window.innerWidth,vh:window.innerHeight,hash:location.hash})`, returnByValue: true });
  console.log("METRICS:", metrics.result.value);
  if (logs.length) console.log("LOGS:", logs.join(" | "));
  if (errors.length) console.log("ERRORS:", errors.join(" | "));
  await send("Browser.close").catch(() => {});
} catch (e) {
  console.error("FAILED:", e.message);
  if (logs.length) console.log("LOGS:", logs.join(" | "));
  if (errors.length) console.log("ERRORS:", errors.join(" | "));
  process.exitCode = 1;
} finally {
  try { proc.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} process.exit(); }, 500);
}
