import { runRetention } from "@/lib/privacy";

if (process.env.DATABASE_URL) {
  const run = () => runRetention()
    .then((r) => { if (r.erased) console.log(`[retention] erased personal data from ${r.erased} old orders`); })
    .catch((e) => console.error("[retention]", e));
  setTimeout(run, 60_000);
  setInterval(run, 24 * 3600_000).unref?.();
}
