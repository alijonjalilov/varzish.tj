import "server-only";
import { runModel } from "@/lib/model-worker";

/** Background removal (scripts/cutout-worker.mjs). */
export const cutoutMask = (image: Buffer, variant: 0 | 1 | 2) => runModel("cutout-worker.mjs", [String(variant)], image);

let ready: Promise<boolean> | null = null;
/** Can this server run the model at all? Checked once per start. */
export function cutoutReady() {
  return (ready ??= runModel("cutout-worker.mjs", ["check"], null).then(() => true, (e) => { console.error("[cutout]", e); return false; }));
}
