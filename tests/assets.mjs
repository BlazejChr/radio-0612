// Generuje assets/og.jpg (1200x630) i assets/apple-touch-icon.png (180x180).
import { firefox } from "@playwright/test";
const browser = await firefox.launch({ firefoxUserPrefs: { "media.volume_scale": "0.0" } });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto("http://127.0.0.1:8642/");
await page.waitForTimeout(8800);
await page.evaluate(() => { document.getElementById("soundBtn").style.display = "none"; document.getElementById("ui").style.visibility = "hidden"; });
await page.screenshot({ path: "assets/og.jpg" });
const icon = await browser.newPage({ viewport: { width: 180, height: 180 } });
await icon.goto("http://127.0.0.1:8642/assets/favicon.svg");
await icon.waitForTimeout(400);
await icon.screenshot({ path: "assets/apple-touch-icon.png", clip: { x: 0, y: 0, width: 180, height: 180 } });
await browser.close();
