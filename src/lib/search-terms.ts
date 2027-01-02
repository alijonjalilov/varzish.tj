/** Query normalisation for search: case-insensitive, Cyrillic ⇄ Latin, light Russian stemming. */
const CYR: Record<string, string> = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"ts",ч:"ch",ш:"sh",щ:"sh",ы:"y",э:"e",ю:"yu",я:"ya",ғ:"g",ӣ:"i",қ:"k",ӯ:"u",ҳ:"h",ҷ:"j",ь:"",ъ:"" };
const LAT_PAIRS: [string, string][] = [["sh","ш"],["ch","ч"],["zh","ж"],["kh","х"],["yu","ю"],["ya","я"],["yo","ё"],["ts","ц"],["a","а"],["b","б"],["c","к"],["d","д"],["e","е"],["f","ф"],["g","г"],["h","х"],["i","и"],["j","дж"],["k","к"],["l","л"],["m","м"],["n","н"],["o","о"],["p","п"],["q","к"],["r","р"],["s","с"],["t","т"],["u","у"],["v","в"],["w","в"],["x","кс"],["y","й"],["z","з"]];
function toLatin(w: string) { return w.split("").map((c) => CYR[c] ?? c).join(""); }
function toCyr(w: string, digraphs = true) {
  let out = ""; let i = 0;
  while (i < w.length) {
    const two = w.slice(i, i + 2); const p2 = digraphs ? LAT_PAIRS.find(([l]) => l === two && l.length === 2) : undefined;
    if (p2) { out += p2[1]; i += 2; continue; }
    const p1 = LAT_PAIRS.find(([l]) => l === w[i]); out += p1 ? p1[1] : w[i]; i++;
  }
  return out;
}
/** For each word, variants in original + transliterated script. */
export function searchTerms(q: string) {
  return q.toLowerCase().replace(/ё/g, "е").split(/[\s,.;:/\\|]+/).map((w) => w.trim()).filter((w) => w.length >= 2).slice(0, 6)
    .map((w) => {
      const v = new Set([w]);
      if (/[а-яӣӯғқҳҷ]/.test(w)) v.add(toLatin(w));
      else if (/[a-z]/.test(w)) { for (const c of [toCyr(w), toCyr(w, false)]) { v.add(c); v.add(c.replace(/й$/u, "ы")); } const c = toCyr(w); v.add(c); v.add(c.replace(/й$/u, "ы").replace(/йй/g, "ы")); v.add(c.replace(/ий/g, "ы")); }
      // drop common Russian endings for a light "stemming"
      for (const x of [...v]) if (/^[а-яё]{4,}$/u.test(x)) v.add(x.replace(/(ами|ями|ов|ев|ей|ый|ий|ая|ое|ы|и|а|я|у|ю|е|ом|ем|й)$/u, ""));
      return [...v].filter((x) => x.length >= 2);
    });
}


/** For hints while typing: what each typed word may start with, from the very first letter («м», «m» → «м»). */
export function startTerms(q: string) {
  return q.toLowerCase().replace(/ё/g, "е").split(/[\s,.;:/\\|]+/).filter(Boolean).slice(0, 6)
    .map((w) => [...new Set([w, ...(/[a-z]/.test(w) ? [toCyr(w), toCyr(w, false)] : [toLatin(w)])])]);
}
