/** Phones: the product photo flies along an arc into the cart in the header (or into the pressed button if there is none). Resolves when it lands. */
export async function flyToCart(photo: HTMLElement | null, button: HTMLElement): Promise<void> {
  const img = photo?.querySelector("img");
  if (!img || !window.matchMedia("(max-width: 1023px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const head = document.querySelector<HTMLElement>('[data-m="hdr-cart"]');
  const target = head && head.getBoundingClientRect().width > 0 ? head : button;
  let b = target.getBoundingClientRect();
  if (target === head) {
    // the bar may be hidden while scrolling: bring it back and aim at where the cart will be
    window.dispatchEvent(new Event("vz:show-header"));
    const bar = head.closest("header")?.getBoundingClientRect().top ?? 0;
    b = new DOMRect(b.left, b.top - Math.min(0, bar), b.width, b.height);
  }
  let r = img.getBoundingClientRect();
  // the photo is scrolled away: start from the middle of the screen
  if (r.bottom < 120) r = new DOMRect(window.innerWidth / 2 - 90, window.innerHeight / 2 - 90, 180, 180);
  const dx = b.left + b.width / 2 - (r.left + r.width / 2), dy = b.top + b.height / 2 - (r.top + r.height / 2);
  const box = document.createElement("div"), pic = document.createElement("img");
  Object.assign(box.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: "60", pointerEvents: "none" });
  Object.assign(pic.style, { width: "100%", height: "100%", objectFit: "contain" });
  pic.src = img.currentSrc || img.src; pic.alt = ""; box.dataset.testid = "fly"; box.setAttribute("aria-hidden", "true");
  box.append(pic); document.body.append(box);
  const end = 30 / Math.min(r.width, r.height);
  try {
    // sideways on the box, down and smaller on the picture: together they make an arc
    box.animate([{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }], { duration: 750, easing: "cubic-bezier(.3,.1,.5,1)", fill: "forwards" });
    await pic.animate([
      { transform: "translateY(0) scale(1)", opacity: 1 },
      { transform: `translateY(${dy < 0 ? 26 : -24}px) scale(.72) rotate(40deg)`, opacity: 1, offset: 0.3, easing: "cubic-bezier(.5,0,.8,.6)" },
      { transform: `translateY(${dy}px) scale(${end}) rotate(220deg)`, opacity: 0.9 },
    ], { duration: 750, fill: "forwards" }).finished;
  } catch { /* interrupted */ }
  box.remove();
  target.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" });
}
