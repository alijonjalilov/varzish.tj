"use client";
import { useEffect, useState } from "react";
import { SCENES, type SceneKey } from "@/lib/closed-scenes";
import { Scene } from "./Scene";

/** The chosen picture; with `rotate` every 30 seconds the next one comes, starting from the chosen. */
export function SceneShow({ k, rotate, className }: { k: SceneKey; rotate: boolean; className?: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0); if (!rotate) return;
    const id = setInterval(() => setStep((n) => n + 1), 30_000); return () => clearInterval(id);
  }, [k, rotate]);
  const now = SCENES[(SCENES.findIndex((s) => s.key === k) + step) % SCENES.length].key;
  return <span key={now} className="scene-in block"><Scene k={now} className={className} /></span>;
}
