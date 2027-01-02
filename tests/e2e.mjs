/**
 * End-to-end smoke test of the main user & admin scenarios.
 * Requires: running server with demo data (npm run db:seed-demo), `npx playwright install chromium`.
 *   TEST_OWNER_EMAIL=<login> TEST_OWNER_PASSWORD=... npm run test:e2e
 * NOTE: creates test orders, a staff user and a test product — run only against a local/dev database.
 */
import { execFileSync } from "child_process";
const forgetFails = () => execFileSync("psql", [process.env.DATABASE_URL, "-qc", "delete from order_events where type='CODE_FAIL'"]);
import fs from "fs";
import { chromium } from "playwright";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "test-results"; fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
// the cookie bar is answered everywhere except in its own test
const rawContext = browser.newContext.bind(browser);
browser.newContext = async (o) => { const c = await rawContext(o); await c.addCookies([{ name: "vz_ck", value: "0", url: BASE }]); return c; };
const results = [];
const ok = (name, cond, extra = "") => { results.push(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`); };
const errs = [];
const newPage = async (ctx) => { const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(`${p.url()}: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && /Content.Security.Policy|Refused to/i.test(m.text())) errs.push("CSP: " + m.text().slice(0, 200)); }); return p; };

/* ---------------- storefront (mobile) ---------------- */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ru-RU" });
let p = await newPage(mctx);
await p.goto(BASE + "/", { waitUntil: "networkidle" });
ok("root redirects to a locale", /\/(tg|ru|en)$/.test(p.url()), p.url());
await p.goto(BASE + "/tg", { waitUntil: "networkidle" });
ok("Tajik homepage has Tajik UI", (await p.content()).includes("Намудҳои варзиш"));
await p.screenshot({ path: `${OUT}/m_home_tg.png`, fullPage: false });
// phones: menu has icons only for sports and no languages; the globe is at the bottom of the page
await p.click('button[aria-label="Меню"]'); await p.waitForTimeout(600);
const dr = p.locator('[data-ui="drawer"]');
ok("phone menu: icons, no language, staff sign-in without text", (await dr.locator('[data-testid="drawer-cats"] a').count()) > 10 && (await dr.locator("a[hreflang]").count()) === 0 && !(await dr.innerText()).includes("расонандагон"));
await dr.locator("button").first().click(); await p.waitForTimeout(600);
const home = await p.locator("main").innerText();
ok("phone home: product rows, no contacts panel", (await p.locator('[data-ui="phone-feed"] [data-pt-card]').count()) >= 4 && !(await p.locator('[data-ui="contact"]').first().isVisible().catch(() => false)), home.slice(0, 80));
await p.locator("footer button[aria-expanded]").click(); await p.waitForTimeout(300);
await p.click('footer a[hreflang="en"]:visible');
await p.waitForLoadState("networkidle");
ok("language switch to EN", p.url().endsWith("/en") && (await p.content()).includes("Sports"));
await p.goto(BASE + "/", { waitUntil: "networkidle" });
ok("language remembered between visits", p.url().endsWith("/en"), p.url());

// phones: the logo comes out of its first letter and goes back
{ const q = await newPage(p.context()); await q.goto(BASE + "/ru/catalog"); await q.waitForSelector('[data-testid="logo-word"]', { timeout: 8000 }); await q.waitForTimeout(2600); await q.screenshot({ path: `${OUT}/m_logo.png`, clip: { x: 0, y: 0, width: 390, height: 64 } });
  const w = await q.locator('[data-testid="logo-word"]').boundingBox(), i = await q.locator('header button:visible, header a[href$="/favorites"]:visible').first().boundingBox();
  ok("logo word appears and doesn't touch the icons", w.width > 110 && w.x + w.width <= i.x + 2, `${Math.round(w.x + w.width)} / ${Math.round(i.x)}`);
  await q.waitForSelector('[data-testid="logo-word"]', { state: "detached", timeout: 8000 }); ok("logo word goes back", true); await q.close(); }
// search: the hint text goes away on tap, names come from the first letter and narrow down
{ const q = await newPage(p.context()); await q.setViewportSize({ width: 1300, height: 800 }); await q.goto(BASE + "/ru/catalog", { waitUntil: "networkidle" });
  const inp = q.locator('[data-ui="inline-search"] input').first(); ok("search: example words before the tap", (await q.locator('[data-ui="inline-search"] [data-testid="search-words"]').count()) === 1);
  await inp.click(); ok("search: the field is empty after the tap", (await q.locator('[data-ui="inline-search"] [data-testid="search-words"]').count()) === 0);
  const names = async (t) => { const w = q.waitForResponse((r) => r.url().includes("/api/suggest") && decodeURIComponent(r.url()).endsWith("q=" + t)); await inp.pressSequentially(t.slice(-1)); const j = await (await w).json(); await q.waitForTimeout(200); return j.products.map((x) => x.name); };
  const one = await names("г"), two = await names("га"); const begins = (l, x) => l.length > 0 && l.every((n) => n.toLowerCase().split(/[^а-яёa-z0-9]+/).some((w) => w.startsWith(x)));
  ok("search: one letter gives what starts with it", begins(one, "г") && (await q.locator('[data-ui="inline-search"] a[href*="/p/"]').count()) === two.length, one.join());
  ok("search: the next letter leaves only what fits", begins(two, "га") && two.length <= one.length, two.join()); await q.screenshot({ path: `${OUT}/search.png` }); await q.close(); }
ok("cut photo: only real product photos", (await fetch(BASE + "/cut/products/none.webp")).status === 404 && (await fetch(BASE + "/cut/..%2F..%2Fpackage.json")).status === 404);
// catalog filters
await p.goto(BASE + "/ru/c/football", { waitUntil: "networkidle" });
const before = await p.locator("main a[href*='/p/']").count();
await p.goto(BASE + "/ru/c/football?size=42", { waitUntil: "networkidle" });
const after = await p.locator("main a[href*='/p/']").count();
ok("size filter narrows football list", after > 0 && after < before, `${before} → ${after}`);
await p.goto(BASE + "/ru/catalog?sort=price_asc", { waitUntil: "networkidle" });
const prices = await p.locator("main .font-display.text-lg").allInnerTexts();
const nums = prices.map((x) => Number(x.replace(/[^\d]/g, ""))).filter(Boolean);
ok("sort by price ascending", nums.length > 3 && nums.every((v, i) => i === 0 || v >= nums[i - 1]), nums.slice(0, 5).join(","));
await p.goto(BASE + "/ru/catalog?q=butsy", { waitUntil: "networkidle" });
ok("search latin→cyrillic (butsy)", (await p.locator("main a[href*='/p/']").count()) >= 2);
await p.goto(BASE + "/ru/c/fitness?stock=1&flag=new", { waitUntil: "networkidle" });
await p.screenshot({ path: `${OUT}/m_catalog.png` });

// product: colors + sizes + cart
// /phone: the shop on a phone and on a computer, side by side
{
  const q = await newPage(p.context()); await q.setViewportSize({ width: 1200, height: 860 });
  await q.goto(BASE + "/phone", { waitUntil: "load" });
  const f = q.frameLocator('[data-testid="phone-frame"]'), d = q.frameLocator('[data-testid="desk-frame"]');
  await f.locator("main [data-pt-card]").first().waitFor({ state: "attached", timeout: 15000 }); await d.locator("footer").first().waitFor({ state: "attached", timeout: 15000 });
  ok("phone and computer side by side, one button, no scrolling", await q.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.querySelectorAll("button").length === 0 && document.querySelectorAll("a").length === 1 && [...document.querySelectorAll("iframe")].every((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })));
  ok("the phone is a phone and the computer is a computer", !(await f.locator("header nav").first().isVisible().catch(() => false)) && (await d.locator("body").evaluate(() => innerWidth)) === 1440 && (await f.locator("body").evaluate(() => innerWidth)) === 390);
  await q.screenshot({ path: `${OUT}/phone_view.png` });
  await f.locator("main [data-pt-card]").first().click({ position: { x: 40, y: 80 } }); await f.locator('[data-ui="p-title"]:visible').first().waitFor({ timeout: 15000 });
  ok("phone view: products open inside the phone", true);
  await q.screenshot({ path: `${OUT}/phone_view2.png` }); await q.close();
}
// card ⇄ product page transition: grows into the page, "‹" returns to the same place; nothing is left behind
await p.goto(BASE + "/ru/catalog", { waitUntil: "networkidle" });
await p.evaluate(() => window.scrollTo({ top: 260, behavior: "instant" })); await p.waitForTimeout(300);
const clean = () => p.waitForFunction(() => !document.querySelector(".pt-layer") && !document.documentElement.dataset.pt, null, { timeout: 9000 });
await p.evaluate(() => { window.__pt = 0; new MutationObserver(() => { if (document.querySelector(".pt-layer")) window.__pt++; }).observe(document.body, { childList: true }); });
const tcard = p.locator("main [data-pt-card]").nth(2);
await tcard.click({ position: { x: 50, y: 90 } }); await p.waitForURL(/\/p\//); await clean();
ok("card opens with the transition", (await p.evaluate(() => window.__pt)) > 0 && !(await p.locator('[data-testid="pstage-back"]').isVisible()) && (await p.evaluate(() => scrollY)) === 0);
await p.goBack(); await p.waitForURL(/\/catalog/); await clean();
ok("back returns to the same place in the catalog", Math.abs((await p.evaluate(() => scrollY)) - 260) < 3 && await tcard.isVisible());
const bar0 = () => p.evaluate(() => document.querySelector("header").getBoundingClientRect().bottom);
await p.mouse.move(200, 400); await p.mouse.wheel(0, 500); await p.waitForTimeout(700); const hid = await bar0();
await p.mouse.wheel(0, -60); await p.waitForTimeout(600);
ok("phone: the top bar hides going down and returns going up", hid <= 0 && (await bar0()) > 40, `${hid}`);
await p.goto(BASE + "/ru/p/demo-football-boots-strike-fg", { waitUntil: "networkidle" });
await p.screenshot({ path: `${OUT}/m_product.png` });
const img1 = await p.locator("section img[priority], section .anim-swap").first().getAttribute("src");
const reel = () => p.locator('[data-testid="reel"]:visible > span').evaluateAll((e) => e.map((x) => x.style.transform).join());
const r0 = await reel(); await p.waitForTimeout(3100);
ok("sizes and colours slide by until one is chosen", (await p.locator('[data-testid="reel"]:visible').count()) === 2 && (await reel()) !== r0);
await p.locator('section button:has-text("Купить сейчас"):visible').first().click(); await p.waitForTimeout(300);
ok("buy without a choice: red «Выберите цвет и размер»", (await p.innerText('[data-testid="choose"]:visible')) === "Выберите цвет и размер" && p.url().includes("/p/"));
await p.screenshot({ path: `${OUT}/m_choose.png` });
await p.click('[data-testid="open-colors"]'); await p.waitForTimeout(600);
await p.click('[data-testid="options"]:visible button[aria-label="Белый"]'); await p.waitForTimeout(800);
const img2 = await p.locator("section .anim-swap").first().getAttribute("src");
ok("color switch changes main photo", img1 !== img2, `${(img1 || "").slice(-30)} → ${(img2 || "").slice(-30)}`);
const bg = await p.locator(".stage").first().evaluate((e) => getComputedStyle(e).getPropertyValue("--g-from"));
ok("product page is white unless the owner picked a colour", /#fff|255, 255, 255/i.test(bg), bg);
ok("all sizes selectable (everything in stock)", await p.locator('button[title="Нет этого размера"]').count() === 0);
await p.locator('section button[aria-label="В корзину"]:visible').first().click(); await p.waitForTimeout(300);
ok("add-to-cart requires size", (await p.innerText('[data-testid="choose"]:visible')) === "Выберите размер");
await p.click('[data-testid="open-sizes"]:visible'); await p.waitForTimeout(600); ok("sizes rolled out: a word says what is chosen", /^(Размер|Андоза|Size)/m.test(await p.locator('[data-testid="options"]:visible').evaluate((e) => e.parentElement.innerText)));
await p.click('[data-testid="options"]:visible button[aria-label="Размер 42"]'); await p.waitForTimeout(900);
ok("after a choice the capsule rolls back to the chosen size", (await p.getAttribute('[data-testid="options"]:visible', "data-open")) === null && (await p.locator('[data-testid="options"]:visible button[aria-pressed="true"]:visible').first().innerText()) === "42");
await p.locator('section button[aria-label="В корзину"]:visible').first().click(); await p.waitForTimeout(200);
ok("photo flies to the cart in the header", (await p.locator('[data-testid="fly"]').count()) === 1);
await p.waitForTimeout(1000);
ok("photo is gone after landing, the header cart shows the count", (await p.locator('[data-testid="fly"]').count()) === 0 && (await p.locator('[data-m="hdr-cart"]:visible').innerText()) === "1");
ok("added to cart", (await p.locator('section button[aria-label="В корзину"].bg-emerald-500:visible').count()) >= 1);
await p.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" })); await p.waitForTimeout(700);
const bar = p.locator('[data-testid="buy-bar"]');
ok("buy bar appears after scrolling, with «Размер 42»", (await bar.innerText()).includes("Размер 42") && (await bar.evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight + 1)));
await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(400);
const c0 = await p.locator('[data-testid="options"]:visible button[aria-pressed="true"]:visible').last().getAttribute("aria-label");
for (let i = 0; i < 2; i++) { await p.click('button[aria-label="→"]'); await p.waitForTimeout(300); }
ok("phone arrows lead to the next colour", (await p.locator('[data-testid="options"]:visible button[aria-pressed="true"]:visible').last().getAttribute("aria-label")) !== c0);
// single-color product: no swatches
await p.goto(BASE + "/ru/p/demo-dumbbells-2x10", { waitUntil: "networkidle" });
ok("no color switcher for single-color product", (await p.locator("text=Цвет:").count()) === 0);
await p.locator('section button[aria-label="В корзину"]:visible').first().click(); await p.waitForTimeout(300);
// everything on the site is in stock: no stock filter, no "В наличии" label, no "Популярное"
await p.goto(BASE + "/ru/catalog", { waitUntil: "networkidle" });
const cat = await p.locator("body").innerText();
ok("catalog cards have a white background", (await p.locator('[data-ui="card-img"]').first().evaluate((e) => getComputedStyle(e).backgroundColor)) === "rgb(255, 255, 255)");
ok("no stock filter / no «Популярное» in catalog", !cat.includes("Только в наличии") && !cat.includes("Популярное"));
// favorites
await p.locator('button[aria-label="В избранное"]:visible').first().click();
await p.reload({ waitUntil: "networkidle" });
ok("favorite persists after reload", (await p.locator('button[aria-label="В избранном"]').count()) >= 1);
await p.goto(BASE + "/ru/favorites", { waitUntil: "networkidle" }); await p.waitForTimeout(800);
ok("phones: only the copyright line under favorites", /^© \d{4} VARZISH/.test((await p.innerText("footer")).trim()) && (await p.locator("footer").boundingBox()).height < 140, (await p.innerText("footer")).slice(0, 60));
await p.evaluate(() => window.scrollTo(0, 1e6)); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/m_fav.png` });
ok("favorites page lists item", (await p.locator("main a[href*='/p/']").count()) >= 1);

// cart
await p.goto(BASE + "/ru/cart", { waitUntil: "networkidle" }); await p.waitForTimeout(1000);
ok("cart shows 2 lines", (await p.locator("main a.line-clamp-2").count()) === 2);
await p.locator('button[aria-label="+"]').first().click(); await p.waitForTimeout(900);
const total = await p.locator("aside b.font-display").innerText();
ok("quantity change recalculates total", total.includes("2"), total);
await p.screenshot({ path: `${OUT}/m_cart.png`, fullPage: true });

// checkout on a phone: three steps (contacts → delivery → payment)
const next = async () => { await p.locator('button:has-text("Далее"):visible').click(); await p.waitForTimeout(400); };
await p.goto(BASE + "/ru/checkout", { waitUntil: "networkidle" }); await p.waitForTimeout(1000);
// a guest signs up on the first step, and the contacts are ready
ok("guest: sign-up comes first", await p.locator('[data-testid="order-gate"]').isVisible() && (await p.locator('button:has-text("Подтвердить заказ")').count()) === 0);
await p.click('button:has-text("Создать аккаунт")'); await p.waitForTimeout(200);
ok("checkout validation", (await p.innerText('form [role="alert"]')).length > 3);
await p.fill('input[name="name"]', "Тест Покупатель");
await p.fill('input[name="phone"]', "+992 90 123 45 67"); await p.waitForTimeout(200);
ok("phone: +992 stays, number is split by three", (await p.inputValue('input[name="phone"]')) === "901 234 567");
await p.fill('input[name="password"]', "Kharid-2027"); await p.check('input[name="consent"]');
await p.screenshot({ path: `${OUT}/m_gate.png` });
await p.click('button:has-text("Создать аккаунт")'); await p.waitForSelector('[data-testid="who"]', { timeout: 15000 }); await p.waitForTimeout(600);
ok("after sign-up: delivery step, name and phone from the account, locked", (await p.innerText('[data-testid="me"]')).includes("Тест Покупатель\n+992 901 234 567") && (await p.locator('main form input[name="name"], main form input[name="phone"]').count()) === 0);
await p.click('[data-testid="add-recipient"]'); await p.waitForTimeout(300);
ok("another recipient: called first", (await p.innerText('[data-testid="recipient"]')).includes("Позвоним первым"));
await p.fill('input[name="phone2"]', "90123"); ok("no scolding while typing", (await p.locator('[data-testid="err-phone2"]').count()) === 0);
await p.locator('input[name="recipient"]').focus(); await p.waitForTimeout(150);
ok("after leaving the field: what exactly is missing", (await p.innerText('[data-testid="err-phone2"]')) === "Не хватает ещё 4 цифр");
await next(); ok("recipient without a name or phone is refused", await p.locator('input[name="recipient"]').isVisible());
await p.fill('input[name="phone2"]', "901234567"); await p.locator('input[name="recipient"]').focus(); await p.waitForTimeout(200);
ok("the customer's own number is refused as the recipient's", (await p.innerText('[data-testid="err-phone2"]')).includes("Это ваш номер"));
await p.fill('input[name="phone2"]', "918765432"); await p.fill('input[name="recipient"]', "Фирдавс"); await p.waitForTimeout(150);
ok("fixed: the error goes away by itself and a tick appears", (await p.locator('[data-testid="err-phone2"]').count()) === 0 && (await p.locator('[data-testid="ok-phone2"]').count()) === 1);
await p.screenshot({ path: `${OUT}/m_who.png`, fullPage: true });
await p.click('[data-testid="recipient"] button'); await p.waitForTimeout(200);
ok("recipient can be removed", (await p.locator('[data-testid="recipient"]').count()) === 0);
ok("Dushanbe fee 20 TJS shown", /20\s*смн/.test(await p.locator("main form").innerText()));
await p.click('button:has-text("Самовывоз")'); await p.waitForTimeout(200);
ok("pickup: town first and large", (await p.innerText('[data-testid="pickup-place"]')).startsWith("Душанбе")); await p.screenshot({ path: `${OUT}/m_pickup.png` });
ok("pickup: no city/address fields", (await p.locator('input[name="city"], input[name="address"]').count()) === 0);
await next();
ok("pickup: summary says 'Самовывоз' not 'Бесплатно'", (await p.locator("aside.h-fit").innerText()).includes("Самовывоз"));
await p.click('button:has-text("Переводом онлайн")'); await p.waitForTimeout(200);
ok("online payment: where to transfer", (await p.content()).includes("Номер для перевода"));
if (await p.locator('[data-testid="pay-banks"]').count()) { const [a, b] = await Promise.all([p.locator('[data-testid="pay-details"] .font-display').boundingBox(), p.locator('[data-testid="pay-banks"] img').last().boundingBox()]); ok("bank logos stay under the number", b.x + b.width <= a.x + a.width && b.height < 20); }
await p.screenshot({ path: `${OUT}/m_pay.png`, fullPage: true });
await p.click('button:has-text("Наличными при получении")');
await p.goBack(); await p.waitForTimeout(500);
ok("back returns to the previous step, nothing lost", await p.locator('button:has-text("Самовывоз")').isVisible() && (await p.innerText('[data-testid="me"]')).includes("Тест Покупатель"));
ok("only one delivery button", (await p.locator('main form button:has-text("Доставка")').count()) <= 2 && !/другие города|по Душанбе/.test(await p.innerText("main form")));
await p.locator('section button:has-text("Доставка"):visible').click(); await p.waitForTimeout(600);
const where = () => p.innerText('[data-testid="where-to"]'), city = p.locator('input[name="city"]'), leaveCity = async () => { await p.locator('input[name="address"]').focus(); await p.waitForTimeout(700); };
ok("Dushanbe: to the door", (await where()).includes("до двери") || (await where()).includes("к двери"));
await city.fill("Худжанд"); await p.waitForTimeout(700); ok("another town: to the taxi", (await where()).includes("до такси") && (await where()).includes("Худжанд"));
ok("regions cost the same as Dushanbe", /20\s*смн/.test(await p.locator('section button:has-text("Доставка"):visible').innerText()));
await city.fill("район Шохмансур"); await leaveCity(); ok("Dushanbe district: town first, to the door", (await city.inputValue()) === "Душанбе, район Шохмансур" && (await where()).includes("двери"), await city.inputValue());
await city.fill("Душанбе, район Рудаки"); await leaveCity(); ok("Rudaki is not Dushanbe: to the taxi", (await city.inputValue()) === "район Рудаки" && (await where()).includes("такси"), await city.inputValue());
await city.fill("Гиссарский район"); await leaveCity(); ok("district of another town: town first, to the taxi", (await city.inputValue()) === "Гиссар, Гиссарский район" && (await where()).includes("такси"));
await p.locator('input[name="city"]').fill("Д"); await p.waitForSelector('[role="option"]');
const towns = await p.locator('[role="option"]').allInnerTexts();
ok("city: one letter shows Dushanbe and districts", towns[0].startsWith("Душанбе") && towns.some((x) => x.includes("Дангара")) && towns.some((x) => x.includes("Джайхун")), towns.join());
await p.locator('[role="option"]').first().click();
await p.locator('input[name="address"]').fill("Бухоро"); await p.waitForSelector('[role="option"]');
await p.screenshot({ path: `${OUT}/m_hints.png` });
await p.locator('[role="option"]:has-text("ул. Бухоро")').click();
ok("address: a street is suggested, house number is typed after", (await p.inputValue('input[name="address"]')) === "ул. Бухоро, ");
await p.locator('input[name="address"]').pressSequentially("75");
ok("address hint keeps the typed house", (await p.inputValue('input[name="address"]')) === "ул. Бухоро, 75" && (await p.locator('[role="option"]').count()) === 0, JSON.stringify([await p.inputValue('input[name="address"]'), await p.locator('[role="option"]').allInnerTexts()]));
await next(); await p.locator('[data-testid="checkout-back"]:visible').click(); await p.waitForTimeout(400);
ok("arrow goes one step back", await p.locator('input[name="address"]').isVisible());
await p.fill('input[name="address"]', "ул. Рудаки 10, кв 5");
// the map: the address is found, the point can be moved, and a changed address drops it
await p.route("**/api/geo", (r) => r.fulfill({ json: { found: { lat: 38.5617, lon: 68.7998, exact: true } } })); await p.route("https://tile.openstreetmap.org/**", (r) => r.abort());
await p.click('[data-testid="show-map"]'); await p.waitForSelector('[data-testid="map-sheet"][data-state="exact"]'); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/m_map.png` });
{ const b = await p.locator('[data-testid="map"]').boundingBox(); await p.mouse.move(b.x + 150, b.y + 250); await p.mouse.down(); await p.mouse.move(b.x + 90, b.y + 190, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(700); }
await p.click('[data-testid="map-save"]'); ok("map: the point is set", (await p.innerText('[data-testid="show-map"]')).includes("отмечена"));
await p.fill('input[name="address"]', "ул. Рудаки 10, кв 6"); ok("map: another address needs a new point", (await p.innerText('[data-testid="show-map"]')).includes("Показать на карте"));
await p.fill('input[name="address"]', "ул. Рудаки 10, кв 5"); await p.click('[data-testid="show-map"]'); await p.waitForSelector('[data-testid="map-sheet"][data-state="exact"]'); await p.waitForTimeout(400); await p.click('[data-testid="map-save"]');
await p.screenshot({ path: `${OUT}/m_checkout.png`, fullPage: true }); await next();
await p.click('button:has-text("Подтвердить заказ")'); await p.waitForTimeout(500);
ok("order blocked without personal-data consent", p.url().includes("/checkout") && (await p.locator("text=Поставьте галочку").count()) === 1);
ok("consent links to privacy policy", (await p.locator('a[href="/ru/info/privacy"]:has-text("Политика конфиденциальности")').count()) >= 1);
await p.check('input[name="consent"]');
await p.click('button:has-text("Подтвердить заказ")');
await p.waitForURL(/\/order\//, { timeout: 15000 });
ok("order placed → order page", p.url().includes("/order/"));
ok("order number is 4 digits", /Заказ №\s*\d{4}(?!\d)/.test(await p.innerText("body")), (await p.innerText("h1, p")).slice(0, 80));
const orderUrl = p.url().split("?")[0];
ok("map: the point is saved with the order", /^38\.56\d+,68\.\d+$/.test(execFileSync("psql", [process.env.DATABASE_URL, "-qAtc", "select map_point from orders order by id desc limit 1"]).toString().trim()));
ok("order: big thank-you first", (await p.locator('[data-testid="order-banner"][data-big]').count()) === 1);
await p.waitForSelector('[data-testid="order-banner"]:not([data-big])', { timeout: 6000 }); await p.waitForTimeout(900);
ok("order: thank-you folds into one line with the number", (await p.locator('[data-testid="order-banner"]').boundingBox()).height < 60 && /Заказ №\s*\d{4}/.test(await p.innerText("h1")));
ok("order: three stages", (await p.locator('[data-testid="order-stages"] li').allInnerTexts()).join() === "Новый,Подтверждён,Доставляется");
await p.screenshot({ path: `${OUT}/m_order.png`, fullPage: true });
await p.goto(BASE + "/ru/cart", { waitUntil: "networkidle" });
ok("cart cleared after order", (await p.content()).includes("Корзина пуста"));

// regions order with oversized → pending fee
await p.goto(BASE + "/ru/p/demo-treadmill-run-x", { waitUntil: "networkidle" });
await p.locator('section button[aria-label="В корзину"]:visible').first().click(); await p.waitForTimeout(300);
await p.goto(BASE + "/ru/checkout", { waitUntil: "networkidle" }); await p.waitForTimeout(800);
await p.context().clearCookies(); await p.context().addCookies([{ name: "vz_ck", value: "0", url: BASE }]); await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(800);
await p.fill('input[name="name"]', "Регион Тест"); await p.fill('input[name="phone"]', "927001122"); await p.fill('input[name="password"]', "Kharid-2028"); ok("sign-up in an order: no extra explanations", !/один раз|подставятся/.test(await p.innerText("main"))); await p.check('input[name="consent"]');
await p.click('button:has-text("Создать аккаунт")'); await p.waitForSelector('[data-testid="who"]', { timeout: 15000 }); await p.waitForTimeout(600);
await p.click('[data-testid="add-recipient"]'); await p.fill('input[name="recipient"]', "Саид Получатель"); await p.fill('input[name="phone2"]', "+992 93 555 44 33");
await p.fill('input[name="city"]', "Худжанд"); await p.fill('input[name="address"]', "мкр 12"); await next();
ok("another town: only a transfer, in advance", (await p.locator('[data-testid="pay-ahead"]').count()) === 1 && (await p.locator('button:has-text("Наличными при получении")').count()) === 0);
await p.click('button:has-text("Переводом онлайн")');
ok("regions fee shows 'Уточняется'", (await p.locator("aside >> text=Уточняется").count()) >= 1);
await p.check('input[name="consent"]');
await p.click('button:has-text("Подтвердить заказ")'); await p.waitForURL(/\/order\//, { timeout: 15000 });
const regionOrderUrl = p.url();
ok("regional order page shows pending fee", (await p.content()).includes("Уточняется"));
await p.waitForTimeout(4800); await p.screenshot({ path: `${OUT}/m_order_pay.png`, fullPage: true });
ok("online order: number for the comment, recipient first", /^\d{4}$/.test((await p.locator('[data-testid="pay-comment"] .font-display').innerText()).trim()) && (await p.innerText('[data-testid="order-delivery"]')).startsWith("Саид Получатель"));

// «My orders»: what was ordered on this device, after signing out of nothing (the first account is left behind)
await p.context().clearCookies(); await p.context().addCookies([{ name: "vz_ck", value: "0", url: BASE }]);
await p.goto(BASE + "/ru/orders", { waitUntil: "networkidle" }); await p.waitForSelector('[data-testid="my-orders"] li');
ok("my orders lists both orders of this device", (await p.locator('[data-testid="my-orders"] li').count()) === 2 && !(await p.content()).includes("Тест Покупатель"));
await p.goto(BASE + "/ru/account", { waitUntil: "networkidle" });
ok("account page opens", (await p.innerText("h1")) === "Аккаунт");
// customer account: sign-up, orders and favorites follow, checkout is filled in, forgotten password
await p.goto(BASE + "/ru/account", { waitUntil: "networkidle" });
ok("telegram button is there but not active yet", await p.locator('[data-testid="telegram"]').isDisabled());
await p.click('[role="tab"]:has-text("Регистрация")');
const fillReg = async (pw) => { await p.fill('input[name="name"]', "Акаунт Тест"); await p.fill('input[name="phone"]', "933777001"); await p.fill('input[name="password"]', pw); };
await fillReg("123456"); await p.click('button:has-text("Создать аккаунт")'); await p.waitForTimeout(200);
ok("sign-up needs consent", (await p.innerText('[role="alert"]')).includes("галочку"));
await p.check('input[name="consent"]'); await p.click('button:has-text("Создать аккаунт")'); await p.waitForTimeout(900);
ok("too simple password is refused", (await p.innerText('[role="alert"]')).includes("простой"));
await p.fill('input[name="password"]', "Mudofia-77"); await p.click('button:has-text("Создать аккаунт")'); await p.waitForSelector('[data-testid="profile"]', { timeout: 10000 });
ok("signed up: profile opens", (await p.innerText('[data-testid="profile"]')).includes("+992 933 777 001"));
await p.click('[data-testid="profile-data"]'); ok("profile: warning about the name, phone is locked", await p.locator('[data-testid="name-once"]').isVisible() && (await p.innerText('[data-testid="profile"]')).includes("Номер изменить нельзя"));
await p.screenshot({ path: `${OUT}/m_name.png` });
await p.fill('input[name="name"]', "Аккаунт Тест"); await p.click('[data-testid="profile"] button:has-text("Сохранить")'); await p.waitForSelector("text=Сохранено"); await p.waitForTimeout(600);
await p.click('[data-testid="profile-data"]'); await p.waitForTimeout(300); ok("name can't be changed a second time", (await p.locator('input[name="name"]').count()) === 0 && (await p.innerText('[data-testid="profile"]')).includes("больше изменить нельзя")); await p.click('[data-testid="profile-data"]');
ok("session cookie is httpOnly", (await mctx.cookies()).some((c) => c.name === "vz_acc" && c.httpOnly && c.sameSite === "Lax"));
ok("orders made with another phone don't get into the account", (await p.locator('[data-testid="profile-active"]').count()) === 0);
await p.click('[data-testid="profile-data"]'); await p.fill('input[name="city"]', "Душанбе"); await p.fill('input[name="address"]', "ул. Айни, 5"); await p.keyboard.press("Escape");
await p.click('[data-testid="profile"] button:has-text("Сохранить")'); await p.waitForSelector("text=Сохранено");
await p.goto(BASE + "/ru/p/demo-dumbbells-2x10", { waitUntil: "networkidle" }); await p.locator('section button[aria-label="В избранное"]:visible').first().click(); await p.waitForTimeout(1800);
await p.screenshot({ path: `${OUT}/m_fav.png` });
await p.locator('section button:has-text("Купить сейчас"):visible').first().click(); await p.waitForURL(/checkout/); await p.waitForTimeout(1000);
ok("checkout is filled in from the account", (await p.innerText('[data-testid="me"]')).includes("Аккаунт Тест\n+992 933 777 001"));
ok("address is filled in too", (await p.inputValue('input[name="address"]')) === "ул. Айни, 5"); await next();
await p.check('input[name="consent"]'); await p.click('button:has-text("Подтвердить заказ")'); await p.waitForURL(/\/order\//, { timeout: 15000 });
await p.goto(BASE + "/ru/account", { waitUntil: "networkidle" });
ok("profile shows the order on its way", (await p.innerText('[data-testid="profile-active"]')).includes("Новый"));
await p.screenshot({ path: `${OUT}/m_profile.png` });
await p.click('[data-testid="sign-out"]'); await p.waitForSelector('[data-testid="account-up"]');
await p.goto(BASE + "/ru/favorites", { waitUntil: "networkidle" });
ok("signed out: favorites and account orders leave the phone", (await p.locator('[data-ui="card-img"]').count()) === 0 && (await p.evaluate(() => JSON.parse(localStorage.vz_orders_v1 || "[]").length)) === 2);
// another phone
const octx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ru-RU" }); const o2 = await newPage(octx);
await o2.goto(BASE + "/ru/account", { waitUntil: "networkidle" });
const signTab = (x) => x.click('[role="tab"]:has-text("Вход")'); await signTab(o2);
const enter = async (pw) => { await o2.fill('input[name="phone"]', "933777001"); await o2.fill('input[name="password"]', pw); await o2.click('[data-testid="account-in"] button:has-text("Войти"):not([role]):not([disabled])'); };
await enter("wrong-pass"); await o2.waitForSelector('[role="alert"]');
{ const m = await o2.locator("form [role=alert]").innerText(); ok("wrong password: no hint what is wrong", m.trim() === "Неверный номер или пароль", m); }
await enter("Mudofia-77"); await o2.waitForSelector('[data-testid="profile"]');
await o2.goto(BASE + "/ru/orders", { waitUntil: "networkidle" }); await o2.waitForSelector('[data-testid="my-orders"] li');
await o2.goto(BASE + "/ru/favorites", { waitUntil: "networkidle" }); await o2.waitForTimeout(800);
ok("another phone: same orders and favorites", (await o2.locator('[data-ui="card-img"]').count()) >= 1);
// forgot password
await p.goto(BASE + "/ru/account", { waitUntil: "networkidle" }); await signTab(p); await p.click('button:has-text("Забыли пароль?")'); await p.fill('input[name="phone"]', "933777001"); await p.click('button:has-text("Позвоните мне")');
await p.waitForSelector('[data-testid="account-code"]'); await p.screenshot({ path: `${OUT}/m_reset.png` });
// review submit (pending)
await p.goto(BASE + "/ru/p/demo-tennis-racket-ace", { waitUntil: "networkidle" });
ok("phone: description, specs and reviews are folded", (await p.locator("text=Артикул").count()) === 0 || !(await p.locator("dl").first().isVisible()));
await p.click('[data-testid="fold-specs"]'); ok("specs unfold", await p.locator("dl").first().isVisible());
await p.click('[data-testid="fold-description"]'); ok("only one of the two is open", !(await p.locator("dl").first().isVisible()));
ok("reviews are folded", !(await p.locator('[data-testid="buyers-only"]').isVisible())); await p.click('[data-testid="fold-reviews"]');
ok("reviews: no form for a passer-by, only the note", (await p.locator('textarea[name="text"]').count()) === 0 && (await p.innerText('[data-testid="buyers-only"]')).includes("Отзывы оставляют только те, кто купил"));
// buy now: only this item, cart untouched
await p.goto(BASE + "/ru/p/demo-treadmill-run-x", { waitUntil: "networkidle" });
await p.locator('section button:has-text("Купить сейчас"):visible').first().click();
await p.waitForURL(/\/checkout\?now=1/, { timeout: 10000 }); await p.waitForTimeout(1200);
const nowAside = await p.locator("aside.h-fit").textContent();
ok("buy now → checkout with only that item", nowAside.includes("Беговая дорожка") && !nowAside.includes("Гантели"));
await p.goto(BASE + "/ru/cart", { waitUntil: "networkidle" });
ok("buy now does not touch the cart", (await p.content()).includes("Корзина пуста"));
await mctx.close();

/* ---------------- admin (desktop) ---------------- */
const actx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const a = await newPage(actx);
await a.goto(BASE + "/admin", { waitUntil: "networkidle" });
ok("admin requires login", a.url().includes("/admin/login"));
await a.fill('input[name="login"]', process.env.TEST_OWNER_EMAIL); await a.fill('input[name="password"]', "wrong-password");
await a.click('button:has-text("Войти")'); await a.waitForTimeout(1200);
ok("wrong password rejected", (await a.content()).includes("Неверный логин или пароль"));
await a.fill('input[name="login"]', process.env.TEST_OWNER_EMAIL); await a.fill('input[name="password"]', process.env.TEST_OWNER_PASSWORD); await a.click('button:has-text("Войти")');
await a.waitForURL(BASE + "/admin", { timeout: 15000 });
ok("owner login", a.url().endsWith("/admin"));
await a.waitForTimeout(800);
await a.screenshot({ path: `${OUT}/a_dashboard.png`, fullPage: true });

// smart product creation
await a.goto(BASE + "/admin/products/new", { waitUntil: "networkidle" });
const [chooser] = await Promise.all([a.waitForEvent("filechooser"), a.click("text=Перетащите фото сюда")]);
await chooser.setFiles("public/demo/demo-treadmill-run-x-black-0.webp");
await a.locator('button:has-text("Редактировать")').first().waitFor({ timeout: 15000 });
ok("photo upload + compression", true);
// Cmd+V: a screenshot from the clipboard becomes a photo; text typed in a field isn't touched
const shots = a.locator('button:has-text("Редактировать")'); const had = await shots.count();
await a.evaluate(async () => {
  const c = document.createElement("canvas"); c.width = c.height = 300; c.getContext("2d").fillRect(0, 0, 200, 200);
  const d = new DataTransfer(); d.items.add(new File([await new Promise((r) => c.toBlob(r, "image/png"))], "image.png", { type: "image/png" }));
  document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
});
await shots.nth(had).waitFor({ timeout: 15000 }).catch(() => null);
ok("pasted screenshot is added to the photos", (await shots.count()) === had + 1);
await shots.nth(had).locator("xpath=..").locator("button").last().click(); await a.waitForTimeout(300);
// photo editor: background removed, another variant, erase + undo, accept → replaces the photo in the list
const px = (fx, fy) => a.evaluate(([fx, fy]) => { const c = document.querySelector('[data-testid="photo-canvas"]'); return c.getContext("2d").getImageData(c.width * fx | 0, c.height * fy | 0, 1, 1).data[3]; }, [fx, fy]);
const dlg = a.locator('[role="dialog"][aria-label="Редактор фото"]');
await a.setInputFiles('[data-testid="edit-file"]', "tests/fixtures/ball-on-floor.jpg");
await dlg.locator("text=Вариант 1 из 3").waitFor({ timeout: 30000 });
ok("photo editor: background removed automatically", (await px(0.02, 0.02)) === 0 && (await px(0.5, 0.5)) === 255);
await dlg.locator('button:has-text("Ещё вариант")').click(); await dlg.locator("text=Вариант 2 из 3").waitFor({ timeout: 30000 });
const cb = await a.locator('[data-testid="photo-canvas"]').boundingBox();
await a.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await a.mouse.down(); await a.mouse.move(cb.x + cb.width * 0.6, cb.y + cb.height / 2, { steps: 4 }); await a.mouse.up();
const erased = (await px(0.5, 0.5)) === 0;
await dlg.locator('button:has-text("Отменить шаг")').click();
ok("photo editor: eraser and undo", erased && (await px(0.5, 0.5)) === 255);
await dlg.locator('button:has-text("Принять")').click(); await dlg.waitFor({ state: "detached", timeout: 20000 });
ok("photo editor: edited photo added", (await a.locator('button:has-text("Редактировать")').count()) === 2);
await a.locator('button:has-text("Редактировать")').nth(1).click(); await a.setViewportSize({ width: 390, height: 844 });
await dlg.locator('button:has-text("Убрать фон автоматически"):not([disabled])').click(); await dlg.locator("text=Вариант 1 из 3").waitFor({ timeout: 30000 });
await a.screenshot({ path: `${OUT}/a_photo_editor_phone.png` });
ok("photo editor fits a phone", await dlg.locator('button:has-text("Принять")').evaluate((e) => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight; }));
await dlg.locator('button:has-text("Отмена")').click(); await a.setViewportSize({ width: 1440, height: 900 });
await a.fill('input[placeholder^="Например: Беговая"]', "Беговая дорожка Home Pro");
await a.waitForTimeout(300);
ok("smart suggestion appears for treadmill", (await a.locator("text=Подсказки").count()) === 1);
ok("suggests treadmill attributes", (await a.content()).includes("Мощность двигателя"));
await a.screenshot({ path: `${OUT}/a_product_new.png`, fullPage: false });
await a.locator('button:has-text("+ Характеристики")').click();
ok("section follows the typed name", (await a.locator('[data-testid="cats"] button[aria-pressed="true"]').allInnerTexts()).join() === "Фитнес и тренажёры");
await a.locator('button:has-text("Крупногабаритный")').first().click();
ok("only Russian name field (no TJ/EN tabs in step 2)", (await a.locator('button:has-text("TJ")').count()) === 0);
await a.locator('input[inputmode="decimal"]').first().fill("5999");
ok("white background selected by default", (await a.locator('button.border-brand:has-text("Белый")').count()) === 1);
await a.locator('button:has-text("Опубликовать")').first().click();
await a.waitForURL(/\/admin\/products\?done=published/, { timeout: 30000 });
ok("published: back to the product list with a note", (await a.locator('[data-testid="done"]').innerText()).includes("Опубликовано на сайте: Беговая дорожка Home Pro"));
const newId = new URL(a.url()).searchParams.get("id");
// "what is this?": a photo of a ball → its name is offered → one tap fills the name and the section
{
  const g = await newPage(actx);
  await g.goto(BASE + "/admin/products/new", { waitUntil: "networkidle" });
  await g.setInputFiles('input[type="file"][multiple]', "tests/fixtures/ball-on-floor.jpg");
  const b = g.locator('[data-testid="guess"] button').first(); await b.waitFor({ timeout: 40000 });
  ok("photo: product name suggested", /мяч/i.test(await b.innerText()), await b.innerText());
  await b.click();
  ok("photo: tap fills name and section", /мяч/i.test(await g.inputValue('input[placeholder^="Например: Беговая"]')) && (await g.locator('[data-testid="cats"] button[aria-pressed="true"]').count()) === 1);
  const col = g.locator('[data-testid="colors"]');
  await col.locator('[aria-label="Чёрный"]').click(); await col.locator('[aria-label="Красный"]').click();
  ok("colours are plain swatches with a tick", (await col.locator('[aria-pressed="true"]').count()) === 2 && (await col.innerText()).trim() === "" && (await g.locator('[aria-label="Цвет на фото"] button').count()) === 3);
  await col.locator('[aria-label="Красный"]').click();
  ok("second tap removes the colour", (await col.locator('[aria-pressed="true"]').count()) === 1);
  await g.close();
}
const page2 = await newPage(actx);
await page2.goto(BASE + "/en/catalog?q=Home%20Pro", { waitUntil: "networkidle" });
ok("new product visible on site (EN)", (await page2.content()).includes("Home Pro"));
await page2.close();
// unsaved changes: green button, question on a link and on Back
{
  const u = await newPage(actx); const save = u.locator('[data-testid="save"]'), dlg2 = u.locator('[data-testid="unsaved"]'), green = async () => /emerald/.test(await save.getAttribute("class"));
  const nameIn = 'input[placeholder^="Например: Беговая"]';
  await u.goto(BASE + "/admin/products", { waitUntil: "networkidle" }); await u.click(`a[href="/admin/products/${newId}"]`); await u.waitForSelector(nameIn); await u.waitForTimeout(700);
  ok("nothing changed: save button is plain", !(await green()));
  await u.fill(nameIn, "Беговая дорожка Home Pro 2"); ok("changed: save button is green", await green());
  await u.fill(nameIn, "Беговая дорожка Home Pro"); ok("changed back: plain again", !(await green()));
  await u.fill(nameIn, "Беговая дорожка Home Pro 3");
  await u.click('[data-testid="back-to-list"]'); await dlg2.waitFor(); await u.screenshot({ path: `${OUT}/a_unsaved.png` });
  await dlg2.locator('button:has-text("Остаться")').click(); ok("stay keeps the edits", (await u.inputValue(nameIn)) === "Беговая дорожка Home Pro 3");
  await u.evaluate(() => history.back()); await dlg2.waitFor();
  ok("browser Back asks too", /products\/\d+/.test(u.url()));
  await dlg2.locator('button:has-text("Не сохранять")').click(); await u.waitForURL(BASE + "/admin/products", { timeout: 8000 });
  ok("don't save: leaves, old name stays", !(await u.innerText("main")).includes("Home Pro 3"));
  await u.click(`a[href="/admin/products/${newId}"]`); await u.waitForSelector(nameIn); await u.waitForTimeout(500); await u.fill(nameIn, "Беговая дорожка Home Pro 4");
  await u.evaluate(() => history.back()); await dlg2.waitFor(); await dlg2.locator('button', { hasText: /^Сохранить$/ }).click(); await u.waitForURL(BASE + "/admin/products", { timeout: 20000 }); await u.waitForTimeout(800); await u.reload({ waitUntil: "networkidle" });
  ok("save from the question: saved and left", (await u.innerText("main")).includes("Home Pro 4"));
  await u.click(`a[href="/admin/products/${newId}"]`); await u.waitForSelector(nameIn); await u.waitForTimeout(500); await u.fill(nameIn, "Беговая дорожка Home Pro"); await save.click(); await u.waitForSelector("text=Сохранено"); await u.waitForTimeout(500);
  ok("after saving the button is plain", !(await green()));
  await u.evaluate(() => history.back()); await u.waitForURL(BASE + "/admin/products", { timeout: 8000 }); ok("after saving Back leaves at once", true);
  await u.goto(BASE + "/admin/categories", { waitUntil: "networkidle" }); await u.locator('button:has-text("/football")').click(); const inp = u.locator('main .border-t.p-5 input').first(); await inp.fill("Футбол 1"); await u.locator('button:has-text("/football")').click(); await dlg2.waitFor(); await dlg2.locator('button:has-text("Не сохранять")').click(); await u.waitForTimeout(400);
  ok("folding a changed category asks as well", (await u.locator('main .border-t.p-5 input').count()) === 0);
  await u.close();
}
// draft product straight from prepared photos
const draft = await a.evaluate(async () => {
  const c = document.createElement("canvas"); c.width = 600; c.height = 600; const g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 600, 600); g.fillStyle = "#1f6feb"; g.beginPath(); g.arc(300, 300, 200, 0, 7); g.fill();
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  const fd = new FormData(); fd.append("file", blob, "a.png"); fd.append("file", blob, "b.png");
  const r = await fetch("/api/admin/drafts", { method: "POST", body: fd }); return { status: r.status, j: await r.json() };
});
ok("draft from photos created (unpublished)", draft.status === 200 && !!draft.j.id, JSON.stringify(draft));
await a.goto(BASE + draft.j.editUrl, { waitUntil: "networkidle" });
ok("draft opens in product form with photos", (await a.locator('img[src*="/products/"], img[src*="products%2F"]').count()) >= 2);
const draftSlugCheck = await fetch(BASE + "/ru/catalog?q=" + encodeURIComponent("Новый товар")).then((r) => r.text());
ok("draft not visible on the site", !draftSlugCheck.includes("фото от"));

// orders: new (unseen) ones are marked
await a.goto(BASE + "/admin/orders", { waitUntil: "networkidle" });
ok("new orders: own tab, opened first, marked «Новый»", (await a.locator('[data-tab="new"][aria-current]').count()) === 1 && (await a.locator('[data-testid="order-card"]:has-text("Регион Тест") [data-testid="unseen"]').count()) === 1);
ok("orders are grouped by day", (await a.locator("#orders h2").first().innerText()).startsWith("Сегодня"));
await a.locator('[data-testid="order-card"]:has-text("Регион Тест") button[aria-label="Подробнее"]').click(); ok("card unfolds: phone and goods", (await a.locator('[data-testid="order-card"]:has-text("Регион Тест")').innerText()).includes("+992927001122"));
await a.screenshot({ path: `${OUT}/a_orders.png` });
await a.fill('input[name="q"]', "Регион"); await a.waitForURL(/q=/); await a.waitForTimeout(800); ok("search works while typing", (await a.locator('[data-testid="order-card"]').count()) === (await a.locator('[data-testid="order-card"]:has-text("Регион")').count()));
// orders: set fee & status
await a.goto(BASE + "/admin/orders?tab=solve", { waitUntil: "networkidle" });
ok("needs a decision: says why", (await a.locator('[data-testid="order-card"]:has-text("Регион Тест") [data-testid="reason"]').innerText()).includes("Назначьте цену"));
await a.locator('[data-testid="order-card"]:has-text("Регион Тест")').first().click({ position: { x: 200, y: 60 } }); await a.waitForURL(/\/admin\/orders\/\d+/); await a.waitForLoadState("networkidle");
await a.fill('input[placeholder="например, 50"]', "80");
await a.click('button:has-text("Есть, принять заказ")'); await a.waitForSelector('[data-testid="step-2"]');
await a.click('button[aria-label="История заказа"]');
await a.fill('textarea[placeholder="Заметка, видят только сотрудники"]', "Позвонить перед доставкой");
await a.click('button:has-text("Добавить заметку")'); await a.waitForTimeout(1200);
await a.reload({ waitUntil: "networkidle" });
ok("history is hidden behind an icon", (await a.locator("text=Позвонить перед доставкой").count()) === 0);
await a.click('button[aria-label="История заказа"]');
const hist = await a.content();
ok("order history records fee, status, note", hist.includes("Стоимость доставки") && hist.includes("Подтверждён") && hist.includes("Позвонить перед доставкой"));
await a.screenshot({ path: `${OUT}/a_order.png`, fullPage: true });
const cust = await newPage(actx);
await cust.goto(regionOrderUrl, { waitUntil: "networkidle" });
ok("customer sees final total after fee set", (await cust.innerText("main")).includes("80") && !(await cust.innerText("main")).includes("Уточняется"));

// couriers: create, assign with deadline, deliver → customer page updates live, finance splits delivery
const orderAdminUrl = a.url();
// «не получил» is settled by one button; the arrow returns to the tab he came from
{
  const sql = (q) => execFileSync("psql", [process.env.DATABASE_URL, "-qAtc", q]).toString().trim();
  const id = sql("select id from orders where name='Регион Тест' order by id desc limit 1"), was = sql(`select status from orders where id=${id}`);
  sql(`update orders set status='DELIVERED', customer_received=false, customer_received_at=now() where id=${id}`);
  await a.goto(BASE + "/admin/orders?tab=solve", { waitUntil: "networkidle" }); const card = a.locator(`[data-testid="order-card"]:has(a[href="/admin/orders/${id}"])`);
  ok("«не получил» asks for a decision", (await card.locator('[data-testid="reason"]').innerText()).includes("не получил"));
  await card.click({ position: { x: 200, y: 60 } }); await a.waitForURL(/\/admin\/orders\/\d+/); await a.waitForLoadState("networkidle"); await a.click('[data-testid="back-to-list"]'); await a.waitForURL(/orders\?tab=solve/); ok("the arrow goes back to «Нужно решить»", true);
  await card.locator('[data-testid="solved"]').click(); await card.waitFor({ state: "detached", timeout: 15000 }); ok("«Решено»: the order leaves «Нужно решить»", sql(`select complaint_solved_at is not null and customer_received = false from orders where id=${id}`) === "t");
  sql(`update orders set status='${was}', customer_received=null, customer_received_at=null, complaint_solved_at=null where id=${id}`);
}
await a.goto(BASE + "/admin/orders?tab=all", { waitUntil: "networkidle" });
ok("«Новый» mark disappears after opening the order", (await a.locator('[data-testid="order-card"]:has-text("Регион Тест")').count()) === 1 && (await a.locator('[data-testid="order-card"]:has-text("Регион Тест") [data-testid="unseen"]').count()) === 0);
await a.goto(BASE + "/admin/couriers", { waitUntil: "networkidle" });
await a.fill('input[placeholder="Имя"]', "Курьер Тест"); await a.fill('input[placeholder="Телефон"]', "+992900000001");
await a.click('button:has-text("Добавить")'); await a.waitForTimeout(1500);
ok("courier created", (await a.content()).includes("Курьер Тест"));
await a.goto(orderAdminUrl, { waitUntil: "networkidle" });
await a.click('button:has-text("Передать доставщику")'); await a.waitForTimeout(1200);
ok("cannot ship without courier", (await a.content()).includes("Выберите доставщика") && (await a.locator('[data-testid="step-2"]').count()) === 1);
const delivery = a.locator('[data-testid="step-2"]');
await cust.goto(regionOrderUrl, { waitUntil: "networkidle" });
ok("customer page shows live indicator", (await cust.locator('[data-testid="order-live"]').count()) === 1 && (await cust.locator('[data-testid="order-status"]').innerText()) === "Подтверждён");
const cv = await delivery.locator('option:has-text("Курьер Тест")').getAttribute("value");
await delivery.locator("select").selectOption(cv);
await delivery.locator('[data-testid="deadline"]').click();
const yr = delivery.locator('[role="spinbutton"][aria-label="Год"]'); await yr.focus(); await a.keyboard.press("ArrowDown"); await a.waitForTimeout(400);
await delivery.locator('[role="spinbutton"][aria-label="Часы"]').evaluate((e) => { e.scrollTop = 17 * 40; }); await a.waitForTimeout(500);
await delivery.locator('button:has-text("Готово")').click();
ok("deadline wheels: spun to 17:00 next year and closed", /\d{4}, 17:00/.test(await delivery.locator('[data-testid="deadline"]').innerText()) && (await delivery.locator('[data-testid="wheels"]').count()) === 0, await delivery.locator('[data-testid="deadline"]').innerText());
await delivery.locator("textarea").fill("Позвонить за 30 минут");
await delivery.locator('button:has-text("Передать доставщику")').click();
await cust.waitForSelector('text=Доставщик скоро вам позвонит', { timeout: 5000 }).catch(() => null);
ok("customer sees «Доставляется» and the deadline within seconds, without reload", (await cust.locator('[data-testid="order-status"]').innerText()) === "Доставляется" && /Доставим до \d\d:\d\d, \d+ [а-я]+/.test(await cust.innerText('[data-testid="order-promise"]')));
ok("customer never sees the courier's note", !(await cust.content()).includes("Позвонить за 30 минут"));
await a.reload({ waitUntil: "networkidle" });
ok("courier assigned, one action moved the order on", (await a.innerText('[data-testid="order-steps"]')).includes("Передан: Курьер Тест") && (await a.innerText('[data-testid="order-state"]')) === "Доставляется");
// courier login → courier panel with notifications
await a.goto(BASE + "/admin/couriers", { waitUntil: "networkidle" });
const cc = a.locator('section:has-text("Курьер Тест")');
await cc.locator('button:has-text("Подробнее")').click();
await cc.locator('button:has-text("Создать вход")').click();
await cc.locator('input[placeholder="Логин"]').fill("kuryer1"); await cc.locator('input[placeholder^="Пароль"]').fill("12345");
await cc.locator('button:has-text("Сохранить")').click(); await a.waitForTimeout(1500);
ok("owner creates courier login (5-char password)", (await cc.innerText()).includes("kuryer1"));
const kctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const k = await newPage(kctx); k.on("dialog", (d) => d.accept());
await k.goto(BASE + "/admin/login"); await k.fill('input[name="login"]', "Kuryer1"); await k.fill('input[name="password"]', "12345");
await k.click('button:has-text("Войти")'); await k.waitForURL(/\/admin\/courier/, { timeout: 15000 });
ok("courier: notice about the new delivery, tap opens its day", /вам новая доставка/.test(await k.innerText('[data-testid="notice"]')));
await k.screenshot({ path: `${OUT}/m_courier_day.png` });
await k.locator('[data-testid="notice"] button').first().click(); await k.waitForSelector('[data-testid="delivery-open"]'); await k.waitForTimeout(700); const dayUrl = k.url(); await k.screenshot({ path: `${OUT}/m_courier_taxi.png` });
ok("courier: a tapped notice goes away for good", (await k.locator('[data-testid="notice"]').count()) === 0);
const num = (await cust.innerText("h1")).match(/\d{4}/)[0]; // the customer's receipt code
ok("another town: no code is asked, the goods go to a taxi", (await cust.locator('[data-testid="say-code"]').count()) === 0 && (await k.locator('input[name="code"]').count()) === 0 && (await k.innerText('[data-testid="finish"]')).includes("Отдал таксисту"));
{ const html = await k.content(), feed = await k.evaluate(() => fetch("/api/courier/feed").then((r) => r.text())); ok("courier never gets the order number: page, notices, feed", !html.includes(num) && !feed.includes(num), html.includes(num) ? html.slice(html.indexOf(num) - 80, html.indexOf(num) + 20) : ""); }
ok("courier: how much is to do", /1 доставка/.test(await k.innerText('[data-testid="todo"]')));
const kt = await k.innerText('[data-testid="delivery-open"]'); ok("courier: nothing about online payment or his own pay inside", !/онлайн|Ваша оплата|80 смн/i.test(kt), kt);
ok("courier: the whole delivery fits one screen", await k.locator('[role="dialog"]').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight));
ok("courier sees second phone", (await k.locator('[data-testid="delivery-open"] a[href="tel:+992935554433"]').innerText()).includes("Получатель"));
ok("courier sees own order with phone, address and note", kt.includes("Саид Получатель") && kt.includes("Худжанд") && kt.includes("Позвонить за 30 минут"));
await k.goto(BASE + "/admin/orders", { waitUntil: "networkidle" });
ok("courier cannot open admin orders", k.url().includes("/admin/courier"));
await k.goto(dayUrl, { waitUntil: "networkidle" });
// the customer calls: another address → the courier is told what exactly changed
await a.goto(orderAdminUrl, { waitUntil: "networkidle" }); await a.click('button:has-text("Изменить данные")');
await a.fill('input[name="o-city"]', "район Сино"); await a.fill('input[name="o-address"]', "ул. Айни, 5, кв 12"); await a.click('[data-testid="order-details"] button:has-text("Сохранить")'); await a.waitForSelector('[data-testid="order-details"]', { state: "detached" });
await k.waitForSelector('[data-testid="notice"]:has-text("изменился адрес")', { timeout: 9000 }).catch(() => null);
ok("courier: address change comes by itself", (await k.locator('[data-testid="notice"]:has-text("Теперь: Душанбе, район Сино, ул. Айни, 5")').count()) === 1);
await k.screenshot({ path: `${OUT}/m_courier_notice.png`, fullPage: true });
await k.click('[data-testid="notice"] button:has-text("Понятно")'); await k.waitForTimeout(900); ok("courier: «Понятно» puts the notice away", (await k.locator('[data-testid="notice"]').count()) === 0);
await cust.waitForSelector('[data-testid="say-code"]', { timeout: 9000 }); ok("customer in Dushanbe: told to say the number on receipt", (await cust.innerText('[data-testid="say-code"]')).includes(num) && /назовите/i.test(await cust.innerText('[data-testid="say-code"]')));
await k.click('[data-testid="delivery"]'); await k.click('[data-testid="route"]'); const gm = decodeURIComponent(await k.getAttribute('[data-map="google"]', "href")); await k.waitForTimeout(400); await k.screenshot({ path: `${OUT}/m_maps.png` });
ok("route: asks which map, address without the flat", (await k.locator("[data-map]").count()) >= 5 && gm.includes("ул. Айни, 5, Душанбе, район Сино, Таджикистан") && !gm.includes("кв"), gm); await k.keyboard.press("Escape"); await k.waitForTimeout(300); await k.keyboard.press("Escape"); await k.waitForTimeout(200);
// another time
await a.locator('[data-testid="order-steps"] button:has-text("Изменить")').click(); await a.locator('[data-testid="deadline"]').click(); await a.locator('[role="spinbutton"][aria-label="Часы"]').evaluate((e) => { e.scrollTop = 18 * 40; }); await a.waitForTimeout(500); await a.locator('[data-testid="step-2"] button:has-text("Готово")').click(); await a.locator('[data-testid="step-2"] button:has-text("Сохранить")').click();
await k.waitForSelector('[data-testid="notice"]:has-text("изменилось время")', { timeout: 9000 }).catch(() => null);
ok("courier: time change says what it was and what it is", /Было: .*17:00\. Стало: .*18:00/.test(await k.innerText('[data-testid="notice"]').catch(() => "")));
await a.goto(orderAdminUrl, { waitUntil: "networkidle" });
await a.click('button:has-text("Шаг назад")'); await a.waitForSelector('[data-testid="step-2"]');
await k.waitForSelector('text=статус «Подтверждён»', { timeout: 9000 }).catch(() => null);
ok("courier gets notification when owner changes status", (await k.locator('text=статус «Подтверждён»').count()) >= 1);
await a.click('button:has-text("Передать доставщику")'); await a.waitForSelector('[data-testid="step-3"]');
await k.waitForTimeout(5000); await k.screenshot({ path: `${OUT}/m_courier.png` }); ok("courier: a short card", (await k.locator('[data-testid="delivery"]').boundingBox()).height < 80);
execFileSync("psql", [process.env.DATABASE_URL, "-qc", `update orders set payment_method='COD' where number='${num}'`]); await k.reload({ waitUntil: "networkidle" });
await k.click('[data-testid="delivery"]'); await k.waitForTimeout(400); ok("cash: the sum first, no code yet", /должен оплатить[\s\S]*смн/.test(await k.innerText('[data-testid="cash"]')) && (await k.locator('input[name="code"]').count()) === 0); await k.screenshot({ path: `${OUT}/m_courier_cash.png` });
await k.click('[data-testid="cash"] button'); ok("money taken: the sum shrinks to a tick, then the code is asked", (await k.locator('[data-testid="cash-done"]').count()) === 1 && await k.locator('input[name="code"]').isVisible()); const endBtn = k.locator('button:has-text("Завершить заказ")'); ok("finish button is grey until 4 digits", await endBtn.isDisabled() && /bg-zinc-200/.test(await endBtn.getAttribute("class"))); await k.waitForTimeout(400); await k.screenshot({ path: `${OUT}/m_courier_open.png` });
await k.fill('input[name="code"]', num === "1111" ? "2222" : "1111"); ok("four digits: the button turns green", await endBtn.isEnabled() && /bg-emerald-600/.test(await endBtn.getAttribute("class"))); await endBtn.click();
await k.waitForSelector('[data-testid="finish"] [role="alert"]'); ok("wrong number: red field, what to do", (await k.innerText('[data-testid="finish"] [role="alert"]')).startsWith("Номер не подходит") && /border-red-500/.test(await k.getAttribute('input[name="code"]', "class"))); await k.waitForTimeout(600); await k.screenshot({ path: `${OUT}/m_courier_code.png` });
for (let i = 0; i < 4; i++) { await k.fill('input[name="code"]', "111" + (i + 2)); await k.click('button:has-text("Завершить заказ")'); await k.waitForTimeout(900); }
await k.fill('input[name="code"]', num); await k.click('button:has-text("Завершить заказ")'); await k.waitForTimeout(900);
ok("five wrong numbers: even the right one has to wait", (await k.innerText('[data-testid="finish"] [role="alert"]')).includes("Слишком много"));
forgetFails(); await k.fill('input[name="code"]', num); await k.click('button:has-text("Завершить заказ")'); await k.waitForSelector('[data-testid="tick"]'); await k.waitForTimeout(1100); await k.screenshot({ path: `${OUT}/m_courier_tick.png` }); await k.waitForSelector('[data-testid="fold-done"]', { timeout: 9000 });
ok("finished ones are folded at first", (await k.locator('[data-testid="finished-order"]').count()) === 0); await k.click('[data-testid="fold-done"]');
ok("right number finishes it: grey card, nothing to press", /Всё доставлено/.test(await k.innerText('[data-testid="todo"]')) && (await k.locator('[data-testid="delivery"]').count()) === 0);
ok("finished card: green pay, no time", /\+80 смн/.test(await k.innerText('[data-testid="finished-order"]')) && !/\d\d:\d\d/.test(await k.innerText('[data-testid="finished-order"]')));
await k.click('[data-testid="finished-order"]'); await k.waitForTimeout(400); { const x = await k.innerText('[data-testid="finished-open"]'); ok("finished delivery opens: where, when, what; no phones", x.includes("ул. Айни, 5") && x.includes("Что везли") && /раньше на \d+ дн/.test(x) && x.includes("Код заказа") && !/\+992|Номер заказа|онлайн/i.test(x) && (await k.locator('[data-testid="finished-open"] a').count()) === 0, x); }
await k.screenshot({ path: `${OUT}/m_courier_done.png`, fullPage: true });
await k.goto(BASE + "/admin/courier?tab=history", { waitUntil: "networkidle" }); ok("courier history: delivery and money", /Вы заработали[\s\S]*Вы получили[\s\S]*Вам должны[\s\S]*Вы должны магазину[\s\S]*Передайте магазину/.test(await k.innerText("main")) && /Саид Получатель/.test(await k.innerText("main"))); await k.screenshot({ path: `${OUT}/m_courier_history.png` });
await k.goto(BASE + "/admin/courier?tab=changes", { waitUntil: "networkidle" }); ok("courier changes: read ones are kept", (await k.locator('[data-testid="notice"][data-read]').count()) >= 2 && (await k.locator('[data-testid="notice"]').count()) >= 4); await k.screenshot({ path: `${OUT}/m_courier_changes.png` });
await k.setViewportSize({ width: 1400, height: 900 }); await k.goto(dayUrl, { waitUntil: "networkidle" }); await k.screenshot({ path: `${OUT}/a_courier.png` });
ok("courier marks order delivered", !(await k.innerText("main")).includes("Позвонить за 30 минут"));
await kctx.close();
await cust.waitForSelector('a:has-text("Оставить отзыв")', { timeout: 6000 }).catch(() => null);
ok("the number was said: no «did you get it?», page updated by itself", (await cust.locator("text=Вы получили заказ?").count()) === 0);
ok("review prompt after answer", (await cust.locator('a:has-text("Оставить отзыв")').count()) >= 1);
ok("delivered: one green block, no stages", (await cust.locator('[data-testid="order-delivered"]').count()) === 1 && (await cust.locator('[data-testid="order-stages"]').count()) === 0);
{
  const c2 = await newPage(cust.context()); await c2.goto(cust.url(), { waitUntil: "networkidle" });
  await c2.click('[data-testid="reorder"]'); await c2.waitForTimeout(400); await c2.screenshot({ path: `${OUT}/m_reorder.png` });
  const add = c2.locator('[data-testid="again-item"] button[aria-label^="+"]').first(); await add.click();
  ok("order again: filled in as last time, the number can change", (await c2.locator('[data-testid="again-qty"]').first().innerText()) === "2");
  await c2.click('[data-testid="reorder-go"]'); await c2.waitForURL(/checkout\?now=1/, { timeout: 15000 }); await c2.waitForTimeout(1200); ok("order again: leads to the checkout", (await c2.locator('[data-testid="checkout-steps"]').count()) === 1); await c2.close();
}
await cust.screenshot({ path: `${OUT}/delivered.png` });
// review: only from the delivered order, once
await cust.locator('a:has-text("Оставить отзыв")').first().click(); await cust.waitForURL(/\/p\/.*review=/); await cust.waitForSelector('textarea[name="text"]:visible');
await cust.fill('input[name="name"]', "Тестер"); await cust.fill('textarea[name="text"]', "Отличная дорожка, рекомендую!");
await cust.click('button:has-text("Отправить")'); await cust.waitForTimeout(500);
ok("review needs consent", (await cust.locator("text=Поставьте галочку").count()) === 1);
await cust.check('form input[name="consent"]'); await cust.click('button:has-text("Отправить")'); await cust.waitForTimeout(900);
ok("review submitted for moderation", (await cust.content()).includes("после проверки"));
const reviewUrl = cust.url(); await cust.reload({ waitUntil: "networkidle" });
ok("second review from the same order is refused", (await cust.locator('textarea[name="text"]').count()) === 0 && (await cust.innerText('[data-testid="buyers-only"]')).includes("уже у нас"));
await cust.screenshot({ path: `${OUT}/m_order_delivered.png`, fullPage: true });
await a.reload({ waitUntil: "networkidle" });
ok("admin sees customer's answer", (await a.content()).includes("получил заказ"));
// cash: the courier took it, keeps his fee and owes the store the rest until somebody marks it
ok("order: cash in bold, the money is with the courier", (await a.locator('[data-testid="pay-kind"]').first().innerText()) === "Наличные" && /у доставщика[\s\S]*Курьер Тест взял[\s\S]*80 смн ему/.test(await a.innerText('[data-testid="cash-state"]')), await a.innerText('[data-testid="cash-state"]').catch(() => "none"));
await a.screenshot({ path: `${OUT}/a_cash_order.png`, fullPage: true });
await a.goto(BASE + "/admin/finance", { waitUntil: "networkidle" }); const board = a.locator('[data-testid="cash-courier"]:has-text("Курьер Тест")');
if (!(await board.evaluate((e) => e.open))) await board.locator("summary").click();
ok("finance: which courier owes, for which order, his fee taken off", /не передал за заказов: 1/.test(await board.innerText()) && (await board.innerText()).includes(`№ ${num}`) && /себе 80 смн/.test(await board.innerText()) && !/^0 смн/.test(await a.innerText('[data-testid="cash-sum"]')));
await a.screenshot({ path: `${OUT}/a_cash.png` });
await board.locator('[data-testid="cash-got"]').click(); await a.waitForSelector('[data-testid="cash-courier"]:has-text("всё передал")'); ok("cash handed over: the debt is gone", /^0 смн/.test(await a.innerText('[data-testid="cash-sum"]')) && (await board.innerText()).includes("Уже передал"));
await a.goto(orderAdminUrl, { waitUntil: "networkidle" }); ok("order: the money is in the store", (await a.innerText('[data-testid="cash-state"]')).includes("в магазине"));
await a.click('[data-testid="cash-undo"]'); await a.waitForSelector('[data-testid="cash-state"] [data-testid="cash-got"]'); ok("a wrong mark can be taken back", true);
execFileSync("psql", [process.env.DATABASE_URL, "-qc", `update orders set payment_method='ONLINE' where number='${num}'`]); // paid by transfer: the store owes him the fee
await a.goto(BASE + "/admin/couriers", { waitUntil: "networkidle" });
ok("delivery fee credited to courier", (await a.locator('section:has-text("Курьер Тест")').innerText()).includes("80"));
const ccard = a.locator('section:has-text("Курьер Тест")');
await ccard.locator('button:has-text("Подробнее")').click();
await ccard.locator('input[inputmode="decimal"]').fill("50"); await ccard.locator("select").selectOption("CARD");
await ccard.locator('button:has-text("Выплачено")').click(); await a.waitForTimeout(1500);
await ccard.locator('button:has-text("История")').click();
const ht = await ccard.innerText();
ok("partial payout recorded in history, 30 left", ht.includes("на карту") && ht.includes("−50") && /К ВЫПЛАТЕ\s*30/i.test(ht));
await a.goto(BASE + "/admin/finance?p=all", { waitUntil: "networkidle" });
const fin = await a.innerText("main");
ok("finance shows profit and separate delivery", fin.includes("Чистая прибыль") && fin.includes("Получено за доставку") && fin.includes("Курьер Тест"));
await a.screenshot({ path: `${OUT}/a_finance.png`, fullPage: true });
await cust.close();

// staff read the reset code out over the phone
await a.goto(BASE + "/admin/customers", { waitUntil: "networkidle" });
const req = a.locator('[data-testid="reset-request"]:has-text("Аккаунт Тест")'); await req.locator('button:has-text("Показать код")').click(); await req.locator('[data-testid="reset-code"]').waitFor();
await a.screenshot({ path: `${OUT}/a_reset.png` });
const rcode = await req.locator('[data-testid="reset-code"]').innerText();
await o2.goto(BASE + "/ru/account", { waitUntil: "networkidle" });
const rsctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ru-RU" }); const rs = await newPage(rsctx);
await rs.goto(BASE + "/ru/account", { waitUntil: "networkidle" }); await signTab(rs); await rs.click('button:has-text("Забыли пароль?")'); await rs.click('button:has-text("У меня уже есть код")');
const useCode = async (c) => { await rs.fill('input[name="phone"]', "933777001"); await rs.fill('input[name="code"]', c); await rs.click('button:has-text("Проверить код")'); };
await useCode(rcode === "000000" ? "111111" : "000000"); await rs.waitForSelector('[role="alert"]'); { const m = await rs.locator("form [role=alert]").innerText(); ok("wrong reset code is refused", m.includes("Код неверный"), m); }
ok("password is not asked before the code is checked", (await rs.locator('input[name="password"]').count()) === 0);
await useCode(rcode); await rs.waitForSelector('[data-testid="account-new"]'); await rs.screenshot({ path: `${OUT}/m_newpw.png` });
await rs.fill('input[name="password"]', "Navruz-2027"); await rs.click('button:has-text("Сохранить и войти")'); await rs.waitForSelector('[data-testid="profile"]'); ok("reset code from the call sets a new password", true);
await o2.reload({ waitUntil: "networkidle" }); ok("after a reset other phones are signed out", (await o2.locator('[data-testid="account-up"]').count()) === 1);
await rs.click('[data-testid="profile-del"]'); await rs.fill('input[name="del"]', "Navruz-2027"); await rs.click('button:has-text("Удалить навсегда")'); await rs.waitForSelector('[data-testid="account-up"]');
ok("customer can delete the account", true); await rsctx.close(); await octx.close();
// reviews moderation
await a.goto(BASE + "/admin/reviews", { waitUntil: "networkidle" });
await a.locator('article:has-text("Тестер") button:has-text("Опубликовать")').first().click(); await a.waitForTimeout(1200);
await a.goto(BASE + "/admin/reviews?status=PUBLISHED", { waitUntil: "networkidle" });
ok("review published via moderation", (await a.locator('article:has-text("Тестер")').count()) >= 1);
const seen = await newPage(actx); await seen.goto(reviewUrl.split("?")[0] + "#reviews", { waitUntil: "networkidle" }); await seen.waitForTimeout(400);
await seen.locator('[data-testid="verified"]:visible').first().click();
ok("green tick explains the verified buyer", (await seen.locator("text=Этот человек купил товар в нашем магазине").count()) === 1);
await seen.screenshot({ path: `${OUT}/verified.png` }); await seen.close();
// the owner closes the shop for a while: customers see a break, the owner sees the shop
{
  await a.goto(BASE + "/admin", { waitUntil: "networkidle" }); ok("lock: green while the shop is open", (await a.locator('[data-testid="site-lock"]:not([data-closed])').count()) === 1);
  await a.click('[data-testid="site-lock"]'); await a.click('[data-testid="site-sheet"] button:has-text("Сайт дорабатывается")');
  ok("lock: the customer's page is shown beside", (await a.innerText('[data-testid="closed-preview"]')).includes("Сайт дорабатывается")); await a.waitForTimeout(400); await a.screenshot({ path: `${OUT}/a_lock.png` });
  await a.click('[data-testid="site-sheet"] [role="tab"]:has-text("Анимация")'); await a.click('[data-testid="scenes"] button:has-text("Настольный теннис")');
  ok("lock: both previews show the chosen picture", (await a.locator('[data-testid="closed-preview"] [data-scene="pingpong"], [data-testid="closed-preview-desktop"] [data-scene="pingpong"]').count()) === 2); await a.screenshot({ path: `${OUT}/a_lock_anim.png` });
  await a.check('input[name="closed-rotate"]');
  await a.click('[data-testid="site-sheet"] button:has-text("Закрыть сайт")'); await a.waitForSelector('[data-testid="site-lock"][data-closed]'); await a.waitForTimeout(4500);
  const gx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "ru-RU" }), g = await newPage(gx);
  const r1 = await g.goto(BASE + "/ru/catalog"); ok("closed shop: customers see the chosen text (503)", r1.status() === 503 && (await g.innerText("main")).includes("Сайт дорабатывается"));
  await g.screenshot({ path: `${OUT}/m_closed.png` }); ok("closed page: the logo takes turns in three scripts", (await g.locator('[data-testid="logo-turn"] img').count()) === 3);
  { const sc = () => g.locator("[data-scene]").getAttribute("data-scene"), was = await sc(); await g.clock.install(); await g.reload(); await g.waitForTimeout(600); await g.clock.fastForward(31_000); await g.waitForTimeout(300); ok("closed page: another picture after 30 seconds", was === "pingpong" && (await sc()) === "tennis", `${was} ${await sc()}`); } ok("closed shop: in Tajik too", (await g.goto(BASE + "/tg")).status() === 503 && (await g.innerText("main")).includes("такмил"));
  ok("closed shop: an order page still opens", (await g.goto(regionOrderUrl)).status() === 200);
  ok("closed shop: admin sign-in still opens", (await g.goto(BASE + "/admin/login")).status() === 200);
  ok("looking as a customer is for staff only", await (async () => { await g.goto(BASE + "/admin/guest"); return g.url().includes("/admin/login") && !(await gx.cookies()).some((c) => c.name === "vz_guest"); })());
  const own = await newPage(actx); ok("closed shop: the owner sees it, with a red lock", (await own.goto(BASE + "/ru/catalog")).status() === 200 && (await own.locator('[data-testid="shop-lock"].bg-red-600').count()) === 1);
  await own.goto(BASE + "/admin/guest"); ok("owner looks as a customer: the closed page and the way back", (await own.locator('[data-testid="closed"]').count()) === 1 && (await own.innerText('[data-testid="guest-bar"]')).includes("Вернуться")); await own.screenshot({ path: `${OUT}/a_guest.png` });
  await own.click('[data-testid="guest-bar"] a'); await own.waitForURL(/\/admin$/); ok("back: the owner sees the shop again", (await own.goto(BASE + "/ru/catalog")).status() === 200); await own.close();
  // his own words
  await a.click('[data-testid="site-lock"]'); await a.click('[data-testid="site-sheet"] button:has-text("Свой текст")'); await a.fill('input[name="closed-title"]', "Скоро <b>вернёмся</b>"); await a.fill('textarea[name="closed-text"]', "Проверка текста"); await a.click('button:has-text("Сохранить")'); await a.waitForTimeout(6000);
  await g.goto(BASE + "/ru"); ok("closed shop: the owner's own words, as plain text", (await g.innerText("main")).includes("Скоро <b>вернёмся</b>") && (await g.innerText("main")).includes("Проверка текста"));
  await a.reload({ waitUntil: "networkidle" }); await a.click('[data-testid="site-lock"]'); await a.click('button:has-text("Открыть сайт")'); await a.waitForSelector('[data-testid="site-lock"]:not([data-closed])'); await a.waitForTimeout(4500);
  ok("open again", (await g.goto(BASE + "/ru/catalog")).status() === 200); await gx.close();
}
// cookie bar, own visitor counter, 404, link picture, contacts, site check
{
  const vx = await rawContext({ viewport: { width: 390, height: 844 }, locale: "ru-RU" }), v = await newPage(vx); const sent = []; v.on("request", (r) => { if (r.url().includes("/api/track")) sent.push(r.postData()); });
  await v.goto(BASE + "/ru?utm_source=instagram", { waitUntil: "networkidle" }); await v.waitForSelector('[data-testid="cookies"]');
  await v.screenshot({ path: `${OUT}/m_cookies.png` });
  ok("cookie bar: nothing is counted before the answer", sent.length === 0 && !(await vx.cookies()).some((c) => c.name === "vz_vid"));
  await v.click('[data-testid="cookies"] button:has-text("Разрешить")'); await v.waitForTimeout(700);
  ok("allowed: the visit is counted, the bar is gone", sent.length === 1 && sent[0].includes("instagram") && (await v.locator('[data-testid="cookies"]').count()) === 0 && (await vx.cookies()).some((c) => c.name === "vz_vid" && c.httpOnly));
  await v.goto(BASE + "/ru/p/demo-tennis-racket-ace", { waitUntil: "networkidle" }); await v.waitForTimeout(1600);
  const og = await v.getAttribute('meta[property="og:image"]', "content"), pic = await fetch(og.replace(/^https?:\/\/[^/]+/, BASE));
  ok("product link has its own picture", pic.status === 200 && pic.headers.get("content-type") === "image/png" && /\/og\/ru\/demo-tennis-racket-ace\.png/.test(og)); fs.writeFileSync(`${OUT}/og.png`, Buffer.from(await pic.arrayBuffer()));
  ok("picture of an unknown product: 404", (await fetch(BASE + "/og/ru/no-such.png")).status === 404);
  const nf = await v.goto(BASE + "/tg/nest"); ok("404 page: offside, in the right language", nf.status() === 404 && (await v.innerText('[data-testid="offside"]')).includes("Дидани молҳо")); await v.goto(BASE + "/ru/net-takoy", { waitUntil: "networkidle" }); await v.screenshot({ path: `${OUT}/m_404.png` });
  await v.route("**/ru/catalog**", async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue(); });
  await v.click('[data-testid="offside"] a:has-text("Смотреть товары")'); await v.waitForSelector('[data-testid="nav-progress"]'); ok("slow page: red line and grey cards", (await v.locator('[data-testid="nav-skeleton"]').count()) === 1); await v.screenshot({ path: `${OUT}/m_loading.png` });
  await v.waitForURL(/catalog/); await v.waitForTimeout(500); ok("loaded: the line is gone", (await v.locator('[data-testid="nav-progress"]').count()) === 0);
  await a.goto(BASE + "/admin/visitors", { waitUntil: "networkidle" }); const vt = await a.innerText("main");
  ok("visitors in the admin: source and steps", vt.includes("Instagram") && /Открыли товар/.test(vt)); await a.screenshot({ path: `${OUT}/a_visitors.png` });
  await a.goto(BASE + "/admin/settings", { waitUntil: "networkidle" }); const was = await a.inputValue('input[name="mapPoint"]');
  await a.fill('input[name="mapPoint"]', "https://www.google.com/maps/@38.5598,68.7870,17z"); await a.click('button:has-text("Сохранить настройки")'); await a.waitForSelector("text=Сохранено");
  await v.unroute("**/ru/catalog**"); await v.route("https://www.openstreetmap.org/**", (r) => r.fulfill({ contentType: "text/html", body: "map" }));
  await v.goto(BASE + "/ru/info/contacts", { waitUntil: "networkidle" }); ok("contacts: free map with the shop", ((await v.getAttribute('[data-testid="contacts"] iframe', "src")) ?? "").includes("marker=38.5598,68.787")); await v.screenshot({ path: `${OUT}/m_contacts.png` });
  await a.fill('input[name="mapPoint"]', was); await a.click('button:has-text("Сохранить настройки")'); await a.waitForTimeout(1500);
  await a.goto(BASE + "/admin/check", { waitUntil: "networkidle" }); const ct = await a.innerText('[data-testid="check"]'); ok("site check: all pages open, tells what is missing", ct.includes("Все страницы открываются") && ct.includes("Нет точного адреса"), ct.slice(0, 60)); await a.screenshot({ path: `${OUT}/a_check.png`, fullPage: true });
  await v.goto(BASE + "/ru/info/privacy", { waitUntil: "networkidle" }); await v.click('button:has-text("Только нужные")'); sent.length = 0; await v.goto(BASE + "/ru", { waitUntil: "networkidle" }); await v.waitForTimeout(1600); ok("answer changed on the privacy page: not counted any more", sent.length === 0);
  await vx.close();
}
// one customer: everything about him opens on tap
await a.goto(BASE + "/admin/customers", { waitUntil: "networkidle" }); await a.locator('tr:has-text("Регион Тест") td').nth(2).click(); await a.waitForURL(/\/admin\/customers\/\d+$/); await a.waitForLoadState("networkidle");
ok("customer page: history is folded", !(await a.innerText("main")).includes("Беговая дорожка")); await a.screenshot({ path: `${OUT}/a_customer.png` });
await a.click('button:has-text("История заказов")'); await a.waitForTimeout(300); ok("customer: history opens with goods", (await a.innerText('[role="dialog"]')).includes("Беговая дорожка")); await a.screenshot({ path: `${OUT}/a_customer_history.png` }); await a.keyboard.press("Escape");
await a.click('button:has-text("Оплаты")'); ok("customer: payments", /Оплачен/.test(await a.innerText('[role="dialog"]'))); await a.keyboard.press("Escape");
// bulk delete orders
await a.goto(BASE + "/admin/orders?tab=all", { waitUntil: "networkidle" });
ok("checkboxes only in the select mode", !(await a.locator('input[data-bulk]').first().isVisible())); await a.click('button:has-text("Выбрать")');
await a.locator('[data-testid="order-card"]:has-text("Тест Покупатель") input[data-bulk]').first().check();
ok("bulk bar shows selection", (await a.locator("text=Выбрано: 1").count()) === 1);
a.once("dialog", (d) => d.accept());
await a.click('button:has-text("Удалить выбранные")'); await a.waitForTimeout(2000);
await a.reload({ waitUntil: "networkidle" });
ok("selected order deleted", (await a.locator('[data-testid="order-card"]:has-text("Тест Покупатель")').count()) === 0);
await a.goto(BASE + "/admin/couriers", { waitUntil: "networkidle" });
await a.locator('section:has-text("Курьер Тест") button:has-text("Подробнее")').click();
ok("couriers page has workers/couriers tabs and courier rights", (await a.locator('a:has-text("Работники")').count()) >= 1 && (await a.locator("text=Права доставщика").count()) >= 1);
a.once("dialog", (d) => d.accept());
await a.locator('section:has-text("Курьер Тест") button:has-text("Очистить его историю")').click(); await a.waitForTimeout(1500);
ok("courier history cleared in his profile (kept for owner)", (await a.locator('section:has-text("Курьер Тест") >> text=очищена').count()) >= 1 && (await a.locator('section:has-text("Курьер Тест") >> text=к выплате').count()) >= 1);
await a.locator('section:has-text("Курьер Тест") button[role="switch"]').first().click(); await a.waitForTimeout(1500); await a.reload({ waitUntil: "networkidle" });
ok("courier switched off by toggle", (await a.locator('section:has-text("Курьер Тест") button[role="switch"][aria-checked="false"]').count()) === 1);
await a.locator('section:has-text("Курьер Тест") input[data-bulk="couriers"]').check();
a.once("dialog", (d) => d.accept());
await a.click('button:has-text("Удалить выбранные")'); await a.waitForTimeout(1500); await a.reload({ waitUntil: "networkidle" });
ok("courier deleted via selection", (await a.locator('section:has-text("Курьер Тест")').count()) === 0);
// design switch
await a.goto(BASE + "/admin/design", { waitUntil: "networkidle" });
await a.locator('[data-testid="theme-court"]').click(); await a.waitForTimeout(1500);
const th = await fetch(BASE + "/ru").then((r) => r.text());
ok("design «Корт» switched on for the site", th.includes('data-theme="court"'));
await a.reload({ waitUntil: "networkidle" });
await a.locator('[data-testid="theme-energy"]').click(); await a.waitForTimeout(1500);
ok("design back to «Энергия»", (await fetch(BASE + "/ru").then((r) => r.text())).includes('data-theme="energy"'));
await a.goto(BASE + "/admin/login", { waitUntil: "networkidle" }).catch(() => {});

// homepage: switch hero product on banner #2
await a.goto(BASE + "/admin/banners", { waitUntil: "networkidle" });
await a.screenshot({ path: `${OUT}/a_banners.png` });

// staff + permissions
await a.goto(BASE + "/admin/users", { waitUntil: "networkidle" });
await a.fill('input[placeholder="Имя"]', "Сотрудник Тест"); await a.fill('input[placeholder="Логин"]', "staff@varzish.tj");
await a.fill('input[placeholder="Временный пароль (5+ символов)"]', "Staff-Password-1");
await a.click('button:has-text("Создать")'); await a.waitForTimeout(1500);
ok("staff created", (await a.content()).includes("staff@varzish.tj"));
await a.screenshot({ path: `${OUT}/a_users.png`, fullPage: true });

const sctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const st = await newPage(sctx);
await st.goto(BASE + "/admin/login", { waitUntil: "networkidle" });
await st.fill('input[name="login"]', "staff@varzish.tj"); await st.fill('input[name="password"]', "Staff-Password-1");
await st.click('button:has-text("Войти")'); await st.waitForURL(BASE + "/admin", { timeout: 15000 });
const nav = await st.locator("aside nav").first().innerText();
ok("staff menu hides owner sections", !nav.includes("Настройки магазина") && !nav.includes("Администраторы"));
await st.goto(BASE + "/admin/settings", { waitUntil: "networkidle" });
ok("staff blocked from settings page", st.url().includes("/admin/forbidden"));
await st.goto(BASE + `/admin/products/${newId}`, { waitUntil: "networkidle" });
ok("staff has no delete button", (await st.locator('button:has-text("Удалить товар")').count()) === 0);
// direct server-action call bypassing UI
const manifest = JSON.parse(fs.readFileSync(".next/server/server-reference-manifest.json", "utf8"));
const actionId = (name) => Object.entries(manifest.node).find(([, v]) => v.exportedName === name)?.[0];
const direct = async (name, args) => st.evaluate(async ([id, args]) => {
  const r = await fetch("/admin/products", { method: "POST", headers: { "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" }, body: JSON.stringify(args) });
  const t = await r.text(); return { status: r.status, text: t.slice(-600) };
}, [actionId(name), args]);
const r1 = await direct("deleteProduct", [Number(newId)]);
ok("direct deleteProduct call refused for staff", r1.text.includes("запрещено"), r1.text.slice(-120));
const r2 = await direct("saveSettings", [{}]);
ok("direct saveSettings call refused for staff", r2.status >= 400 || r2.text.includes("прав") || r2.text.includes("FORBIDDEN") || r2.text.includes("error"), `${r2.status} ${r2.text.slice(-120)}`);
const r3 = await direct("setPermission", [999, "products.delete", true]);
ok("staff cannot grant permissions", r3.text.includes("Недостаточно прав"), r3.text.slice(-100));
const up = await st.evaluate(async () => { const fd = new FormData(); fd.set("scope", "banner"); fd.append("file", new Blob(["x"], { type: "image/png" }), "x.png"); const r = await fetch("/api/admin/upload", { method: "POST", body: fd }); return r.status; });
ok("staff upload to banners → 403", up === 403, String(up));
// owner grants products.delete → staff can delete now
await a.goto(BASE + "/admin/users", { waitUntil: "networkidle" });
await a.locator('section:has-text("staff@varzish.tj") button:has-text("Права")').click(); await a.waitForTimeout(300);
await a.locator('label:has-text("Удаление и архивирование товаров") input').last().click(); await a.waitForTimeout(1500);
const r4 = await direct("deleteProduct", [Number(newId)]);
ok("after owner grants permission, staff can delete", r4.status === 200 && !r4.text.includes("запрещено"));
await st.goto(BASE + "/admin", { waitUntil: "networkidle" }); ok("staff see neither the lock nor the clearing", (await st.locator('[data-testid="clear-history"], [data-testid="site-lock"]').count()) === 0);
await sctx.close();

// CSRF: cross-origin POST to API refused
const csrf = (await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { Origin: "https://evil.example" }, body: "x" })).status;
ok("cross-origin API POST refused", csrf === 403 || csrf === "blocked", String(csrf));

// rate limit on login
const rl = await browser.newContext(); const rp = await rl.newPage();
for (let i = 0; i < 6; i++) { await rp.goto(BASE + "/admin/login"); await rp.fill('input[name="login"]', process.env.TEST_OWNER_EMAIL); await rp.fill('input[name="password"]', "bad-" + i); await rp.click('button:has-text("Войти")'); await rp.waitForTimeout(700); }
ok("login rate-limited after 5 failures", (await rp.content()).includes("Слишком много попыток"));
await rl.close();

// SEO
const sm = await (await fetch(BASE + "/sitemap.xml")).text();
ok("sitemap lists products in 3 languages", sm.includes("/tg/p/demo-football-boots-strike-fg") && sm.includes("/en/p/demo-football-boots-strike-fg"));
const robots = await (await fetch(BASE + "/robots.txt")).text();
ok("robots disallows /admin", robots.includes("Disallow: /admin"));
const html = await (await fetch(BASE + "/ru/p/demo-football-boots-strike-fg")).text();
ok("product JSON-LD + canonical + hreflang", html.includes('"@type":"Product"') && html.includes('rel="canonical"') && html.includes('hrefLang="tg"'));

// header of the panel; then the history is cleared (the very last thing: nothing is left after it)
{
  const q = (x) => execFileSync("psql", [process.env.DATABASE_URL, "-qAtc", x]).toString().trim(), goods = q("select count(*) from products"), team = q("select count(*) from users"), riders = q("select count(*) from couriers");
  await a.goto(BASE + "/admin/orders", { waitUntil: "networkidle" }); ok("panel header: a way out without words, no lock and no «Товар»", (await a.locator('header [data-testid="logout"]').count()) === 1 && (await a.innerText('header [data-testid="logout"]')) === "" && (await a.locator('[data-testid="site-lock"]').count()) === 0 && (await a.locator('header a[href="/admin/products/new"]').count()) === 0);
  await a.goto(BASE + "/admin", { waitUntil: "networkidle" }); await a.click('[data-testid="clear-history"]'); await a.fill('input[name="wipe-password"]', "wrong-one"); await a.waitForTimeout(400); await a.screenshot({ path: `${OUT}/a_clear.png` }); await a.click('[data-testid="clear-sheet"] button:has-text("Удалить навсегда")');
  await a.waitForSelector('[data-testid="clear-sheet"] [role="alert"]'); ok("clear history: a wrong password deletes nothing", Number(q("select count(*) from orders")) > 0);
  await a.fill('input[name="wipe-password"]', process.env.TEST_OWNER_PASSWORD); await a.click('[data-testid="clear-sheet"] button:has-text("Удалить навсегда")'); await a.waitForSelector('[data-testid="history-empty"]', { timeout: 15000 });
  ok("clear history: orders, customers, reviews and money are gone", q("select (select count(*) from orders)+(select count(*) from order_items)+(select count(*) from customers)+(select count(*) from accounts)+(select count(*) from reviews)+(select count(*) from courier_payouts)") === "0");
  ok("clear history: goods, staff and couriers stay", q("select count(*) from products") === goods && q("select count(*) from users") === team && q("select count(*) from couriers") === riders && (await a.goto(BASE + "/admin/finance")).status() === 200);
}

console.log(results.join("\n"));
console.log("Page errors:", errs.length ? errs.slice(0, 5) : "none");
await browser.close();
process.exit(errs.length || results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
