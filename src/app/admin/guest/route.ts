import { getAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
/** «Посмотреть как покупатель»: for half an hour the shop treats this browser as a visitor's; ?off=1 ends it. The admin panel isn't affected. */
export async function GET(req: Request) {
  const off = new URL(req.url).searchParams.has("off");
  const u = await getAdmin();
  const go = (to: string, cookie?: string) => new Response(null, { status: 303, headers: { location: to, "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) } });
  if (!u) return go("/admin/login", "vz_guest=; Path=/; Max-Age=0; SameSite=Lax");
  return off ? go("/admin", "vz_guest=; Path=/; Max-Age=0; SameSite=Lax") : go("/ru", `vz_guest=1; Path=/; Max-Age=1800; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
}
