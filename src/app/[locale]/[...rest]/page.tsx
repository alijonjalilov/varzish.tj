import { notFound } from "next/navigation";

/** Any address that does not exist → our own 404 page inside the shop, not the bare default one. */
export const dynamic = "force-dynamic";
export default function Unknown(): never { notFound(); }
