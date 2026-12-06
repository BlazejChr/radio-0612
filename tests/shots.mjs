// Szybkie zrzuty sceny intro w kilku rozdzielczościach: node tests/shots.mjs [szerxwys ...]
import { firefox } from "@playwright/test";
const URL = process.env.URL || "http://127.0.0.1:8642/";
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ["1440x900", "390x844"];
const out = process.env.OUT || "qa-shots";
const browser = await firefox.launch({ firefoxUserPrefs: { "media.volume_scale": "0.0" } });
for (const s of sizes) {
  const [width, height] = s.split("x").map(Number);
  const mobile = width < height;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL);
  await page.waitForTimeout(8600);
  await page.screenshot({ path: `${out}/intro-${s}.png` });
  console.log(s, errors.length ? errors : "ok");
  await ctx.close();
}
await browser.close();
