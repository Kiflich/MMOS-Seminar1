// Ikone kao SVG putanje (mreža 24x24, crtaju se obrubom).
// Iste putanje koriste i HTML (<svg>) i canvas labirinta (Path2D).
// GitHub ikona: Simple Icons (CC0 1.0), https://simpleicons.org; ostale su nacrtane za ovaj projekt.

export const IKONE = {
  osoba: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 20.5c.6-3.9 3.7-6.5 7.5-6.5s6.9 2.6 7.5 6.5',
  studij: 'M2 9.5 12 4.5l10 5-10 5z M6 11.5v4.8c0 1.6 2.7 3.2 6 3.2s6-1.6 6-3.2v-4.8 M22 9.5v5.5',
  vjestine: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M13.8 4.5l-3.6 15',
  projekti: 'M12 2.8l8.5 4.7v9L12 21.2l-8.5-4.7v-9z M3.5 7.5 12 12.2l8.5-4.7 M12 12.2v9',
  hobiji: 'M12 20.5s-8-5-8-10.7A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8 2.6c0 5.7-8 10.7-8 10.7z',
  kontakt: 'M3 6h18v12H3z M3.5 6.8 12 13l8.5-6.2',
  start: 'M5.5 21V3.5 M5.5 4h11.5l-2.4 4 2.4 4H5.5',
  planina: 'M2.5 20 9 9l4 6.5 2.5-3.8L21.5 20z M7 12.4l2 1.6 1.7-1.6',
  kamera: 'M3 7.5h4l1.6-2.5h6.8L17 7.5h4V19H3z M12 16.5a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z',
  igra: 'M7 8.5h10a4.5 4.5 0 0 1 4.4 5.4l-.6 3a2.3 2.3 0 0 1-4 1L15 16h-6l-1.8 1.9a2.3 2.3 0 0 1-4-1l-.6-3A4.5 4.5 0 0 1 7 8.5z M7.5 11v3 M6 12.5h3 M15.5 12h.01 M17.5 13.5h.01',
  link: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2 M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2',
  linkedin: 'M4 4h16v16H4z M8 10.5V16 M8 7.8v.01 M11.5 16v-5.5 M11.5 13c0-1.6 1-2.6 2.4-2.6s2.1 1 2.1 2.6V16',
  lokot: 'M6 11h12v9.5H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  kvacica: 'M5 12.5l4.5 4.5L19 7.5',
  zvuk: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11',
  tiho: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z M16 9.5l5 5 M21 9.5l-5 5',
  strelica: 'M12 4v16 M6 14l6 6 6-6',
  ispis: 'M7 9V3.5h10V9 M7 17.5H4.5V9h15v8.5H17 M7 14h10v6.5H7z'
};

// Ikone koje se crtaju ispunom (marke) umjesto obruba.
export const ISPUNJENE = {
  github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'
};

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Vraća <svg> element s traženom ikonom (bez innerHTML-a, zbog CSP-a i sigurnosti). */
export function ikona(ime, klasa = 'ikona') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', klasa);
  const put = document.createElementNS(SVG_NS, 'path');
  if (ISPUNJENE[ime]) {
    put.setAttribute('d', ISPUNJENE[ime]);
    svg.classList.add('ikona--ispuna');
  } else {
    put.setAttribute('d', IKONE[ime] || IKONE.link);
  }
  svg.appendChild(put);
  return svg;
}
