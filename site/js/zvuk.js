// Zvučni efekti generirani u pregledniku (Web Audio API), bez audio datoteka.
// Zvuk je po defaultu isključen; uključuje se gumbom u labirintu.

let ctx = null;
let ukljucen = false;

export function postaviZvuk(da) {
  ukljucen = da;
  if (da && !ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume();
}

export function zvukUkljucen() {
  return ukljucen;
}

function ton(frekvencija, pocetak, trajanje, { tip = 'sine', glasnoca = 0.12 } = {}) {
  const t0 = ctx.currentTime + pocetak;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = tip;
  osc.frequency.setValueAtTime(frekvencija, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(glasnoca, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + trajanje);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + trajanje + 0.02);
}

export function zvukKorak() {
  if (!ukljucen || !ctx) return;
  ton(220, 0, 0.05, { tip: 'triangle', glasnoca: 0.03 });
}

export function zvukZid() {
  if (!ukljucen || !ctx) return;
  ton(90, 0, 0.12, { tip: 'square', glasnoca: 0.04 });
}

export function zvukSoba() {
  if (!ukljucen || !ctx) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => ton(f, i * 0.07, 0.35));
}

export function zvukIzlaz() {
  if (!ukljucen || !ctx) return;
  [392, 523.25, 659.25, 783.99, 659.25, 1046.5].forEach((f, i) =>
    ton(f, i * 0.11, i === 5 ? 0.9 : 0.3, { tip: 'triangle', glasnoca: 0.1 })
  );
}
