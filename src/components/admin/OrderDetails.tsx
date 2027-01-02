"use client";
import { useState } from "react";
import { Loader2, Pencil } from "lucide-react";
import { saveOrderDetails } from "@/app/admin/actions/manage";
import { Btn, Field, inputCls } from "./ui";
import { Status, useAct } from "./editors";
import { leave, saveCls, useUnsaved } from "./unsaved";

type D = { recipientName: string; name: string; phone: string; phone2: string; city: string; address: string; comment: string };
/** The customer called and changed the address or phone. The courier gets a notice about exactly what changed. */
export function OrderDetails({ id, initial, pickup, hasCourier, children }: { id: number; initial: D; pickup: boolean; hasCourier: boolean; children: React.ReactNode }) {
  const [d, setD] = useState<D | null>(null);
  const a = useAct();
  return d ? <Form id={id} initial={d} pickup={pickup} hasCourier={hasCourier} a={a} close={() => setD(null)} /> : (
    <>{children}<div className="mt-3 flex items-center gap-3"><Btn type="button" variant="ghost" onClick={() => setD(initial)}><Pencil className="size-4" />Изменить данные</Btn><Status err={a.err} ok={a.ok} /></div></>
  );
}
function Form({ id, initial, pickup, hasCourier, a, close }: { id: number; initial: D; pickup: boolean; hasCourier: boolean; a: ReturnType<typeof useAct>; close: () => void }) {
  const [d, setD] = useState(initial);
  const un = useUnsaved(d, () => a.run(() => saveOrderDetails(id, d), close));
  const f = (k: keyof D, label: string, wide?: boolean) => <Field label={label} className={wide ? "sm:col-span-2" : ""}><input name={`o-${k}`} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} className={inputCls} /></Field>;
  return (
    <div data-testid="order-details" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">{f("name", "Имя", true)}{f("phone", "Телефон")}{f("recipientName", "Получит другой человек (имя)")}{f("phone2", "Телефон получателя или второй")}{!pickup && <>{f("city", "Город или район")}{f("address", "Адрес")}</>}{f("comment", "Комментарий покупателя", true)}</div>
      {hasCourier && <p className="text-sm text-zinc-600">Доставщик сразу увидит, что изменилось.</p>}
      <div className="flex flex-wrap items-center gap-3"><Btn type="button" disabled={a.pending} className={saveCls(un.dirty)} onClick={() => un.save()}>{a.pending && <Loader2 className="size-4 animate-spin" />}Сохранить</Btn><button type="button" onClick={() => leave(close)} className="text-sm font-semibold text-zinc-500 hover:text-zinc-900">Не менять</button><Status err={a.err} ok={false} /></div>
    </div>
  );
}
