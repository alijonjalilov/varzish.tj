import { NextResponse } from "next/server";
import { cutoutReady } from "@/lib/cutout";

export const dynamic = "force-dynamic";
/** Is the site up, and can it remove photo backgrounds. No other details: this page is public. */
export async function GET() { return NextResponse.json({ ok: true, cutout: await cutoutReady() }); }
