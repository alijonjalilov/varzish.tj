/**
 * Security smoke tests against a running server.
 *   BASE_URL=http://localhost:3000 CHROMIUM_PATH=... TEST_OWNER_EMAIL=<login> TEST_OWNER_PASSWORD=... node tests/security.mjs
 */
import { chromium } from "playwright";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
let fails = 0;
const ok = (name, cond, extra = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${!cond && extra ? " — " + extra : ""}`); if (!cond) fails++; };
const st = async (path, init) => (await fetch(BASE + path, { redirect: "manual", ...init })).status;

// 1. secret / service files are not served
for (const p of ["/.env", "/.env.example", "/.git/config", "/package.json", "/drizzle/0000_init.sql", "/scripts/seed.ts", "/media/../.env", "/media/%2e%2e/.env"]) {
  const s = await st(p);
  ok(`not served: ${p}`, s === 404 || s === 307 || s === 308 || s === 400, String(s));
}
// 2. admin & staff APIs require login
ok("admin page → login redirect", [302, 303, 307].includes(await st("/admin/orders")));
ok("courier feed requires login", (await st("/api/courier/feed")) === 403);
ok("drafts API rejects cross-site POST", (await st("/api/admin/drafts", { method: "POST", headers: { origin: "https://evil.example" } })) === 403);
ok("drafts API rejects anonymous same-origin POST", (await st("/api/admin/drafts", { method: "POST", headers: { origin: BASE }, body: new FormData() })) === 403);
ok("upload API rejects anonymous POST", (await st("/api/admin/upload", { method: "POST", headers: { origin: BASE }, body: new FormData() })) === 403);
ok("cutout API rejects anonymous POST", (await st("/api/admin/cutout", { method: "POST", headers: { origin: BASE }, body: new FormData() })) === 403);
// 3. orders can't be enumerated
ok("random order token → 404", (await st("/ru/order/AAAAAAAAAAAAAAAAAAAAAAAA")) === 404);
ok("order status API: bad token rejected", (await st("/api/order/1234")) === 400);
// 4. headers
const h = (await fetch(BASE + "/ru")).headers;
ok("CSP with nonce", /script-src 'self' 'nonce-/.test(h.get("content-security-policy") ?? ""));
ok("frame-ancestors none", /frame-ancestors 'none'/.test(h.get("content-security-policy") ?? ""));
ok("HSTS", !!h.get("strict-transport-security"));
const fr = async (path, site) => (await fetch(BASE + path, { redirect: "manual", headers: { "sec-fetch-dest": "iframe", "sec-fetch-site": site } })).headers.get("content-security-policy") ?? "";
ok("framing: only our own /phone page, never the admin", /frame-ancestors 'self'/.test(await fr("/ru", "same-origin")) && /frame-ancestors 'none'/.test(await fr("/ru", "cross-site")) && /frame-ancestors 'none'/.test(await fr("/admin/login", "same-origin")));
ok("X-Frame-Options DENY", h.get("x-frame-options") === "DENY");
ok("nosniff", h.get("x-content-type-options") === "nosniff");
ok("no X-Powered-By", !h.get("x-powered-by"));
// 5. browser checks: XSS, negative quantity, cookies
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const ctx = await b.newContext(); await ctx.addCookies([{ name: "vz_ck", value: "0", url: BASE }]); const p = await ctx.newPage();
let dialog = false; p.on("dialog", (d) => { dialog = true; d.dismiss(); });
await p.goto(BASE + "/ru/catalog", { waitUntil: "networkidle" });
// tampered cart: negative and huge quantities are rejected/cleaned by the server
await p.evaluate(() => localStorage.setItem("vz_cart_v1", JSON.stringify([{ productId: 1, variantId: null, colorId: null, qty: -1 }])));
await p.goto(BASE + "/ru/checkout", { waitUntil: "networkidle" }); await p.waitForTimeout(800);
ok("negative quantity not accepted", !(await p.content()).includes("Подтвердить заказ") || (await p.content()).includes("Корзина пуста"));
// XSS via order name → shown as plain text in admin
const xss = `<img src=x onerror=alert(1)>Xss Test`;
const tok = await p.evaluate(async () => {
  const r = await fetch("/ru/catalog"); return r.ok;
});
await p.goto(BASE + "/ru/p/demo-sport-bottle-750", { waitUntil: "networkidle" });
const buy = p.locator('button:has-text("Купить сейчас"):visible').first();
if (await buy.count()) {
  await buy.click(); await p.waitForTimeout(700);
  if (!/checkout/.test(p.url())) { // the colour has to be chosen first
    await p.locator('[data-testid="open-colors"]:visible').first().click(); await p.waitForTimeout(700);
    await p.locator('[data-testid="options"]:visible button[aria-pressed="false"]').last().click(); await p.waitForTimeout(700); await buy.click();
  }
  await p.waitForURL(/checkout/); await p.waitForTimeout(800);
  await p.fill('input[name="name"]', xss); await p.fill('input[name="phone"]', "+992 90 111 22 33"); await p.fill('input[name="password"]', "Sinov-Xss-1"); await p.check('input[name="consent"]');
  await p.click('button:has-text("Создать аккаунт")'); await p.waitForSelector('[data-testid="who"]');
  ok("computer checkout: order in view, button only on the last step", await p.locator("aside.h-fit").isVisible() && !(await p.locator('button:has-text("Подтвердить заказ")').isVisible()));
  await p.fill('input[name="city"]', "Душанбе"); await p.fill('input[name="address"]', "<script>alert(2)</script> ул. Тест");
  await p.click('button:has-text("Далее"):visible');
  await p.check('input[name="consent"]'); await p.click('button:has-text("Подтвердить заказ")');
  await p.waitForURL(/\/order\//, { timeout: 15000 });
  const a = await ctx.newPage(); a.on("dialog", (d) => { dialog = true; d.dismiss(); });
  await a.goto(BASE + "/admin/login"); await a.fill('input[name="login"]', process.env.TEST_OWNER_EMAIL); await a.fill('input[name="password"]', process.env.TEST_OWNER_PASSWORD);
  await a.click('button:has-text("Войти")'); await a.waitForURL(BASE + "/admin");
  await a.goto(BASE + "/admin/orders?tab=all", { waitUntil: "networkidle" });
  await a.locator('a:near(:text("Xss Test"))').first().click().catch(() => {});
  await a.goto(BASE + "/admin/orders?q=" + encodeURIComponent("Xss"), { waitUntil: "networkidle" });
  const link = a.locator('[data-testid="order-card"] a').first(); await link.click(); await a.waitForTimeout(1200);
  ok("XSS in name/address rendered as text, never executed", !dialog && (await a.content()).includes("&lt;img src=x onerror=alert(1)&gt;"));
  const cookies = await ctx.cookies(); const adm = cookies.find((c) => c.name === "vz_admin");
  ok("admin cookie httpOnly + SameSite", !!adm && adm.httpOnly && adm.sameSite !== "None");
} else ok("XSS test product available", false);
await b.close();
console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
process.exit(fails ? 1 : 0);
