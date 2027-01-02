"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/**
 * Phones: the header has only the first letter of the logo. From time to time the rest of the word comes out of it, stays for a moment and goes back.
 * Seven ways (the owner chose them), one after another: when the page opens and then every 25 seconds.
 * letters.png is logo-en.png without the first letter; LETTERS are the columns of each letter in it.
 */
const LETTERS = [[108, 192], [209, 265], [272, 349], [358, 394], [402, 480], [492, 581], [590, 622], [624, 728]];
const N = LETTERS.length, S = 38 / 200, W = (728 - 100) * S;
const OUT = "cubic-bezier(.16,1,.3,1)", BACK = "cubic-bezier(.34,1.56,.64,1)", IN = "cubic-bezier(.6,0,.9,.4)", IO = "cubic-bezier(.65,0,.35,1)";
const START = 0.6, LEAVE = 4.6, TOTAL = 6.2, EVERY = 25_000;

type Css = Partial<Record<"opacity" | "transform" | "filter" | "backgroundPosition", string | number>>;
/** [second, look, easing to the next one] */
type Point = [number, Css, string?];
type Show = { letter?: (i: number) => Point[]; word?: Point[]; first?: Point[]; caret?: Point[]; shine?: Point[]; clip?: boolean };

const back = (i: number) => -(LETTERS[i][0] - 60) * S; // from its place back to the first letter
/** letters come one after another and leave from the last one (or from the first) */
const flow = (from: Css | ((i: number) => Css), to: Css, away: Css | ((i: number) => Css), o: { d: number; step: number; ease?: string; outD: number; outStep: number; outEase?: string; firstOut?: boolean }) => (i: number): Point[] => {
  const at = (x: Css | ((i: number) => Css)) => (typeof x === "function" ? x(i) : x), a = START + i * o.step, b = LEAVE + (o.firstOut ? i : N - 1 - i) * o.outStep;
  return [[a, at(from), o.ease ?? OUT], [a + o.d, to], [b, to, o.outEase ?? IN], [b + o.outD, at(away)]];
};
const caretX = (i: number) => `translateX(${((i < 0 ? 110 : LETTERS[i][1]) - 100) * S}px)`;
const SHOWS: Show[] = [
  { // typed and erased
    letter: (i) => { const a = START + i * 0.13, b = LEAVE + (N - 1 - i) * 0.08; return [[a, { opacity: 0 }, "step-end"], [a + 0.01, { opacity: 1 }], [b, { opacity: 1 }, "step-end"], [b + 0.01, { opacity: 0 }]]; },
    caret: [[START - 0.25, { opacity: 0, transform: caretX(-1) }, "step-end"], [START - 0.15, { opacity: 1, transform: caretX(-1) }, "step-end"],
      ...LETTERS.map((_, i): Point => [START + i * 0.13, { opacity: 1, transform: caretX(i) }, "step-end"]), [START + N * 0.13 + 0.4, { opacity: 0, transform: caretX(N - 1) }, "step-end"], [LEAVE - 0.25, { opacity: 1, transform: caretX(N - 1) }, "step-end"],
      ...LETTERS.map((_, k): Point => [LEAVE + k * 0.08, { opacity: 1, transform: caretX(N - 2 - k) }, "step-end"]), [LEAVE + N * 0.08 + 0.2, { opacity: 0, transform: caretX(-1) }]],
  },
  { clip: true, word: [[START, { transform: "translateX(-101%)" }, OUT], [START + 0.95, { transform: "translateX(0)" }], [LEAVE, { transform: "translateX(0)" }, IO], [LEAVE + 0.8, { transform: "translateX(-101%)" }]] }, // slides out from behind the letter
  { letter: flow({ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0)" }, { d: 0.5, step: 0.08, ease: BACK, outD: 0.4, outStep: 0.05 }) }, // spring
  { letter: flow({ opacity: 0, filter: "blur(9px)", transform: "translateX(-6px)" }, { opacity: 1, filter: "blur(0px)", transform: "translateX(0)" }, { opacity: 0, filter: "blur(9px)", transform: "translateX(6px)" }, { d: 0.7, step: 0.09, ease: "ease-out", outD: 0.6, outStep: 0.06, outEase: "ease-in", firstOut: true }) }, // mist
  { letter: flow((i) => ({ opacity: 0, transform: `translateX(${back(i)}px) scaleX(.3)` }), { opacity: 1, transform: "translateX(0) scaleX(1)" }, (i) => ({ opacity: 0, transform: `translateX(${back(i)}px) scaleX(.3)` }), { d: 0.9, step: 0, outD: 0.7, outStep: 0, outEase: IO }) }, // accordion
  { // the first letter kicks the others out and catches them
    letter: flow((i) => ({ opacity: 0, transform: `translateX(${back(i)}px) skewX(28deg)` }), { opacity: 1, transform: "translateX(0) skewX(0deg)" }, (i) => ({ opacity: 0, transform: `translateX(${back(i)}px) skewX(-20deg)` }), { d: 0.55, step: 0.025, ease: BACK, outD: 0.4, outStep: 0.03 }),
    first: [[START - 0.55, { transform: "rotate(0deg)" }, "ease-in-out"], [START - 0.12, { transform: "rotate(-24deg)" }, IN], [START + 0.06, { transform: "rotate(14deg)" }, BACK], [START + 0.5, { transform: "rotate(0deg)" }], [LEAVE + 0.4, { transform: "rotate(0deg)" }, "ease-out"], [LEAVE + 0.58, { transform: "rotate(-9deg)" }, BACK], [LEAVE + 0.95, { transform: "rotate(0deg)" }]],
  },
  { word: [[START, { opacity: 0 }, IO], [START + 0.8, { opacity: 1 }], [LEAVE, { opacity: 1 }, IO], [LEAVE + 0.8, { opacity: 0 }]], shine: [[START + 0.9, { backgroundPosition: "130% 0" }, IO], [START + 2.3, { backgroundPosition: "-60% 0" }]] }, // light runs over it
];
const frames = (p: Point[]): Keyframe[] => {
  const all: Point[] = [[0, p[0][1]], ...p, [TOTAL, p[p.length - 1][1]]];
  return all.map(([t, css, easing = "linear"]) => ({ ...css, offset: Math.max(0, Math.min(1, t / TOTAL)), easing }));
};

export function LogoMark() {
  const [show, setShow] = useState<number | null>(null);
  const first = useRef<HTMLImageElement>(null), box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(max-width: 639px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0; try { n = Number(sessionStorage.getItem("vz_logo")) || 0; } catch { /* private mode */ }
    const play = () => {
      if (document.visibilityState !== "visible" || (first.current?.getBoundingClientRect().top ?? -1) < 0) return; // nobody would see it
      setShow(n % SHOWS.length); n++; try { sessionStorage.setItem("vz_logo", String(n)); } catch { /* private mode */ }
    };
    const a = setTimeout(play, 700), b = setInterval(play, EVERY);
    return () => { clearTimeout(a); clearInterval(b); };
  }, []);

  useEffect(() => {
    const el = box.current; if (show === null || !el) return;
    const s = SHOWS[show], all: Animation[] = [];
    const run = (x: Element | null, p?: Point[]) => { if (x && p) all.push(x.animate(frames(p), { duration: TOTAL * 1000, fill: "both" })); };
    el.querySelectorAll("[data-l]").forEach((x, i) => run(x, s.letter?.(i)));
    run(el.querySelector("[data-word]"), s.word); run(el.querySelector("[data-caret]"), s.caret); run(el.querySelector("[data-shine]"), s.shine); run(first.current, s.first);
    el.style.visibility = "visible";
    const id = setTimeout(() => setShow(null), TOTAL * 1000);
    return () => { clearTimeout(id); all.forEach((x) => x.cancel()); };
  }, [show]);

  const sheet = (x: number) => `url(/brand/letters.png) ${-x * S}px 0 / ${728 * S}px 38px no-repeat`;
  const s = show === null ? null : SHOWS[show];
  return (
    <span className="relative block sm:hidden" data-testid="logo-mark">
      <Image ref={first} src="/brand/mark.png" alt="VARZISH.TJ" width={400} height={485} priority className="relative z-10 h-8 w-auto origin-[35%_100%]" />
      {s && (
        <span key={show} ref={box} aria-hidden data-testid="logo-word" className="pointer-events-none absolute top-0 block h-[38px]" style={{ left: 100 * S, width: W + 2, visibility: "hidden", overflow: s.clip ? "hidden" : undefined }}>
          <span data-word className="absolute inset-0 block">
            {LETTERS.map(([a, b], i) => <span key={a} data-l={i} className="absolute top-0 block h-[38px]" style={{ left: (a - 100) * S, width: (b - a) * S, background: sheet(a), transformOrigin: "50% 62%" }} />)}
            {s.shine && <span data-shine className="absolute inset-0 block" style={{ background: "linear-gradient(105deg,transparent 38%,#FF8A5C 48%,#FFD9C9 50%,#FF8A5C 52%,transparent 62%) 130% 0 / 220% 100% no-repeat", mask: sheet(100), WebkitMask: sheet(100) }} />}
          </span>
          {s.caret && <span data-caret className="absolute left-0 top-2 block h-6 w-0.5 rounded bg-brand" />}
        </span>
      )}
    </span>
  );
}
