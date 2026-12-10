// Où en est-on par rapport à la soirée ? « avant », « pendant » ou « apres ».
// La page porte data-phase sur <html> : le CSS montre le bon texte (.only-avant, .only-pendant, .only-apres).
// ?phase=pendant dans l'adresse permet de prévisualiser une phase.

export function currentPhase(start, after, now = Date.now()) {
  const forced = new URLSearchParams(location.search).get('phase');
  if (forced === 'avant' || forced === 'pendant' || forced === 'apres') return forced;
  if (now < start) return 'avant';
  if (now < after) return 'pendant';
  return 'apres';
}

export function applyPhase() {
  const root = document.documentElement;
  const start = Date.parse(root.dataset.start);
  const after = Date.parse(root.dataset.after);
  if (Number.isNaN(start) || Number.isNaN(after)) return 'avant';
  const phase = currentPhase(start, after);
  root.dataset.phase = phase;
  return phase;
}
