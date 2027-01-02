"use client";
import Image from "next/image";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Dict } from "@/lib/i18n";

/** Where to transfer the money: one phone number and/or a QR code for any bank app. */
export function PayDetails({ t, number, qr }: { t: Dict["checkout"]; number: string; qr: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!number && !qr) return <p className="text-sm text-muted">{t.payNumberLater}</p>;
  return (
    <div data-testid="pay-details" className="flex flex-wrap items-center gap-x-6 gap-y-4">
      {qr && <span className="relative block size-40 overflow-hidden rounded-2xl bg-white"><Image src={qr} alt={t.payQr} fill sizes="320px" quality={90} className="object-contain p-2" /></span>}
      {number && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t.payNumber}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="font-display text-2xl font-extrabold tracking-wide">{number}</span>
            <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(number); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* blocked */ } }} className="flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold">{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? t.copied : t.copy}</button>
          </div>
        </div>
      )}
    </div>
  );
}
