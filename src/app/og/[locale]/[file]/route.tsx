import { ImageResponse } from "next/og";
import { promises as fs } from "fs";
import path from "path";
import sharp from "sharp";
import { formatPrice } from "@/lib/format";
import { isLocale } from "@/lib/i18n";
import { loadImage } from "@/lib/image-color";
import { ipFrom } from "@/lib/ip";
import { getProductPage } from "@/lib/queries";
import { hit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
const read = (...p: string[]) => fs.readFile(path.join(process.cwd(), ...p));
let fonts: Promise<{ name: string; data: Buffer; weight: 800 }[]> | null = null;
const getFonts = () => (fonts ??= Promise.all(["latin", "cyrillic", "cyrillic-ext"].map(async (x) => ({ name: `M-${x}`, data: await read("assets", "fonts", `montserrat-800-${x}.ttf`), weight: 800 as const }))));

/** /og/ru/<product>.png — picture of a product link in Telegram, Instagram, WhatsApp: photo, name and price. */
export async function GET(req: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const { locale, file } = await params;
  const slug = file.match(/^([a-z0-9-]{1,140})\.png$/)?.[1];
  const none = () => new Response("Not found", { status: 404 });
  if (!slug || !isLocale(locale)) return none();
  if (hit(`og:${ipFrom(req.headers)}`, 60, 60_000)) return new Response("Too many", { status: 429 });
  const p = await getProductPage(slug, locale);
  if (!p) return none();
  const raw = p.images[0] ? await loadImage(p.images[0].url) : null;
  const photo = raw ? `data:image/png;base64,${(await sharp(raw).resize(520, 520, { fit: "inside" }).png().toBuffer()).toString("base64")}` : null;
  const mark = `data:image/png;base64,${(await read("public", "brand", "mark-white.png")).toString("base64")}`;
  const name = p.name.length > 64 ? `${p.name.slice(0, 62).trimEnd()}…` : p.name;
  const sale = p.oldPrice && p.oldPrice > p.price ? p.oldPrice : null;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#D42700", color: "#fff", fontFamily: "M-latin, M-cyrillic, M-cyrillic-ext", padding: 40 }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "16px 36px 12px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 32 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mark} alt="" width={50} height={61} style={{ marginRight: 18 }} />VARZISH.TJ</div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: name.length > 36 ? 42 : 52, lineHeight: 1.15 }}>{name}</div>
        <div style={{ display: "flex", alignItems: "flex-end", marginTop: 26 }}>
          <div style={{ display: "flex", fontSize: 84, lineHeight: 1 }}>{formatPrice(p.price, locale)}</div>
          {sale && <div style={{ display: "flex", marginLeft: 24, fontSize: 36, opacity: 0.75, textDecoration: "line-through" }}>{formatPrice(sale, locale)}</div>}
        </div>
      </div>
      <div style={{ width: 550, height: 550, display: "flex", alignItems: "center", justifyContent: "center", background: "#fff", borderRadius: 48 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="" style={{ maxWidth: 500, maxHeight: 500 }} />}
      </div>
    </div>,
    { width: 1200, height: 630, fonts: await getFonts(), headers: { "cache-control": "public, max-age=86400" } },
  );
}
