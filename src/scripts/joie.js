// Vidéo d'ambiance « Une nuit de joie » (photos de nos cultes mises en mouvement, sans son).
// Elle ne se charge qu'à l'approche du bloc, en hauteur sur téléphone (la version en largeur y serait rognée),
// et ne démarre jamais si la personne a demandé moins d'animations ou économise ses données :
// dans ce cas, l'image fixe reste en place.
export function mountJoie() {
  const bloc = document.querySelector('[data-joie]');
  const video = bloc?.querySelector('video');
  const bouton = bloc?.querySelector('[data-joie-pause]');
  if (!video || !bouton) return;

  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const economie = navigator.connection?.saveData === true;
  if (reduit || economie || !('IntersectionObserver' in window)) return;

  video.muted = true;
  let charge = false;
  let enPause = false;
  const lancer = () => { if (!enPause) video.play().catch(() => {}); };
  video.addEventListener('playing', () => video.classList.add('joue'), { once: true });

  new IntersectionObserver((entrees) => {
    const visible = entrees[entrees.length - 1].isIntersecting;
    if (!visible) { video.pause(); return; }
    if (!charge) {
      video.src = matchMedia('(max-width: 700px)').matches ? video.dataset.srcPetit : video.dataset.srcGrand;
      charge = true;
      bouton.hidden = false;
    }
    lancer();
  }, { rootMargin: '150px 0px' }).observe(bloc);

  bouton.addEventListener('click', () => {
    enPause = !enPause;
    bouton.textContent = enPause ? 'Relancer la vidéo' : 'Mettre en pause';
    if (enPause) video.pause(); else lancer();
  });
}
