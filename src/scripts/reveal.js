// Apparition douce des blocs marqués .apparait quand ils entrent à l'écran.
export function mountReveal() {
  // signal pour le filet de sécurité du <head> : les apparitions sont prises en charge
  document.documentElement.classList.add('apparitions');
  const items = document.querySelectorAll('.apparait, .trait-main');
  if (!items.length) return;
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((el) => el.classList.add('vu'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('vu');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  items.forEach((el) => io.observe(el));
}
