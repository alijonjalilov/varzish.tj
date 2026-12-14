const CLOTH_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL"];
export function sortSizes(sizes: string[]) {
  return [...new Set(sizes)].sort((a, b) => {
    const ia = CLOTH_ORDER.indexOf(a.toUpperCase()); const ib = CLOTH_ORDER.indexOf(b.toUpperCase());
    if (ia > -1 && ib > -1) return ia - ib;
    const na = parseFloat(a); const nb = parseFloat(b);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });
}
