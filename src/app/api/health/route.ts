import { NextResponse } from "next/server";
import { cutoutReady } from "@/lib/cutout";

export const dynamic = "force-dynamic";
/** Is the site up, and can it remove photo backgrounds. `v` changes with every
 *  release: the /phone page reloads itself by it. No other details: this page is public. */
export async function GET() { return NextResponse.json({ ok: true, cutout: await cutoutReady(), v: (process.env.RAILWAY_DEPLOYMENT_ID ?? "dev").slice(0, 8) }); }
