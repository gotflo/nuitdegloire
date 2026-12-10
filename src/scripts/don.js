/*
 * Dons en ligne par PayPal, comme sur vasesdhonneurchicoutimi.org (même compte, même Client ID public).
 * Le montant et la désignation choisis ici sont transmis à PayPal au moment du clic ;
 * l'argent arrive dans le compte PayPal Business de l'église et PayPal envoie le reçu.
 * Sans Client ID, ou si PayPal ne charge pas, le bouton « Continuer » explique les autres façons de donner.
 */
export function mountDon({ clientId, currency = 'CAD', locale = 'fr_CA' } = {}) {
  const form = document.getElementById('donate-form');
  const container = document.getElementById('paypal-button-container');
  if (!form || !container) return;
  const submitBtn = form.querySelector('.donate-submit');
  const notice = document.getElementById('donate-notice');
  const custom = form.querySelector('#donate-custom-input');
  const boutons = [...form.querySelectorAll('.donate-amount')];

  // Choix du montant
  boutons.forEach((b) => b.addEventListener('click', () => {
    boutons.forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    if (custom) custom.value = '';
  }));
  // Un montant écrit remplace les boutons ; 100 $ ne revient que si le champ est vidé.
  custom?.addEventListener('input', () => {
    boutons.forEach((x) => { x.classList.toggle('active', false); x.setAttribute('aria-pressed', 'false'); });
    if (!custom.value) { const d = boutons.find((x) => x.dataset.amount === '100'); d?.classList.add('active'); d?.setAttribute('aria-pressed', 'true'); }
  });

  // Mot pour l'équipe
  const toggle = form.querySelector('#donate-comment-toggle');
  const comment = form.querySelector('#donate-comment-text');
  toggle?.addEventListener('change', () => { comment.hidden = !toggle.checked; if (toggle.checked) comment.focus(); });

  const montant = () => {
    if (custom && custom.value && Number(custom.value) >= 1) return Math.round(Number(custom.value) * 100) / 100;
    const a = form.querySelector('.donate-amount.active');
    return a ? Number(a.dataset.amount) : 0;
  };
  const designation = () => form.querySelector('#donate-designation')?.value || 'Don';
  const mot = () => (comment && !comment.hidden && comment.value ? comment.value.trim() : '');

  const dire = (html, ok) => {
    notice.hidden = false;
    notice.classList.toggle('ok', !!ok);
    notice.innerHTML = html;
    notice.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Repli : PayPal indisponible
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!montant()) { dire("Choisis un montant, ou écris un montant d'au moins 1 $.", false); return; }
    dire('Le paiement en ligne n\'est pas disponible pour le moment. Tu peux donner pendant la soirée, ou écrire à <a href="mailto:contact@evhca.com">contact@evhca.com</a> pour connaître les autres façons de donner.', false);
  });

  if (!clientId) return;

  const rendre = () => {
    if (!window.paypal || !window.paypal.Buttons) return;
    submitBtn.style.display = 'none';
    container.hidden = false;
    window.paypal.Buttons({
      style: { layout: 'vertical', shape: 'pill', color: 'gold', label: 'donate', tagline: false },
      onClick: (data, actions) => {
        if (!montant()) { dire("Choisis un montant, ou écris un montant d'au moins 1 $.", false); return actions.reject(); }
        return actions.resolve();
      },
      createOrder: (data, actions) => {
        const desig = designation();
        const m = mot();
        return actions.order.create({
          intent: 'CAPTURE',
          purchase_units: [{
            amount: { value: montant().toFixed(2), currency_code: currency },
            description: (`Don - ${desig}` + (m ? ` - ${m}` : '')).slice(0, 127),
            custom_id: desig.slice(0, 127),
          }],
          application_context: { brand_name: "Église Vases d'Honneur Chicoutimi", shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW' },
        });
      },
      onApprove: (data, actions) => actions.order.capture().then((details) => {
        const prenom = details?.payer?.name?.given_name;
        const s = document.createElement('span');
        s.textContent = prenom ? ` ${prenom}` : '';
        dire(`<strong>Merci${s.innerHTML} !</strong> Ton don a bien été reçu. PayPal t'a envoyé un reçu par courriel. Que Dieu te le rende au centuple.`, true);
      }),
      onError: () => dire('Une erreur est survenue pendant le paiement. Tu peux réessayer, ou nous écrire à <a href="mailto:contact@evhca.com">contact@evhca.com</a>.', false),
    }).render('#paypal-button-container');
  };

  const sdk = document.createElement('script');
  sdk.src = 'https://www.paypal.com/sdk/js'
    + `?client-id=${encodeURIComponent(clientId)}`
    + `&currency=${encodeURIComponent(currency)}`
    + '&intent=capture'
    + `&locale=${encodeURIComponent(locale)}`
    + '&disable-funding=paylater,credit';
  sdk.onload = rendre;
  sdk.onerror = () => { submitBtn.style.display = ''; };
  document.head.appendChild(sdk);
}
