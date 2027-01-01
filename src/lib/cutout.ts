import "server-only";
import { spawn } from "child_process";
import path from "path";

/** Background removal runs in a child process (scripts/cutout-worker.mjs), one at a time, so it can't starve the shop. */
function run(arg: string, input: Buffer | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(process.cwd(), "scripts", "cutout-worker.mjs"), arg], {
      // the worker needs no secrets
      env: { PATH: process.env.PATH, LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH, NODE_ENV: "production" } as NodeJS.ProcessEnv,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const out: Buffer[] = []; let err = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 60_000);
    child.stdout.on("data", (d: Buffer) => out.push(d));
    child.stderr.on("data", (d: Buffer) => { if (err.length < 2000) err += d; });
    child.stdin.on("error", () => { /* worker died early: reported on close */ });
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && out.length) resolve(Buffer.concat(out)); else reject(new Error(`cutout worker exit ${code}: ${err}`));
    });
    child.stdin.end(input ?? undefined);
  });
}

let queue: Promise<unknown> = Promise.resolve();
export function cutoutMask(image: Buffer, variant: 0 | 1 | 2) {
  const job = queue.then(() => run(String(variant), image));
  queue = job.catch(() => undefined);
  return job;
}

let ready: Promise<boolean> | null = null;
/** Can this server run the model at all? Checked once per start. */
export function cutoutReady() {
  return (ready ??= run("check", null).then(() => true, (e) => { console.error("[cutout]", e); return false; }));
}
