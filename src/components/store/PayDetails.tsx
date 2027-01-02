"use client";
import Image from "next/image";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import clsx from "clsx";
import type { Dict } from "@/lib/i18n";

function CopyButton({ text, label, done, className }: { text: string; label: string; done: string; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" aria-label={copied ? done : label} onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* blocked */ } }} className={clsx("grid size-11 shrink-0 place-items-center rounded-full transition active:scale-95", className)}>
      {copied ? <Check className="anim-fold-in size-5 text-emerald-600" /> : <Copy className="size-5" />}
    </button>
  );
}

/** Where to transfer the money: one phone number and/or a QR code. The banks are small, under the number and never wider than it. */
export function PayDetails({ t, number, qr }: { t: Dict["checkout"]; number: string; qr: string | null }) {
  if (!number && !qr) return <p className="text-sm text-muted">{t.payNumberLater}</p>;
  return (
    <div data-testid="pay-details" className="flex flex-wrap items-center gap-x-6 gap-y-4">
      {qr && <span className="relative block size-40 overflow-hidden rounded-2xl bg-white"><Image src={qr} alt={t.payQr} fill sizes="320px" quality={90} className="object-contain p-2" /></span>}
      {number && (
        <div>
          <p className="text-sm font-semibold text-muted">{t.payNumber}</p>
          <div className="mt-1 flex items-start gap-3">
            <div>
              <p className="whitespace-nowrap font-display text-[28px] font-extrabold leading-11">{number}</p>
              <p data-testid="pay-banks" className="mt-0.5 flex items-center gap-3.5">
                <Image src="/brand/pay-alif.png" alt="Алиф" width={325} height={120} className="h-[18px] w-auto" />
                <Image src="/brand/pay-dushanbe-city.png" alt="Dushanbe City" width={275} height={120} className="h-[17px] w-auto" />
              </p>
            </div>
            <CopyButton text={number} label={t.copy} done={t.copied} className="bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}

/** The order number to put into the transfer comment: without it the store can't tell whose money came. */
export function PayComment({ t, number }: { t: Dict["checkout"]; number: string }) {
  return (
    <div data-testid="pay-comment">
      <p className="font-semibold leading-snug">{t.payComment}</p>
      <p className="mt-2.5 flex w-fit items-center gap-2 rounded-2xl border-2 border-brand py-1 pl-4 pr-1.5">
        <span className="font-display text-4xl font-black tracking-wider">{number}</span>
        <CopyButton text={number} label={t.copyOrder} done={t.copied} className="bg-sand" />
      </p>
      <p className="mt-2.5 text-sm leading-snug text-muted">{t.payCommentWhy}</p>
    </div>
  );
}
