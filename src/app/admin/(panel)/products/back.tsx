import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const BackToList = () => <Link href="/admin/products" data-testid="back-to-list" className="-ml-1 mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-zinc-500 hover:text-zinc-900"><ArrowLeft className="size-4" />Все товары</Link>;
