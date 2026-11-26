// Logika labirinta: čitanje data/labirint.txt, susjedi, najkraći put (BFS) i "trčanje" hodnikom.
// Koordinate ćelija (cx, cy) odgovaraju znakovima na neparnim mjestima u tekstu: x = 2*cx + 1, y = 2*cy + 1.

export const SMJEROVI = {
  gore: { dx: 0, dy: -1 },
  dolje: { dx: 0, dy: 1 },
  lijevo: { dx: -1, dy: 0 },
  desno: { dx: 1, dy: 0 }
};

export function ucitajLabirint(tekst) {
  const retci = tekst
    .replace(/\r/g, '')
    .split('\n')
    .filter((r) => !r.startsWith(';') && r.trim() !== '');
  const sirina = Math.max(...retci.map((r) => r.length));
  // kraći retci se nadopunjuju zidom (npr. ako editor obriše razmake na kraju retka)
  const mreza = retci.map((r) => r.padEnd(sirina, '#'));
  const visina = mreza.length;

  if (sirina % 2 === 0 || visina % 2 === 0) {
    throw new Error(`Labirint mora imati neparan broj stupaca i redaka (sada ${sirina}x${visina}).`);
  }

  const lab = {
    mreza,
    sirina, // u znakovima
    visina,
    stupci: (sirina - 1) / 2, // u ćelijama
    redci: (visina - 1) / 2,
    start: null,
    sobe: {} // slovo -> { cx, cy }
  };

  for (let y = 0; y < visina; y++) {
    for (let x = 0; x < sirina; x++) {
      const z = mreza[y][x];
      if (z === '#' || z === ' ') continue;
      if (x % 2 === 0 || y % 2 === 0) {
        throw new Error(`Oznaka "${z}" u retku ${y + 1}, stupcu ${x + 1} nije na neparnoj koordinati.`);
      }
      const celija = { cx: (x - 1) / 2, cy: (y - 1) / 2 };
      if (z === 'S') lab.start = celija;
      else lab.sobe[z] = celija;
    }
  }
  if (!lab.start) throw new Error('Labirint nema početak (S).');
  return lab;
}

export function kljuc(c) {
  return c.cx + ',' + c.cy;
}

/** Može li se iz ćelije c pomaknuti u smjeru (dx, dy)? */
export function prohodno(lab, c, dx, dy) {
  const nx = c.cx + dx;
  const ny = c.cy + dy;
  if (nx < 0 || ny < 0 || nx >= lab.stupci || ny >= lab.redci) return false;
  return lab.mreza[2 * c.cy + 1 + dy][2 * c.cx + 1 + dx] !== '#';
}

export function susjedi(lab, c) {
  const rez = [];
  for (const { dx, dy } of Object.values(SMJEROVI)) {
    if (prohodno(lab, c, dx, dy)) rez.push({ cx: c.cx + dx, cy: c.cy + dy });
  }
  return rez;
}

export function oznakaCelije(lab, c) {
  const z = lab.mreza[2 * c.cy + 1][2 * c.cx + 1];
  return z === ' ' || z === 'S' ? null : z;
}

/** Najkraći put od a do b (bez početne ćelije). Prazan niz ako je a === b ili puta nema. */
export function najkraciPut(lab, a, b) {
  const cilj = kljuc(b);
  const prethodni = new Map([[kljuc(a), null]]);
  const red = [a];
  while (red.length) {
    const c = red.shift();
    if (kljuc(c) === cilj) break;
    for (const n of susjedi(lab, c)) {
      const k = kljuc(n);
      if (!prethodni.has(k)) {
        prethodni.set(k, c);
        red.push(n);
      }
    }
  }
  if (!prethodni.has(cilj)) return [];
  const put = [];
  for (let c = b; c && kljuc(c) !== kljuc(a); c = prethodni.get(kljuc(c))) put.unshift(c);
  return put;
}

/**
 * "Trčanje": krene u smjeru (dx, dy) i prati hodnik (i kroz zavoje)
 * dok ne dođe do raskrižja, slijepe ulice ili sobe.
 */
export function trciHodnikom(lab, c, dx, dy) {
  if (!prohodno(lab, c, dx, dy)) return [];
  const put = [];
  let prethodna = c;
  let trenutna = { cx: c.cx + dx, cy: c.cy + dy };
  for (let i = 0; i < lab.stupci * lab.redci; i++) {
    put.push(trenutna);
    if (oznakaCelije(lab, trenutna)) break;
    const dalje = susjedi(lab, trenutna).filter((n) => kljuc(n) !== kljuc(prethodna));
    if (dalje.length !== 1) break;
    prethodna = trenutna;
    trenutna = dalje[0];
  }
  return put;
}
