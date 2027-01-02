import "server-only";
import { spawn } from "child_process";
import path from "path";

/** Image models run in a child process (scripts/*-worker.mjs): memory is freed on exit and a crash can't take the shop down. */
function run(script: string, args: string[], input: Buffer | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(process.cwd(), "scripts", script), ...args], {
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
      if (code === 0 && out.length) resolve(Buffer.concat(out)); else reject(new Error(`${script} exit ${code}: ${err}`));
    });
    child.stdin.end(input ?? undefined);
  });
}

/** One model at a time for the whole server, so two heavy jobs never run together. */
let queue: Promise<unknown> = Promise.resolve();
export function runModel(script: string, args: string[], input: Buffer | null) {
  const job = queue.then(() => run(script, args, input));
  queue = job.catch(() => undefined);
  return job;
}
