// En-tête : fond plein après un peu de défilement, menu plein écran.

export function mountEntete() {
  const entete = document.querySelector('[data-entete]');
  if (!entete) return;

  const onScroll = () => entete.classList.toggle('defile', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const bouton = entete.querySelector('[data-menu-bouton]');
  const menu = entete.querySelector('[data-menu]');
  if (!bouton || !menu) return;
  const mot = bouton.querySelector('.menu-mot');

  const ouvrir = () => {
    menu.hidden = false;
    menu.classList.add('ouvre');
    entete.classList.add('menu-ouvert');
    bouton.setAttribute('aria-expanded', 'true');
    if (mot) mot.textContent = 'Fermer';
    document.documentElement.style.overflow = 'hidden';
    const premier = menu.querySelector('a');
    if (premier) premier.focus({ preventScroll: true });
  };
  const fermer = (rendreFocus = true) => {
    menu.hidden = true;
    menu.classList.remove('ouvre');
    entete.classList.remove('menu-ouvert');
    bouton.setAttribute('aria-expanded', 'false');
    if (mot) mot.textContent = 'Menu';
    document.documentElement.style.overflow = '';
    if (rendreFocus) bouton.focus({ preventScroll: true });
  };

  bouton.addEventListener('click', () => (menu.hidden ? ouvrir() : fermer()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) fermer();
  });
  // Un lien vers une ancre de la même page : on referme.
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) fermer(false);
  });
  // Garde le focus dans le menu ouvert (Tab et Maj+Tab).
  entete.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || menu.hidden) return;
    const cibles = [bouton, ...menu.querySelectorAll('a')];
    const i = cibles.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); cibles[cibles.length - 1].focus(); }
    else if (!e.shiftKey && i === cibles.length - 1) { e.preventDefault(); cibles[0].focus(); }
  });
  window.addEventListener('pageshow', () => { if (!menu.hidden) fermer(false); });
}
