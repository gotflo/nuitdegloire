// Envoi du formulaire de témoignage vers api/temoignage.php (courriel à l'équipe).

export function mountTemoignage() {
  const form = document.querySelector('[data-temoignage]');
  if (!form) return;
  // Temps passé sur le formulaire, mesuré ici : l'horloge de l'appareil peut différer de celle du serveur.
  const ouvert = form.querySelector('[data-ouvert]');
  const debut = Date.now();
  const texte = form.querySelector('#t-texte');
  const compteur = form.querySelector('[data-compteur]');
  const accord = form.querySelector('[data-accord]');
  const ligneAnonyme = form.querySelector('[data-anonyme-ligne]');
  const reponse = form.querySelector('[data-reponse]');
  const bouton = form.querySelector('[data-envoyer]');

  texte?.addEventListener('input', () => { if (compteur) compteur.textContent = String(texte.value.length); });
  accord?.addEventListener('change', () => {
    if (ligneAnonyme) ligneAnonyme.hidden = !accord.checked;
    if (!accord.checked) { const a = form.querySelector('[name="anonyme"]'); if (a) a.checked = false; }
  });

  const erreurs = (liste = {}) => {
    form.querySelectorAll('[data-erreur]').forEach((p) => {
      const msg = liste[p.dataset.erreur];
      p.hidden = !msg;
      p.textContent = msg || '';
      const champ = form.querySelector(`[name="${p.dataset.erreur}"]`);
      if (champ) champ.setAttribute('aria-invalid', msg ? 'true' : 'false');
    });
    const premier = Object.keys(liste)[0];
    if (premier) form.querySelector(`[name="${premier}"]`)?.focus();
  };
  const avis = (html, ok) => {
    reponse.hidden = false;
    reponse.classList.toggle('ok', !!ok);
    reponse.innerHTML = html;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prenom = form.prenom.value.trim();
    const local = {};
    if (!prenom) local.prenom = 'Indique ton prénom.';
    if (texte.value.trim().length < 20) local.temoignage = 'Raconte-nous un peu plus (au moins une phrase ou deux).';
    erreurs(local);
    if (Object.keys(local).length) return;

    bouton.disabled = true;
    bouton.textContent = 'Envoi en cours';
    try {
      if (ouvert) ouvert.value = String(Date.now() - debut);
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) {
        form.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]), textarea').forEach((c) => { c.value = ''; });
        form.querySelectorAll('input[type="checkbox"]').forEach((c) => { c.checked = false; });
        if (ligneAnonyme) ligneAnonyme.hidden = true;
        if (compteur) compteur.textContent = '0';
        const nom = document.createElement('span');
        nom.textContent = prenom;
        avis(`<strong>Merci ${nom.innerHTML}.</strong> Ton témoignage est bien arrivé à l'équipe. Que Dieu continue de t'étonner en 2027.`, true);
      } else {
        if (data.errors) erreurs(data.errors);
        avis(data.message || "Ton message n'a pas pu partir. Réessaie dans un instant, ou écris-nous à contact@evhca.com.", false);
      }
    } catch {
      avis("Pas de connexion pour l'instant. Réessaie dans un instant, ou écris-nous à <a href=\"mailto:contact@evhca.com\">contact@evhca.com</a>.", false);
    } finally {
      bouton.disabled = false;
      bouton.textContent = 'Envoyer mon témoignage';
    }
  });
}
