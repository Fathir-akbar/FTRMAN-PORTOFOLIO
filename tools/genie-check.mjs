import { spawn } from "node:child_process";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const port = 9300 + Math.floor(Math.random() * 400);
const chrome = spawn(CHROME, [
  "--headless=new",
  "--disable-gpu",
  `--remote-debugging-port=${port}`,
  "--window-size=1280,900",
  "--no-first-run",
  "--user-data-dir=" + process.env.TEMP + "/genie-check-" + Date.now(),
  "about:blank",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getTarget() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      const list = await res.json();
      const page = list.find((t) => t.type === "page");
      if (page) return page;
    } catch {}
    await sleep(200);
  }
  throw new Error("no target");
}

let ws;
let id = 0;
const pending = new Map();
const consoleErrors = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, { resolve, reject });
    ws.send(JSON.stringify({ id: callId, method, params }));
  });
}
async function evaluate(expression) {
  const res = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.result?.exceptionDetails) {
    throw new Error(JSON.stringify(res.result.exceptionDetails));
  }
  return res.result?.result?.value;
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " -> " + detail : ""}`);
}

try {
  const target = await getTarget();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
      else p.resolve(msg);
    } else if (msg.method === "Runtime.exceptionThrown") {
      consoleErrors.push(JSON.stringify(msg.params.exceptionDetails.text));
    }
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: "http://localhost:3000" });

  let hasSkip = false;
  for (let i = 0; i < 120; i++) {
    if (await evaluate(`!!document.querySelector(".preloader-skip")`)) {
      hasSkip = true;
      break;
    }
    await sleep(250);
  }
  check("intro skip button visible", hasSkip);
  await evaluate(`document.querySelector(".preloader-skip")?.click()`);
  await sleep(800);
  await evaluate(
    `window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))`
  );
  for (let i = 0; i < 60; i++) {
    if (await evaluate(`!!document.querySelector(".os-root")`)) break;
    await sleep(250);
  }
  check("desktop visible", await evaluate(`!!document.querySelector(".os-root")`));
  await sleep(400);

  // Buka dari ikon desktop kiri dan rekam frame animasi.
  const openRes = await evaluate(`(async () => {
    const icon = document.querySelector(".os-desktop-icon");
    const iconRect = icon.getBoundingClientRect();
    icon.click();
    const frames = [];
    await new Promise((res) => {
      const t0 = performance.now();
      const probe = () => {
        const win = document.querySelector(".os-window");
        if (win) {
          frames.push({
            t: Math.round(performance.now() - t0),
            clip: win.style.clipPath,
            opacity: win.style.opacity,
            content: win.style.getPropertyValue("--os-content-opacity"),
            transform: win.style.transform,
            winRect: win.getBoundingClientRect().toJSON(),
            off: { l: win.offsetLeft, t: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight },
          });
        }
        if (performance.now() - t0 > 900) return res();
        requestAnimationFrame(probe);
      };
      probe();
    });
    return { iconRect: iconRect.toJSON(), frames };
  })()`);

  const clips = openRes.frames.filter((f) => f.clip.startsWith("path"));
  const uniqueClips = new Set(clips.map((f) => f.clip));
  check("genie produces many distinct clip shapes", uniqueClips.size >= 4, `frames=${clips.length}, unique=${uniqueClips.size}`);
  check("clip path has curved edges + rounded corners", clips.length > 0 && clips.every((f) => f.clip.includes(" C ") && f.clip.includes(" Q ")));
  const last = openRes.frames[openRes.frames.length - 1];
  check("clip cleared after open", last.clip === "");
  check("opacity restored after open", !last.opacity);
  check("content opacity restored after open", !last.content, JSON.stringify(last.content));
  check("transform settles back to none", !last.transform, JSON.stringify(last.transform));
  const settleFrames = openRes.frames.filter((f) => f.transform && f.transform !== "none");
  check("subtle spring settle applied", settleFrames.length >= 1 && settleFrames.length <= 15, `settleFrames=${settleFrames.length}`);
  const scales = settleFrames.map((f) => Number((f.transform.match(/scale\(([\d.]+)\)/) || [])[1]));
  check("spring overshoot is subtle", scales.every((s) => s > 1 && s < 1.02), JSON.stringify(scales));
  const firstFrame = openRes.frames.find((f) => f.off);
  const layoutStable = openRes.frames.every(
    (f) =>
      f.off.l === firstFrame.off.l &&
      f.off.t === firstFrame.off.t &&
      f.off.w === firstFrame.off.w &&
      f.off.h === firstFrame.off.h
  );
  check(
    "no layout shift during animation",
    layoutStable,
    JSON.stringify({ first: firstFrame.off, last: last.off })
  );

  // Origin: frame pertama dekat ikon desktop kiri.
  const first = openRes.frames.find((f) => f.clip.startsWith("path"));
  const fm = first && first.clip.match(/M\s+(-?[\d.]+)\s+(-?[\d.]+)/);
  const startX = first ? first.winRect.left + Number(fm[1]) : NaN;
  const startY = first ? first.winRect.top + Number(fm[2]) : NaN;
  const dxIcon = Math.abs(startX + 13 - (openRes.iconRect.left + openRes.iconRect.width / 2));
  const dyIcon = Math.abs(startY + 8 - (openRes.iconRect.top + openRes.iconRect.height / 2));
  check("genie starts at desktop icon", dxIcon < 30 && dyIcon < 30, `dx=${dxIcon.toFixed(1)}, dy=${dyIcon.toFixed(1)}`);

  // Tutup: genie balik ke ikon desktop dan jendela terhapus.
  await sleep(300);
  const closeRes = await evaluate(`(async () => {
    const win = document.querySelector(".os-window");
    win.querySelector(".os-traffic-close").click();
    let closeFrames = 0;
    let lastClip = null;
    await new Promise((res) => {
      const t0 = performance.now();
      const probe = () => {
        const w = document.querySelector(".os-window");
        if (w && w.style.clipPath.startsWith("path")) {
          closeFrames++;
          lastClip = w.style.clipPath;
        }
        if (performance.now() - t0 > 600) return res();
        requestAnimationFrame(probe);
      };
      probe();
    });
    return { closeFrames, lastClip, removed: !document.querySelector(".os-window") };
  })()`);
  check("close animates with genie clip", closeRes.closeFrames >= 2, `closeFrames=${closeRes.closeFrames}`);
  check("window removed after close", closeRes.removed);

  // Buka dari dock: origin di ikon dock.
  const dockRes = await evaluate(`(async () => {
    const item = document.querySelector(".os-dock-item[data-app='about']") || document.querySelector(".os-dock-item");
    const iconRect = item.getBoundingClientRect();
    item.click();
    let first = null;
    await new Promise((res) => {
      const probe = () => {
        const win = document.querySelector(".os-window");
        if (win && win.style.clipPath.startsWith("path")) {
          first = { clip: win.style.clipPath, winRect: win.getBoundingClientRect().toJSON() };
          return res();
        }
        requestAnimationFrame(probe);
      };
      probe();
    });
    const m = first.clip.match(/M\\s+(-?[\\d.]+)\\s+(-?[\\d.]+)/);
    return {
      icon: iconRect.toJSON(),
      startX: first.winRect.left + Number(m[1]),
      startY: first.winRect.top + Number(m[2]),
    };
  })()`);
  const dxDock = Math.abs(dockRes.startX + 13 - (dockRes.icon.left + dockRes.icon.width / 2));
  const dyDock = Math.abs(dockRes.startY + 8 - (dockRes.icon.top + dockRes.icon.height / 2));
  check("genie starts at dock icon", dxDock < 30 && dyDock < 30, `dx=${dxDock.toFixed(1)}, dy=${dyDock.toFixed(1)}`);

  // Drag masih jalan.
  const dragRes = await evaluate(`(async () => {
    const win = document.querySelector(".os-window");
    const bar = win.querySelector(".os-win-titlebar");
    const before = win.getBoundingClientRect().left;
    const r = bar.getBoundingClientRect();
    const opts = (x, y) => ({ bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: "mouse" });
    bar.dispatchEvent(new PointerEvent("pointerdown", opts(r.left + 80, r.top + 20)));
    bar.dispatchEvent(new PointerEvent("pointermove", opts(r.left + 160, r.top + 40)));
    bar.dispatchEvent(new PointerEvent("pointerup", opts(r.left + 160, r.top + 40)));
    await new Promise((res) => setTimeout(res, 50));
    const after = document.querySelector(".os-window").getBoundingClientRect().left;
    return { before, after };
  })()`);
  check("drag still works", Math.abs(dragRes.after - dragRes.before - 80) < 4, JSON.stringify(dragRes));

  check("no runtime exceptions", consoleErrors.length === 0, consoleErrors.join("; "));

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exitCode = failed.length ? 1 : 0;
} catch (err) {
  console.error("ERROR", err);
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}
