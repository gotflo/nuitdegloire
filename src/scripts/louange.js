// Vidéo de fond de l'ouverture : la louange au ralenti, étalonnée pour le site (scripts/video-louange.mjs).
// Elle se charge seulement après la page, pour ne jamais retarder le logo ni le texte, en hauteur sur un écran
// tenu droit, et jamais si la personne a demandé moins d'animations ou économise ses données : l'image fixe reste.
// Elle s'arrête quand l'ouverture sort de l'écran ou que l'onglet passe en arrière-plan.
export function mountLouange() {
  const bloc = document.querySelector('[data-louange]');
  const video = bloc?.querySelector('video');
  const bouton = bloc?.querySelector('[data-louange-pause]');
  if (!video || !bouton) return;

  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reseau = navigator.connection;
  const economie = reseau?.saveData === true || /2g$/.test(reseau?.effectiveType || '');
  if (reduit || economie || !('IntersectionObserver' in window)) return;

  video.muted = true;
  let charge = false;
  let visible = true;
  let enPause = false;
  const lancer = () => {
    if (charge && visible && !enPause && !document.hidden) video.play().catch(() => {});
  };
  // le bouton n'apparaît que si la vidéo joue vraiment (un iPhone en mode économie d'énergie la bloque)
  video.addEventListener('playing', () => { video.classList.add('joue'); bouton.hidden = false; }, { once: true });

  const charger = () => {
    video.src = matchMedia('(max-aspect-ratio: 1/1)').matches ? video.dataset.srcHaute : video.dataset.srcLarge;
    charge = true;
    lancer();
  };
  const plusTard = () => ('requestIdleCallback' in window ? requestIdleCallback(charger, { timeout: 2500 }) : setTimeout(charger, 600));
  if (document.readyState === 'complete') plusTard();
  else addEventListener('load', plusTard, { once: true });

  new IntersectionObserver((entrees) => {
    visible = entrees[entrees.length - 1].isIntersecting;
    if (visible) lancer();
    else video.pause();
  }).observe(bloc);
  document.addEventListener('visibilitychange', () => (document.hidden ? video.pause() : lancer()));

  bouton.addEventListener('click', () => {
    enPause = !enPause;
    bouton.textContent = enPause ? 'Relancer la vidéo' : 'Arrêter la vidéo';
    if (enPause) video.pause();
    else lancer();
  });
}
