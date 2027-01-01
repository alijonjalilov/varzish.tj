/**
 * Product card ⇄ product page transition: the tapped card's picture panel grows into the big panel of the
 * product page while the rest fades away, then the text appears; "back" plays the same thing in reverse.
 *
 * It runs on a separate layer above the page, so it starts the moment the card is tapped and covers the
 * time the server needs to answer. Only transform/opacity are animated (smooth on weak phones).
 * Nothing depends on it: without JS, with "reduce motion", or if anything is missing, links just open.
 */
type Box = { x: number; y: number; w: number; h: number };
type Colors = [string, string];
type Flight = { dir: "open" | "close"; slug: string; layer: HTMLElement; plate: HTMLElement; tint: HTMLElement; photo: HTMLImageElement; plateBox: Box; photoBox: Box; corner: string; timer: number };

const OPEN_MS = 440, CLOSE_MS = 400, EASE = "cubic-bezier(.22,.8,.2,1)", GIVE_UP_MS = 7000;
let flight: Flight | null = null;
/** which of several cards of the same product was tapped (it can be in two rows of the home page) */
const opened = new Map<string, number>();
let fromShop = false;

/** "back" pressed while a product page is open. window runs listeners in the order they were added, and the router
 *  swaps the page inside its own one — so this is added first, from src/instrumentation-client.ts. */
let back: ((e: PopStateEvent) => void) | null = null;
if (typeof window !== "undefined") window.addEventListener("popstate", (e) => back?.(e));
export function onBack(fn: (e: PopStateEvent) => void) { back = fn; return () => { if (back === fn) back = null; }; }

const box = (e: Element): Box => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const radius = (e: Element) => getComputedStyle(e).borderRadius;
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = () => document.documentElement;
const frame = () => new Promise<void>((r) => { const t = window.setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** the picture itself inside an `object-fit: contain` image, without the empty margins */
function pictureBox(img: HTMLImageElement): Box {
  // untransformed geometry: entrance and hover effects must not shift the landing point
  const host = box(img.parentElement!), st = getComputedStyle(img);
  const pl = parseFloat(st.paddingLeft), pt = parseFloat(st.paddingTop), W = host.w - pl * 2, H = host.h - pt * 2;
  const k = Math.min(W / (img.naturalWidth || W), H / (img.naturalHeight || H));
  const w = (img.naturalWidth || W) * k, h = (img.naturalHeight || H) * k;
  return { x: host.x + pl + (W - w) / 2, y: host.y + pt + (H - h) / 2, w, h };
}
const fitInto = (area: Box, ratio: number): Box => {
  const w = Math.min(area.w, area.h * ratio), h = w / ratio;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
};
const place = (e: HTMLElement, b: Box) => { e.style.left = `${b.x}px`; e.style.top = `${b.y}px`; e.style.width = `${b.w}px`; e.style.height = `${b.h}px`; };
const fly = (e: HTMLElement, a: Box, b: Box, ms: number) =>
  e.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.w / b.w}, ${a.h / b.h})` }, { transform: "none" }], { duration: ms, easing: EASE, fill: "both" });
/** lay the element out at its destination and animate it there from where it is now */
function send(f: Flight, plate: Box, photo: Box, ms: number, corner: string, a = box(f.plate), b = box(f.photo)) {
  // corners are drawn pre-stretched at the start, so they look the same size while the panel is scaled
  for (const e of [f.plate, f.photo]) e.getAnimations().forEach((x) => x.cancel());
  place(f.plate, plate); place(f.photo, photo); f.plateBox = plate; f.photoBox = photo;
  const px = parseFloat(f.corner) || 0; f.corner = corner; f.plate.style.borderRadius = corner;
  f.plate.animate([{ borderRadius: `${px * plate.w / a.w}px / ${px * plate.h / a.h}px` }, { borderRadius: corner }], { duration: ms, easing: EASE });
  return Promise.all([fly(f.plate, a, plate, ms).finished, fly(f.photo, b, photo, ms).finished]).then(() => undefined, () => undefined);
}

function start(dir: Flight["dir"], slug: string, plateEl: Element, picture: HTMLImageElement, colors: Colors, tinted: boolean): Flight {
  finish();
  const layer = document.createElement("div"); layer.className = "pt-layer"; layer.setAttribute("aria-hidden", "true");
  const plate = document.createElement("div"); plate.className = "pt-plate";
  const tint = document.createElement("div"); tint.className = "stage stage-noise"; tint.dataset.ui = "pstage";
  tint.style.setProperty("--g-from", colors[0]); tint.style.setProperty("--g-to", colors[1]); tint.style.opacity = tinted ? "1" : "0";
  const photo = document.createElement("img"); photo.className = "pt-photo"; photo.alt = ""; photo.decoding = "sync"; photo.src = picture.currentSrc || picture.src;
  plate.append(tint); layer.append(plate, photo); document.body.append(layer);
  const f: Flight = { dir, slug, layer, plate, tint, photo, plateBox: box(plateEl), photoBox: pictureBox(picture), corner: radius(plateEl), timer: window.setTimeout(finish, GIVE_UP_MS) };
  place(plate, f.plateBox); place(photo, f.photoBox); plate.style.borderRadius = f.corner;
  flight = f; root().dataset.pt = "out";
  return f;
}

/** remove the layer and show the page as it is */
function finish() {
  const f = flight; flight = null;
  if (f) { clearTimeout(f.timer); f.layer.remove(); }
  delete root().dataset.pt;
}

/** Where the product page's panel and picture area will be. Exact after the first product opened on this screen size. */
const KEY = "vz_pt_geo";
function landing(): { plate: Box; area: Box; radius: string } {
  const W = root().clientWidth;
  try { const g = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); if (g?.W === W) return g; } catch { /* private mode */ }
  const top = (document.querySelector("header")?.getBoundingClientRect().height ?? 64) + (W >= 1024 ? 48 : W >= 768 ? 16 : 8);
  if (W < 1024) { const m = W >= 768 ? 24 : W >= 640 ? 16 : 0, w = Math.min(560, W - m * 2 - 32); return { plate: { x: m, y: top, w: W - m * 2, h: w * 0.75 + 400 }, area: { x: (W - w) / 2, y: top + 80, w, h: w * 0.75 }, radius: m ? "36px" : "0px" }; }
  const w = Math.min(1400, W) - 48, x = (W - w) / 2, unit = (w - 96 - 32) / 3.1, a = Math.min(560, unit * 1.2);
  return { plate: { x, y: top, w, h: 640 }, area: { x: x + 48 + unit + 16 + (unit * 1.2 - a) / 2, y: top + 48, w: a, h: a }, radius: "36px" };
}

/** onClick of a product card. Navigation itself is left to the link. */
export function openFromCard(e: React.MouseEvent<HTMLAnchorElement>, slug: string, colors: Colors) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  fromShop = true;
  const plateEl = e.currentTarget.querySelector<HTMLElement>("[data-pt-card]"), img = plateEl?.querySelector("img");
  if (!plateEl || !img?.complete || !img.naturalWidth || still() || !plateEl.animate) return;
  opened.set(slug, [...document.querySelectorAll(`[data-pt-card="${CSS.escape(slug)}"]`)].indexOf(plateEl));
  const f = start("open", slug, plateEl, img, colors, false);
  f.plate.style.background = getComputedStyle(plateEl).background;
  const a = f.plateBox, b = f.photoBox, g = landing();
  f.tint.animate([{ opacity: 0 }, { opacity: 1 }], { duration: OPEN_MS * 0.7, easing: "ease-out", fill: "both" });
  const done = send(f, g.plate, fitInto(g.area, b.w / b.h), OPEN_MS, g.radius, a, b);
  flying.set(f, done);
}
const flying = new WeakMap<Flight, Promise<void>>();

export const isOpening = (slug: string) => flight?.dir === "open" && flight.slug === slug;
export const cameFromShop = () => fromShop;

/** The product page is in place: land exactly on it, then let the text appear. */
export async function arriveAtStage(slug: string, stage: HTMLElement, photoArea: HTMLElement) {
  const f = flight;
  if (!f || f.dir !== "open" || f.slug !== slug || arrived.has(f)) return;
  arrived.add(f);
  root().dataset.pt = "hold"; // the new page stays hidden under the layer until it lands
  await frame(); await frame(); // the router scrolls to the top right after this
  if (flight !== f) return;
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  const plate = box(stage), area = box(photoArea), img = photoArea.querySelector("img");
  try { sessionStorage.setItem(KEY, JSON.stringify({ W: root().clientWidth, plate, area, radius: radius(stage) })); } catch { /* private mode */ }
  for (const k of ["--g-from", "--g-to"]) f.tint.style.setProperty(k, stage.style.getPropertyValue(k));
  // the big picture must be ready before the layer goes away, otherwise the product would blink
  if (img && !img.complete) await Promise.race([new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); }), wait(1500)]);
  if (img) await Promise.race([img.decode?.().catch(() => undefined), wait(300)]);
  if (flight !== f) return;
  const photo = img?.naturalWidth ? pictureBox(img) : fitInto(area, f.photoBox.w / f.photoBox.h);
  const off = Math.max(...(["x", "y", "w", "h"] as const).map((k) => Math.max(Math.abs(photo[k] - f.photoBox[k]), Math.abs(plate[k] - f.plateBox[k]))));
  if (off > 1.5) await send(f, plate, photo, 260, radius(stage)); else await flying.get(f);
  if (flight !== f) return;
  clearTimeout(f.timer); f.layer.remove(); flight = null;
  root().dataset.pt = "page";
  window.setTimeout(() => { if (!flight && root().dataset.pt === "page") delete root().dataset.pt; }, 360);
}
const arrived = new WeakSet<Flight>();

/** Browser "back" (or our ‹ button) on a product page: shrink into the card on the page we return to. */
export async function closeToCard(slug: string, stage: HTMLElement, photoArea: HTMLElement, colors: Colors, e: PopStateEvent & { hasUAVisualTransition?: boolean }) {
  if (decodeURIComponent(location.pathname).endsWith(`/p/${slug}`)) return; // only #reviews changed, still the same product
  // iPhone's swipe-back already slides the page: a second animation on top would look broken
  const img = photoArea.querySelector("img");
  if (e.hasUAVisualTransition || still() || !img?.complete || !img.naturalWidth || !stage.animate) return finish();
  const r = stage.getBoundingClientRect();
  if (r.bottom < 80) return finish(); // scrolled far down: the panel isn't on the screen
  const here = stage, f = start("close", slug, stage, img, colors, true);
  let card: HTMLElement | undefined;
  for (const until = performance.now() + 4000; performance.now() < until;) {
    await frame();
    if (flight !== f) return;
    if (here.isConnected) continue;
    const all = document.querySelectorAll<HTMLElement>(`[data-pt-card="${CSS.escape(slug)}"]`);
    card = all[opened.get(slug) ?? 0] ?? all[0];
    if (card || document.querySelector("main")?.childElementCount) break;
  }
  await frame(); await frame(); // scroll position is restored by now
  if (flight !== f) return;
  root().dataset.pt = "list";
  const pic = card?.querySelector("img"), c = card && box(card);
  if (!card || !c || !pic || c.y > window.innerHeight - 40 || c.y + c.h < 40) {
    await f.layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "both" }).finished.catch(() => undefined);
    if (flight === f) finish();
    return;
  }
  if (!pic.complete) await Promise.race([new Promise((ok) => pic.addEventListener("load", ok, { once: true })), wait(400)]);
  if (flight !== f) return;
  f.plate.style.background = getComputedStyle(card).background;
  f.tint.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS * 0.8, easing: "ease-in", fill: "both" });
  await send(f, c, pic.naturalWidth ? pictureBox(pic) : fitInto(c, f.photoBox.w / f.photoBox.h), CLOSE_MS, radius(card));
  if (flight !== f) return;
  await f.layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "both" }).finished.catch(() => undefined); // badges and the heart fade in
  if (flight === f) finish();
}
