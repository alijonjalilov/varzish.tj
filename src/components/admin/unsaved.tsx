"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";
import { Btn } from "./ui";

/**
 * Unsaved changes in the admin panel.
 *  - useUnsaved(value, save): is the form different from what was saved last; the "Save" button turns green (saveCls).
 *  - <UnsavedGuard/> (in the admin layout): asks before a link, the Back button, a folding panel or closing the tab loses them.
 */
const forms = new Map<string, () => Promise<boolean>>();
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const isDirty = () => forms.size > 0;
let ask: ((go: () => void) => void) | null = null;
/** true while our extra history entry (the one the Back button takes off) is on top */
let armed = false;

export const saveCls = (dirty: boolean) => dirty ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700" : "";

export function useUnsaved<T, A = undefined>(value: T, save: (arg?: A) => Promise<boolean>, { enabled = true, after }: { enabled?: boolean; /** what the form holds right after saving, if saving changes it */ after?: (v: T) => T } = {}) {
  const id = useId();
  const now = JSON.stringify(value);
  const [base, setBase] = useState(now);
  const dirty = enabled && now !== base;
  const doSave = async (arg?: A) => {
    const ok = await save(arg);
    if (ok) { forms.delete(id); tell(); setBase(after ? JSON.stringify(after(value)) : now); }
    return ok;
  };
  const latest = useRef(doSave);
  useEffect(() => { latest.current = doSave; });
  useEffect(() => {
    if (!dirty) return;
    forms.set(id, () => latest.current()); tell();
    return () => { forms.delete(id); tell(); };
  }, [dirty, id]);
  return { dirty, save: doSave };
}

/** Do something that would drop unsaved edits (fold a panel, leave the page): asks first when there are any. */
export function leave(go: () => void) { if (isDirty() && ask) ask(go); else go(); }
/** Move on after a successful save. Our extra history entry is replaced, so Back works as usual. */
export function useLeaveTo() {
  const router = useRouter();
  return (href: string) => { const r = armed; armed = false; if (r) router.replace(href); else router.push(href); };
}

export function UnsavedGuard() {
  const dirty = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, isDirty, () => false);
  const [next, setNext] = useState<{ go: () => void } | null>(null);
  const [busy, setBusy] = useState(false);
  const leaveTo = useLeaveTo();
  const to = useRef(leaveTo); useEffect(() => { to.current = leaveTo; });
  const path = usePathname();
  useEffect(() => { armed = false; }, [path]);
  useEffect(() => { ask = (go) => setNext({ go }); return () => { ask = null; }; }, []);

  // the Back button: an extra entry with the same address is put on top while there is something to lose
  useEffect(() => {
    if (dirty && !armed) { armed = true; window.history.pushState(window.history.state, "", window.location.href); }
  }, [dirty]);
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      if (!armed) return;
      e.stopImmediatePropagation();
      if (!isDirty()) { armed = false; window.history.back(); return; } // already saved: one press is enough
      window.history.pushState(window.history.state, "", window.location.href);
      setNext({ go: () => { armed = false; window.history.go(-2); } });
    };
    const click = (e: MouseEvent) => {
      if (!isDirty() || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== window.location.origin || a.href.split("#")[0] === window.location.href.split("#")[0]) return;
      e.preventDefault(); e.stopPropagation();
      const href = a.pathname + a.search + a.hash;
      setNext({ go: () => to.current(href) });
    };
    const close = (e: BeforeUnloadEvent) => { if (isDirty()) e.preventDefault(); };
    window.addEventListener("popstate", pop, true); document.addEventListener("click", click, true); window.addEventListener("beforeunload", close);
    return () => { window.removeEventListener("popstate", pop, true); document.removeEventListener("click", click, true); window.removeEventListener("beforeunload", close); };
  }, []);
  useEffect(() => {
    if (!next) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setNext(null); };
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc);
  }, [next]);

  if (!next) return null;
  const saveAll = async () => {
    setBusy(true);
    let ok = true;
    for (const f of [...forms.values()]) if (!(await f().catch(() => false))) { ok = false; break; }
    setBusy(false); setNext(null);
    if (ok) next.go(); // otherwise the form itself shows what is wrong
  };
  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/45 p-4" onClick={() => !busy && setNext(null)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="unsaved-t" data-testid="unsaved" onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <h2 id="unsaved-t" className="font-display text-xl font-bold">Сохранить изменения?</h2>
        <p className="mt-1.5 text-sm text-zinc-500">Вы что-то изменили, но ещё не сохранили.</p>
        <div className="mt-5 grid gap-2">
          <Btn type="button" autoFocus disabled={busy} onClick={saveAll} className={"h-12 " + saveCls(true)}>{busy && <Loader2 className="size-4 animate-spin" />}Сохранить</Btn>
          <Btn type="button" variant="ghost" disabled={busy} className="h-12" onClick={() => { const { go } = next; forms.clear(); tell(); setNext(null); go(); }}>Не сохранять</Btn>
          <button type="button" disabled={busy} onClick={() => setNext(null)} className="h-10 text-sm font-semibold text-zinc-500 hover:text-zinc-900">Остаться здесь</button>
        </div>
      </div>
    </div>, document.body);
}
