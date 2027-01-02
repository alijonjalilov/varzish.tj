import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["tg", "ru", "en"];
const COOKIE = "vz_locale";

function detect(req: NextRequest) {
  const c = req.cookies.get(COOKIE)?.value;
  if (c && LOCALES.includes(c)) return c;
  const al = req.headers.get("accept-language")?.toLowerCase() ?? "";
  if (al.startsWith("ru")) return "ru";
  if (al.startsWith("en")) return "en";
  return "tg";
}

/** Content-Security-Policy with a per-request nonce: only our own scripts may run. */
function csp(nonce: string, frame: { inOurPhone: boolean; isPhone: boolean }) {
  const dev = process.env.NODE_ENV !== "production";
  const r2 = (() => { try { return process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).origin : ""; } catch { return ""; } })();
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https://tile.openstreetmap.org ${r2}`.trim(), // OpenStreetMap: the map in the order form
    `media-src 'self' blob: ${r2}`.trim(),
    "font-src 'self' data:",
    "connect-src 'self'",
    `frame-src ${frame.isPhone ? "'self' " : ""}https://www.youtube-nocookie.com https://www.openstreetmap.org`,
    `frame-ancestors ${frame.inOurPhone ? "'self'" : "'none'"}`,
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
/** Pass the request on, with the CSP nonce visible to Next.js (it adds the nonce to its own scripts). */
function next(req: NextRequest, closed?: string) {
  const nonce = btoa(crypto.randomUUID());
  const { pathname } = req.nextUrl;
  const policy = csp(nonce, {
    isPhone: pathname === "/phone",
    // only our own /phone page may show the shop in a frame; other sites and the admin panel stay forbidden
    inOurPhone: !pathname.startsWith("/admin") && req.headers.get("sec-fetch-dest") === "iframe" && req.headers.get("sec-fetch-site") === "same-origin",
  });
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", policy);
  headers.delete("x-vz-locale");
  let res: NextResponse;
  if (closed) {
    headers.set("x-vz-locale", closed);
    // 503 tells Google "come back later", so the pages stay in the search
    res = NextResponse.rewrite(new URL("/closed", req.url), { status: 503, request: { headers } });
    res.headers.set("retry-after", "3600"); res.headers.set("cache-control", "no-store");
  } else { const l = pathname.split("/")[1]; if (LOCALES.includes(l)) headers.set("x-vz-locale", l); res = NextResponse.next({ request: { headers } }); }
  res.headers.set("content-security-policy", policy);
  return res;
}

let state = { at: 0, closed: false };
/** The owner's "closed for a while" switch, asked at most once in 4 seconds. If it can't be read, the shop stays open. */
async function isClosed() {
  if (Date.now() - state.at < 4000) return state.closed;
  state.at = Date.now();
  try {
    const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/site-state`, { cache: "no-store", signal: AbortSignal.timeout(2000) });
    if (r.ok) state.closed = (await r.json()).closed === true;
  } catch { /* keep the last answer */ }
  return state.closed;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split("/")[1];

  // CSRF defence-in-depth for state-changing API calls: require same-origin
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    if (!origin || new URL(origin).host !== host) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }
  if (pathname.startsWith("/api") || pathname.startsWith("/media")) return NextResponse.next();
  if (pathname.startsWith("/admin") || pathname === "/phone" || pathname === "/delivery") return next(req);
  // closed shop: staff (they have the admin cookie) see everything, a customer still sees the page of an order already made
  // (unless they asked to look at it as a customer: cookie vz_guest)
  const staff = req.cookies.has("vz_admin") && !req.cookies.has("vz_guest");
  if (!staff && !/^\/(tg|ru|en)\/order\//.test(pathname) && await isClosed()) return next(req, LOCALES.includes(first) ? first : detect(req));
  if (LOCALES.includes(first)) {
    const res = next(req);
    if (req.cookies.get(COOKIE)?.value !== first) {
      res.cookies.set(COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    }
    return res;
  }
  const url = req.nextUrl.clone();
  url.pathname = `/${detect(req)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|favicon.ico|icon|apple-icon|robots.txt|sitemap.xml|brand|demo|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|woff2?)$).*)"],
};
