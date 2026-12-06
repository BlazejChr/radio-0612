// Pełny przebieg audycji w Playwright (Firefox): node tests/qa.mjs [szerxwys ...]
// Wymaga działającego serwera: npm run serve
import { firefox } from "@playwright/test";
const URL = process.env.URL || "http://127.0.0.1:8642/";
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ["1440x900", "390x844"];
const out = process.env.OUT || "qa-shots";
const tag = process.env.DATA === "worst" ? "worst-" : process.env.REDUCED ? "reduced-" : "";
const shotsOn = process.env.SHOTS !== "0";
// testy są nieme: wyciszenie na poziomie przeglądarki
const browser = await firefox.launch({ firefoxUserPrefs: { "media.volume_scale": "0.0" } });
const report = [];

for (const s of sizes) {
  const [width, height] = s.split("x").map(Number);
  const mobile = width < height;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, deviceScaleFactor: 1, reducedMotion: process.env.REDUCED ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  // DATA=worst podmienia treści na najgorszy realistyczny przypadek (bez zmian w kodzie strony)
  if (process.env.DATA === "worst") await page.route("**/js/content.js", (r) => r.fulfill({ path: "tests/content-worst.js", contentType: "text/javascript" }));
  const errors = [];
  const issues = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfailed", (r) => errors.push("REQ FAIL " + r.url()));
  const shot = async (name) => { if (shotsOn) await page.screenshot({ path: `${out}/${tag}${s}-${name}.png` }); };
  const wait = (ms) => page.waitForTimeout(ms);
  const check = async (label) => {
    const r = await page.evaluate(() => {
      const de = document.documentElement;
      const panel = document.getElementById("panel");
      const ui = document.getElementById("ui").getBoundingClientRect();
      const btns = [...document.querySelectorAll("#controls .btn")].map((b) => b.getBoundingClientRect());
      return {
        hScroll: de.scrollWidth > innerWidth + 1,
        panelOverflow: panel.scrollHeight > panel.clientHeight + 2,
        uiOff: ui.bottom > innerHeight + 1 || ui.top < 0,
        btnOff: btns.some((b) => b.bottom > innerHeight || b.right > innerWidth || b.left < 0),
      };
    });
    for (const k in r) if (r[k]) issues.push(`${label}: ${k}`);
  };
  const clientXFor = (f) => page.evaluate((f) => {
    const svg = document.getElementById("radioSvg");
    const pt = svg.createSVGPoint();
    pt.x = 92 + (f / 25) * 416; pt.y = 150;
    const p = pt.matrixTransform(svg.getScreenCTM());
    return { x: p.x, y: p.y };
  }, f);
  const tuneTo = async (f) => {
    const now = await page.evaluate(() => parseFloat(document.getElementById("dial").getAttribute("aria-valuenow")));
    let a = await clientXFor(now);
    await page.mouse.move(a.x, a.y);
    await page.waitForTimeout(700); // paralaksa dojeżdża, potem mierzymy jeszcze raz
    a = await clientXFor(now);
    const b = await clientXFor(f);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / 12, a.y, { steps: 2 });
    await page.mouse.up();
    // na bardzo małych ekranach przeciągnięcie może minąć stację o włos: dociągamy strzałkami
    await page.waitForTimeout(900);
    const onStation = await page.evaluate(() => { const f = parseFloat(document.getElementById("dial").getAttribute("aria-valuenow")); return window.RADIO_CONTENT.stations.some((s) => Math.abs(s.freq - f) < 0.05); });
    if (!onStation) {
      await page.focus("#dial");
      const now2 = await page.evaluate(() => parseFloat(document.getElementById("dial").getAttribute("aria-valuenow")));
      const near = await page.evaluate((f) => window.RADIO_CONTENT.stations.map((s) => s.freq).sort((a, b) => Math.abs(a - f) - Math.abs(b - f))[0], f);
      const n = Math.round((near - now2) * 10);
      for (let i = 0; i < Math.abs(n); i++) await page.keyboard.press(n > 0 ? "ArrowRight" : "ArrowLeft");
      issues.push(`drag landed at ${now2}, keyboard used`);
    }
  };
  // przechodzi stację do końca, niezależnie od stylu (pisanie litera po literze czeka dłużej)
  const readStation = async (label, midShot) => {
    const next = page.getByRole("button", { name: "Dalej", exact: true });
    const done = page.getByRole("button", { name: "Szukaj kolejnej stacji", exact: true });
    for (let i = 0; i < 12; i++) {
      await next.or(done).first().waitFor({ timeout: 90000 });
      if (await done.count()) break;
      const before = await page.evaluate(() => document.querySelector(".s-progress")?.textContent);
      // przycisk mógł właśnie zniknąć przy zmianie strony: wtedy pętla po prostu sprawdza stan od nowa
      await next.click({ timeout: 8000 }).catch(async (e) => { if (process.env.DEBUG) console.log("MISS", label, before, "->", await page.waitForTimeout(400).then(() => page.evaluate(() => document.querySelector(".s-progress")?.textContent)), e.message.split("\n").filter((l) => /intercept|detached|not stable|visible/.test(l)).slice(0, 4).join(" | ")); });
      if (process.env.DEBUG) console.log("PAGE", label, before, "->", await page.evaluate(() => document.querySelector(".s-progress")?.textContent)); await wait(800); await check(label + "-p" + (i + 2));
      if (midShot && i === 1) await shot(midShot);
    }
  };
  const click = (name) => page.getByRole("button", { name, exact: true }).click();

  await page.goto(URL);
  await wait(8800);
  await shot("01-intro"); await check("intro");
  await click("Odbierz świąteczną transmisję");
  await wait(900);
  await shot("02-tuning"); await check("tuning");

  // stacja 1 — przeciągnięcie w pobliże, oczekiwany snap
  await tuneTo(20.8);
  await wait(500);
  await shot("03-near"); 
  await wait(900);
  await shot("04-station1"); await check("station1");
  await readStation("station1");
  await shot("05-station1-last");
  await click("Szukaj kolejnej stacji"); await wait(1200);

  // stacja 2 — klawiatura
  await page.focus("#dial");
  const cur = await page.evaluate(() => parseFloat(document.getElementById("dial").getAttribute("aria-valuenow")));
  const steps = Math.round((14.1 - cur) * 10);
  for (let i = 0; i < Math.abs(steps); i++) await page.keyboard.press(steps > 0 ? "ArrowRight" : "ArrowLeft");
  await wait(1400);
  await shot("06-station2"); await check("station2");
  await readStation("station2", "07-station2-p3");
  await shot("08-station2-last");
  await click("Szukaj kolejnej stacji"); await wait(1200);

  // stacja 3 — przeciągnięcie
  await tuneTo(1.9);
  await wait(1400);
  await wait(4000);
  await shot("09-station3"); await check("station3");
  await readStation("station3");
  await shot("10-station3-last");

  // powrót do stacji 1 przez preset
  const presets = await page.$$(".preset");
  await presets[0].click(); await wait(1500);
  const pre = await page.evaluate(() => document.querySelector(".s-freq")?.textContent);
  const want = await page.evaluate(() => window.RADIO_CONTENT.stations[0].freq.toFixed(1) + " MHz");
  if (pre !== want) issues.push("preset revisit failed: " + pre + " (oczekiwano " + want + ")");
  await shot("11-preset");
  await readStation("revisit");
  await click("Szukaj kolejnej stacji");

  // nieznany sygnał
  await wait(5200); await shot("12-unknown-mid");
  await wait(5600); await shot("13-unknown"); await check("unknown");
  await click("Nawiąż połączenie");
  await wait(2600); await shot("14-letter-start");
  await wait(16000); await shot("15-letter-end");
  await page.getByRole("button", { name: "Mimi ma coś dla Ciebie" }).click();
  await wait(3200); await shot("16-finale-scene"); await check("finale");
  await click("Otwórz kopertę");
  await wait(4200); await shot("17-gift-opening");
  await wait(6500); await shot("18-gift");
  const giftOff = await page.evaluate(() => {
    const t = document.getElementById("ticket").getBoundingClientRect();
    return t.left < 0 || t.right > innerWidth;
  });
  if (giftOff) issues.push("ticket off-screen");

  // odświeżenie — wznowienie
  await page.reload();
  await wait(1500);
  await shot("19-reload");
  const resumeBtn = await page.getByRole("button", { name: "Wróć do audycji" }).count();
  if (!resumeBtn) issues.push("no resume button after reload");

  report.push({ size: s, errors, issues });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 2));
