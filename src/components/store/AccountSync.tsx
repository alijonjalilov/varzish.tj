"use client";
import { useEffect, useRef } from "react";
import { favorites, useFavorites } from "@/lib/client-store";
import { syncFavorites } from "@/app/actions/account";

const signedIn = () => /(?:^|; )vz_in=1/.test(document.cookie);

/** While the customer is signed in, favorites live in the account: taken once per visit, then every change is saved. */
export function AccountSync() {
  const ids = useFavorites();
  const key = ids.join();
  const saved = useRef<string | null>(null);
  useEffect(() => {
    if (!signedIn()) { saved.current = null; return; }
    let on = true;
    if (saved.current === null) {
      syncFavorites(null).then((list) => { if (!on || !list) return; saved.current = list.join(); if (saved.current !== favorites.all().join()) favorites.set(list); }).catch(() => {});
      return () => { on = false; };
    }
    if (saved.current === key) return;
    const id = setTimeout(() => { syncFavorites(key ? key.split(",").map(Number) : []).then((l) => { if (l) saved.current = l.join(); }).catch(() => {}); }, 900);
    return () => { on = false; clearTimeout(id); };
  }, [key]);
  return null;
}
