// Compte à rebours en nuits, heures, minutes et secondes jusqu'à 21 h le 31 décembre.
// Les chiffres changent en douceur (classe .tick posée une fraction de seconde).

import { applyPhase } from './phase.js';

const pad = (n) => String(n).padStart(2, '0');

export function mountCountdown() {
  const boxes = document.querySelectorAll('[data-countdown]');
  if (!boxes.length) return;
  const start = Date.parse(document.documentElement.dataset.start);
  if (Number.isNaN(start)) return;

  const units = [...boxes].map((box) => ({
    box,
    nights: box.querySelector('[data-unit="nuits"]'),
    hours: box.querySelector('[data-unit="heures"]'),
    minutes: box.querySelector('[data-unit="minutes"]'),
    seconds: box.querySelector('[data-unit="secondes"]'),
    nightsLabel: box.querySelector('[data-label="nuits"]'),
    live: box.querySelector('[data-live]'),
  }));

  const set = (el, value) => {
    if (!el || el.textContent === value) return;
    el.textContent = value;
    el.classList.remove('tick');
    // relance l'animation
    void el.offsetWidth;
    el.classList.add('tick');
  };

  let timer;
  const update = () => {
    const forced = new URLSearchParams(location.search).get('phase');
    // ?phase=pendant ou ?phase=apres arrêtent le compte ; ?phase=avant le laisse tourner
    const diff = forced && forced !== 'avant' ? 0 : start - Date.now();
    if (diff <= 0) {
      applyPhase();
      clearInterval(timer);
      return;
    }
    const s = Math.floor(diff / 1000);
    const nights = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600);
    const minutes = Math.floor((s % 3600) / 60);
    const seconds = s % 60;
    for (const u of units) {
      set(u.nights, String(nights));
      set(u.hours, pad(hours));
      set(u.minutes, pad(minutes));
      set(u.seconds, pad(seconds));
      if (u.nightsLabel) u.nightsLabel.textContent = nights > 1 ? 'nuits' : 'nuit';
      // Texte lu par les lecteurs d'écran, mis à jour à la minute seulement.
      if (u.live && seconds === 0) {
        u.live.textContent = `Encore ${nights} ${nights > 1 ? 'nuits' : 'nuit'}, ${hours} ${hours > 1 ? 'heures' : 'heure'} et ${minutes} ${minutes > 1 ? 'minutes' : 'minute'}.`;
      }
    }
  };

  update();
  timer = setInterval(update, 1000);
}
