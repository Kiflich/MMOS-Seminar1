// Pretvara sobe iz data/content.json u HTML.
// Sav tekst ide kroz textContent (nikad innerHTML), pa sadržaj ne može ubaciti skriptu u stranicu.

import { ikona } from './ikone.js';

export function el(oznaka, klasa, tekst) {
  const e = document.createElement(oznaka);
  if (klasa) e.className = klasa;
  if (tekst !== undefined && tekst !== null) e.textContent = tekst;
  return e;
}

/** Vanjska poveznica; vraća null ako URL nije http(s). */
export function poveznica(url, tekst, klasa) {
  if (!/^https?:\/\//i.test(url || '')) return null;
  const a = el('a', klasa, tekst);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

const BLOKOVI = {
  tekst(b) {
    const div = el('div', 'blok blok--tekst');
    for (const o of b.odlomci || []) div.appendChild(el('p', null, o));
    return div;
  },

  popis(b) {
    const div = el('div', 'blok blok--popis');
    if (b.naslov) div.appendChild(el('h4', null, b.naslov));
    const ul = el('ul');
    for (const s of b.stavke || []) ul.appendChild(el('li', null, s));
    div.appendChild(ul);
    return div;
  },

  vremenska_crta(b) {
    const ol = el('ol', 'blok blok--crta');
    for (const s of b.stavke || []) {
      const li = el('li');
      li.appendChild(el('span', 'crta__razdoblje', s.razdoblje));
      li.appendChild(el('h4', 'crta__naslov', s.naslov));
      if (s.mjesto) li.appendChild(el('p', 'crta__mjesto', s.mjesto));
      if (s.opis) li.appendChild(el('p', 'crta__opis', s.opis));
      ol.appendChild(li);
    }
    return ol;
  },

  oznake(b) {
    const div = el('div', 'blok blok--oznake');
    for (const g of b.grupe || []) {
      const grupa = el('div', 'oznake__grupa');
      grupa.appendChild(el('h4', null, g.naziv));
      const ul = el('ul', 'oznake');
      for (const s of g.stavke || []) ul.appendChild(el('li', 'oznaka', s));
      grupa.appendChild(ul);
      div.appendChild(grupa);
    }
    return div;
  },

  projekti(b) {
    const div = el('div', 'blok blok--projekti');
    for (const p of b.stavke || []) {
      const art = el('article', 'projekt');
      art.appendChild(el('h4', null, p.naziv));
      if (p.opis) art.appendChild(el('p', null, p.opis));
      if (p.tehnologije?.length) {
        const ul = el('ul', 'oznake oznake--male');
        for (const t of p.tehnologije) ul.appendChild(el('li', 'oznaka', t));
        art.appendChild(ul);
      }
      const a = poveznica(p.url, 'Pogledaj projekt', 'projekt__link');
      if (a) {
        a.prepend(ikona('link'));
        art.appendChild(a);
      }
      div.appendChild(art);
    }
    return div;
  },

  kartice(b) {
    const ul = el('ul', 'blok blok--kartice');
    for (const k of b.stavke || []) {
      const li = el('li', 'kartica');
      li.appendChild(ikona(k.ikona || 'hobiji', 'ikona kartica__ikona'));
      li.appendChild(el('h4', null, k.naslov));
      if (k.tekst) li.appendChild(el('p', null, k.tekst));
      ul.appendChild(li);
    }
    return ul;
  },

  galerija(b) {
    const div = el('div', 'blok blok--galerija');
    for (const s of b.stavke || []) {
      const fig = el('figure');
      const img = el('img');
      img.src = s.src;
      img.alt = s.opis || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      fig.appendChild(img);
      if (s.opis) fig.appendChild(el('figcaption', null, s.opis));
      div.appendChild(fig);
    }
    return div;
  }
};

/** Sadržaj jedne sobe (bez naslova): koristi se i u prozoru u labirintu i u CV-u. */
export function prikaziSobu(soba) {
  const frag = document.createDocumentFragment();
  for (const b of soba.blokovi || []) {
    const fn = BLOKOVI[b.tip];
    if (fn) frag.appendChild(fn(b));
    else console.warn(`Nepoznat tip bloka "${b.tip}" u sobi "${soba.naslov}"`);
  }
  return frag;
}

/** Adresa e-pošte je u content.json obrnuta i kodirana (base64), pa je botovi ne prepoznaju u izvornom kodu. */
export function dekodirajEmail(kodirano) {
  try {
    const bajtovi = Uint8Array.from(atob(kodirano || ''), (z) => z.charCodeAt(0));
    return new TextDecoder().decode(bajtovi).split('').reverse().join('');
  } catch {
    return '';
  }
}
