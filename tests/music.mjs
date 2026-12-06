// Sprawdza podpowiedź „Dotknij, aby włączyć muzykę” i jej zniknięcie po pierwszym dotknięciu.
import { firefox } from "@playwright/test";
const URL = process.env.URL || "http://127.0.0.1:8642/";
const b = await firefox.launch({ firefoxUserPrefs: { "media.volume_scale": "0.0", "media.autoplay.default": 1, "media.autoplay.blocking_policy": 2, "media.autoplay.block-webaudio": true, "media.autoplay.block-event.enabled": true } });
// AudioContext zachowuje się jak na iPhonie: wstrzymany, dopóki nie było gestu
const blockAutoplay = () => {
  const Real = window.AudioContext;
  let gesture = false;
  ["pointerup", "touchend", "keydown", "click"].forEach((t) => window.addEventListener(t, () => { gesture = true; }, true));
  window.AudioContext = class extends Real {
    constructor(...a) { super(...a); this._s = "suspended"; super.suspend(); }
    get state() { return this._s; }
    resume() {
      if (!gesture) return Promise.resolve();
      this._s = "running";
      return super.resume().then(() => this.dispatchEvent(new Event("statechange")));
    }
  };
};
const ctxA = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
await ctxA.addInitScript(blockAutoplay);
const p = await ctxA.newPage();
const errors = []; p.on("pageerror", (e) => errors.push(e.message));
await p.goto(URL); await p.waitForTimeout(1500);
const before = await p.evaluate(() => ({ waiting: document.getElementById("soundBtn").classList.contains("is-waiting"), label: document.getElementById("soundLabel").textContent }));
await p.mouse.click(60, 300); await p.waitForTimeout(800);
const after = await p.evaluate(() => ({ waiting: document.getElementById("soundBtn").classList.contains("is-waiting"), pressed: document.getElementById("soundBtn").getAttribute("aria-pressed") }));
// dotknięcie samej podpowiedzi nie może wyciszyć
const ctxB = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
await ctxB.addInitScript(blockAutoplay);
const p2 = await ctxB.newPage();
await p2.goto(URL); await p2.waitForTimeout(1500);
const w2 = await p2.evaluate(() => document.getElementById("soundBtn").classList.contains("is-waiting"));
await p2.click("#soundBtn"); await p2.waitForTimeout(800);
const viaBtn = await p2.evaluate(() => ({ waiting: document.getElementById("soundBtn").classList.contains("is-waiting"), pressed: document.getElementById("soundBtn").getAttribute("aria-pressed") }));
console.log(JSON.stringify({ before, after, hintShownSecond: w2, viaBtn, errors }));
await b.close();
