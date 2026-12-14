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

export function middleware(req: NextRequest) {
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
  if (pathname.startsWith("/admin") || pathname.startsWith("/api") || pathname.startsWith("/media")) {
    return NextResponse.next();
  }
  if (LOCALES.includes(first)) {
    const res = NextResponse.next();
    if (req.cookies.get(COOKIE)?.value !== first) {
      res.cookies.set(COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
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
