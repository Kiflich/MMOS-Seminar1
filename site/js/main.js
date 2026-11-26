// Put do mene: interaktivni CV u obliku labirinta.
// Tijek: učitaj content.json i labirint.txt -> napravi naslovnicu, labirint i CV -> poveži upravljanje.

import { ucitajLabirint, najkraciPut, trciHodnikom, prohodno, oznakaCelije, kljuc } from './labirint.js';
import { prikaziSobu, el, poveznica, dekodirajEmail } from './sadrzaj.js';
import { ikona, IKONE } from './ikone.js';
import * as zvuk from './zvuk.js';

const $ = (id) => document.getElementById(id);
const manjeAnimacija = window.matchMedia('(prefers-reduced-motion: reduce)');

const stanje = {
  sadrzaj: null,
  lab: null,
  sobe: new Map(), // oznaka -> soba iz content.json (samo one koje postoje i u labirintu)
  otkriveno: new Set(),
  pozicija: null, // trenutna ćelija {cx, cy}
  red: [], // ćelije koje žeton još treba proći: [{ c, ms }]
  anim: null, // { od, do, cilj, t0, ms }
  zeton: { x: 0, y: 0 }, // središte žetona u pikselima platna
  ciljKlika: null, // ćelija na koju je korisnik kliknuo (za ponovno otvaranje sobe)
  posjeceno: new Set(),
  // raspored platna
  u: 20, // piksela po znaku mreže
  dpr: 1,
  transponirano: false,
  slojevi: null,
  vidljivo: false,
  petljaRadi: false,
  email: ''
};

// ---------------------------------------------------------------------------
// Pokretanje
// ---------------------------------------------------------------------------

async function pokreni() {
  try {
    const [sadrzaj, labTekst] = await Promise.all([
      fetch('data/content.json').then((r) => {
        if (!r.ok) throw new Error('content.json: HTTP ' + r.status);
        return r.json();
      }),
      fetch('data/labirint.txt').then((r) => {
        if (!r.ok) throw new Error('labirint.txt: HTTP ' + r.status);
        return r.text();
      })
    ]);
    stanje.sadrzaj = sadrzaj;
    stanje.lab = ucitajLabirint(labTekst);
  } catch (greska) {
    console.error(greska);
    $('greska').hidden = false;
    $('greskaTekst').textContent = greska.message;
    return;
  }

  for (const soba of stanje.sadrzaj.sobe || []) {
    if (stanje.lab.sobe[soba.oznaka]) stanje.sobe.set(soba.oznaka, soba);
    else console.warn(`Soba "${soba.naslov}" (${soba.oznaka}) ne postoji u labirint.txt.`);
  }
  stanje.email = dekodirajEmail(stanje.sadrzaj.email?.kodirano);
  stanje.pozicija = { ...stanje.lab.start };
  stanje.posjeceno.add(kljuc(stanje.pozicija));

  napraviNaslovnicu();
  napraviHud();
  napraviCv();
  napraviPodnozje();
  postaviLabirint();
  postaviLet();
  ucitajPotpis();
  document.body.classList.add('spremno');
}

// ---------------------------------------------------------------------------
// Naslovnica, CV i podnožje
// ---------------------------------------------------------------------------

function postaviFotografiju(img) {
  const o = stanje.sadrzaj.osoba;
  img.src = o.fotografija;
  img.alt = o.fotografija_opis || o.ime;
}

function napraviPoveznice(ul) {
  ul.replaceChildren();
  for (const p of stanje.sadrzaj.poveznice || []) {
    const a = poveznica(p.url, p.naziv, 'poveznica');
    if (!a) continue;
    a.prepend(ikona(p.ikona));
    const li = el('li');
    li.appendChild(a);
    ul.appendChild(li);
  }
}

function napraviNaslovnicu() {
  const o = stanje.sadrzaj.osoba;
  $('ime').textContent = o.ime;
  $('uloga').textContent = o.uloga || '';
  $('moto').textContent = o.moto || '';
  postaviFotografiju($('heroSlika'));
  postaviFotografiju($('zetonSlika'));
  postaviFotografiju($('letacSlika'));
  $('zetonSlika').alt = '';
  $('letacSlika').alt = '';
  napraviPoveznice($('heroPoveznice'));
}

function napraviHud() {
  const ol = $('napredak');
  for (const [oznaka, soba] of stanje.sobe) {
    const li = el('li', 'napredak__soba');
    li.dataset.oznaka = oznaka;
    li.title = soba.naslov;
    li.appendChild(ikona(soba.ikona));
    li.appendChild(el('span', 'nevidljivo', soba.naslov));
    ol.appendChild(li);
  }
  azurirajHud();
}

function azurirajHud() {
  for (const li of $('napredak').children) {
    li.classList.toggle('otkriveno', stanje.otkriveno.has(li.dataset.oznaka));
  }
  $('napredakBroj').textContent = `${stanje.otkriveno.size} / ${stanje.sobe.size} soba`;
}

function napraviCv() {
  const mreza = $('cvMreza');
  for (const [oznaka, soba] of stanje.sobe) {
    const art = el('article', 'cv-kartica zakljucano');
    art.dataset.oznaka = oznaka;
    art.id = 'cv-' + oznaka;

    const glava = el('header', 'cv-kartica__glava');
    glava.appendChild(ikona(soba.ikona, 'ikona cv-kartica__ikona'));
    glava.appendChild(el('h3', null, soba.naslov));
    art.appendChild(glava);

    const tijelo = el('div', 'cv-kartica__tijelo');
    tijelo.appendChild(prikaziSobu(soba));
    if (oznaka === 'K') tijelo.appendChild(napraviKontakt(false));
    tijelo.inert = true;
    art.appendChild(tijelo);

    const brava = el('div', 'cv-kartica__brava');
    brava.appendChild(ikona('lokot'));
    brava.appendChild(el('p', null, oznaka === 'K' ? 'Pronađi izlaz iz labirinta' : 'Pronađi ovu sobu u labirintu'));
    art.appendChild(brava);

    mreza.appendChild(art);
  }
}

function otkljucajKarticu(oznaka) {
  const art = $('cv-' + oznaka);
  if (!art || !art.classList.contains('zakljucano')) return;
  art.classList.remove('zakljucano');
  art.querySelector('.cv-kartica__tijelo').inert = false;
  if (oznaka === 'K') prikaziEmail(art);
}

/** Blok s e-poštom, poveznicama i potpisom (soba Kontakt). */
function napraviKontakt(otkrijOdmah) {
  const div = el('div', 'kontakt');
  const mail = el('p', 'kontakt__email');
  mail.appendChild(ikona('kontakt'));
  mail.appendChild(el('span', 'kontakt__adresa', 'adresa se pojavi kad pronađeš izlaz'));
  div.appendChild(mail);
  const ul = el('ul', 'kontakt__poveznice');
  napraviPoveznice(ul);
  div.appendChild(ul);
  const potpis = el('div', 'potpis-mjesto');
  div.appendChild(potpis);
  if (otkrijOdmah) prikaziEmail(div);
  return div;
}

/** E-pošta se sastavlja tek u ovom trenutku (zaštita od botova koji skupljaju adrese). */
function prikaziEmail(korijen) {
  const mjesto = korijen.querySelector('.kontakt__adresa');
  if (!mjesto || !stanje.email) return;
  const a = el('a', 'kontakt__adresa', stanje.email);
  a.href = 'mailto:' + stanje.email;
  mjesto.replaceWith(a);
}

function napraviPodnozje() {
  const s = stanje.sadrzaj.stranica || {};
  $('podnozjeIme').textContent = stanje.sadrzaj.osoba.ime;
  $('godina').textContent = new Date().getFullYear();
  const ul = $('podnozjePoveznice');
  for (const [url, tekst] of [
    [s.izvorni_kod, 'Izvorni kod'],
    [s.docker_hub, 'Docker Hub']
  ]) {
    const a = poveznica(url, tekst);
    if (!a) continue;
    const li = el('li');
    li.appendChild(a);
    ul.appendChild(li);
  }
  // Neobavezno: ako poslužitelj na /version.json vrati {"verzija", "izgradeno", "kontejner"},
  // podaci se prikažu u podnožju. Ako datoteke nema, podnožje ostaje bez njih.
  fetch('version.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((v) => {
      if (!v) return;
      $('verzija').textContent = `v${v.verzija} · kontejner ${v.kontejner}`;
      $('verzija').title = `Slika izgrađena: ${v.izgradeno}`;
    })
    .catch(() => {});
}

// ---------------------------------------------------------------------------
// Potpis (SVG koji se "napiše")
// ---------------------------------------------------------------------------

let potpisSvg = null;

async function ucitajPotpis() {
  try {
    const tekst = await fetch('images/potpis.svg').then((r) => r.text());
    const dok = new DOMParser().parseFromString(tekst, 'image/svg+xml');
    const svg = dok.documentElement;
    if (svg.nodeName !== 'svg') return;
    svg.setAttribute('class', 'potpis');
    svg.setAttribute('aria-label', 'Potpis: ' + stanje.sadrzaj.osoba.ime);
    svg.setAttribute('role', 'img');
    potpisSvg = svg;
    for (const m of document.querySelectorAll('.potpis-mjesto')) umetniPotpis(m, false);
  } catch {
    /* potpis je samo ukras */
  }
}

function umetniPotpis(mjesto, animiraj) {
  if (!potpisSvg || !mjesto) return;
  const svg = document.importNode(potpisSvg, true);
  mjesto.replaceChildren(svg);
  const putevi = [...svg.querySelectorAll('path')];
  if (!animiraj || manjeAnimacija.matches) {
    svg.classList.add('nacrtano');
    return;
  }
  let kasnjenje = 0;
  for (const p of putevi) {
    const d = p.getTotalLength();
    p.style.strokeDasharray = d;
    p.style.strokeDashoffset = d;
    p.style.transitionDelay = `${kasnjenje}s, ${kasnjenje + 0.4}s`;
    kasnjenje += Math.min(0.16, d / 1800);
  }
  requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add('crtaj')));
}

// ---------------------------------------------------------------------------
// Labirint: raspored i crtanje
// ---------------------------------------------------------------------------

function boja(ime) {
  return getComputedStyle(document.documentElement).getPropertyValue(ime).trim();
}

/** Središte znaka mreže (gx, gy) u pikselima platna (uzima u obzir okretanje na uskim ekranima). */
function piksel(gx, gy) {
  const [vx, vy] = stanje.transponirano ? [gy, gx] : [gx, gy];
  return { x: (vx + 0.5) * stanje.u, y: (vy + 0.5) * stanje.u };
}

function sredisteCelije(c) {
  return piksel(2 * c.cx + 1, 2 * c.cy + 1);
}

function noviSloj(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * stanje.dpr);
  c.height = Math.round(h * stanje.dpr);
  const g = c.getContext('2d');
  g.setTransform(stanje.dpr, 0, 0, stanje.dpr, 0, 0);
  return { c, g };
}

function rasporedi() {
  const lab = stanje.lab;
  const pozornica = $('pozornica');
  const platno = $('platno');
  const sirinaOkvira = pozornica.parentElement.clientWidth;

  // na uskim, uspravnim ekranima labirint se okrene (stupci <-> retci) da bolje stane
  stanje.transponirano = sirinaOkvira < 700 && window.innerHeight > window.innerWidth;
  const vw = stanje.transponirano ? lab.visina : lab.sirina;
  const vh = stanje.transponirano ? lab.sirina : lab.visina;
  const maxVisina = Math.max(320, window.innerHeight * (stanje.transponirano ? 0.62 : 0.78));
  stanje.u = Math.min(sirinaOkvira / vw, maxVisina / vh, 44);
  stanje.dpr = Math.min(window.devicePixelRatio || 1, 2);

  const w = vw * stanje.u;
  const h = vh * stanje.u;
  pozornica.style.width = w + 'px';
  pozornica.style.height = h + 'px';
  platno.width = Math.round(w * stanje.dpr);
  platno.height = Math.round(h * stanje.dpr);
  $('konfeti').width = platno.width;
  $('konfeti').height = platno.height;
  pozornica.dataset.okrenuto = stanje.transponirano ? 'da' : 'ne';

  // zidovi kao jedna putanja: spoji svaki zid sa susjednim zidom desno i dolje
  const zidovi = new Path2D();
  for (let y = 0; y < lab.visina; y++) {
    for (let x = 0; x < lab.sirina; x++) {
      if (lab.mreza[y][x] !== '#') continue;
      const a = piksel(x, y);
      let sam = true;
      if (x + 1 < lab.sirina && lab.mreza[y][x + 1] === '#') {
        const b = piksel(x + 1, y);
        zidovi.moveTo(a.x, a.y);
        zidovi.lineTo(b.x, b.y);
        sam = false;
      }
      if (y + 1 < lab.visina && lab.mreza[y + 1][x] === '#') {
        const b = piksel(x, y + 1);
        zidovi.moveTo(a.x, a.y);
        zidovi.lineTo(b.x, b.y);
        sam = false;
      }
      const lijevo = x > 0 && lab.mreza[y][x - 1] === '#';
      const gore = y > 0 && lab.mreza[y - 1][x] === '#';
      if (sam && !lijevo && !gore) {
        zidovi.moveTo(a.x + 0.01, a.y);
        zidovi.arc(a.x, a.y, 0.01, 0, Math.PI * 2);
      }
    }
  }

  const debljina = Math.max(2, stanje.u * 0.3);
  const tamni = noviSloj(w, h);
  const svijetli = noviSloj(w, h);

  // pod: sitne točke u središtu svake ćelije
  tamni.g.fillStyle = boja('--pod');
  for (let cy = 0; cy < lab.redci; cy++) {
    for (let cx = 0; cx < lab.stupci; cx++) {
      const p = sredisteCelije({ cx, cy });
      tamni.g.beginPath();
      tamni.g.arc(p.x, p.y, Math.max(1, stanje.u * 0.06), 0, Math.PI * 2);
      tamni.g.fill();
    }
  }
  for (const s of [tamni, svijetli]) {
    s.g.lineCap = 'round';
    s.g.lineJoin = 'round';
    s.g.lineWidth = debljina;
  }
  tamni.g.strokeStyle = boja('--zid-tamno');
  tamni.g.stroke(zidovi);
  svijetli.g.strokeStyle = boja('--zid-svijetlo');
  svijetli.g.shadowColor = boja('--akcent');
  svijetli.g.shadowBlur = stanje.u * 0.7;
  svijetli.g.stroke(zidovi);
  svijetli.g.shadowBlur = 0;
  svijetli.g.stroke(zidovi);

  stanje.slojevi = {
    w,
    h,
    tamni: tamni.c,
    svijetli: svijetli.c,
    posjeceno: noviSloj(w, h),
    tragovi: noviSloj(w, h),
    maska: noviSloj(w, h),
    svjetlo: noviSloj(w, h)
  };
  for (const k of stanje.posjeceno) {
    const [cx, cy] = k.split(',').map(Number);
    oznaciPosjeceno({ cx, cy });
  }

  // žeton: veličina i položaj
  const zeton = $('zeton');
  const velicina = stanje.u * 1.5;
  zeton.style.width = velicina + 'px';
  zeton.style.height = velicina + 'px';
  const c = stanje.anim ? stanje.anim.cilj : stanje.pozicija;
  if (stanje.anim) {
    stanje.anim = null;
    stanje.pozicija = c;
    stanje.red = [];
  }
  const p = sredisteCelije(c);
  stanje.zeton = { x: p.x, y: p.y };
  postaviZeton();
  nacrtaj(performance.now());
}

function oznaciPosjeceno(c) {
  const s = stanje.slojevi;
  if (!s) return;
  const p = sredisteCelije(c);
  const r = stanje.u * 2.6;
  const g = s.posjeceno.g;
  const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(p.x - r, p.y - r, r * 2, r * 2);

  const t = s.tragovi.g;
  t.fillStyle = boja('--trag');
  t.beginPath();
  t.arc(p.x, p.y, Math.max(1.5, stanje.u * 0.12), 0, Math.PI * 2);
  t.fill();
}

function heksPut(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const kut = (Math.PI / 3) * i - Math.PI / 2;
    const px = x + r * Math.cos(kut);
    const py = y + r * Math.sin(kut);
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
}

const ikonePutevi = {};
function putIkone(ime) {
  if (!ikonePutevi[ime]) ikonePutevi[ime] = new Path2D(IKONE[ime] || IKONE.link);
  return ikonePutevi[ime];
}

function nacrtajIkonu(g, ime, x, y, velicina, bojaIkone) {
  g.save();
  g.translate(x - velicina / 2, y - velicina / 2);
  g.scale(velicina / 24, velicina / 24);
  g.strokeStyle = bojaIkone;
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke(putIkone(ime));
  g.restore();
}

function nacrtaj(t) {
  const s = stanje.slojevi;
  if (!s) return;
  const platno = $('platno');
  const g = platno.getContext('2d');
  const { x, y } = stanje.zeton;
  const u = stanje.u;

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, platno.width, platno.height);
  g.setTransform(stanje.dpr, 0, 0, stanje.dpr, 0, 0);

  // 1) maska svjetla = posjećena mjesta + baklja oko žetona
  const m = s.maska.g;
  m.save();
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, s.maska.c.width, s.maska.c.height);
  m.restore();
  m.drawImage(s.posjeceno.c, 0, 0, s.w, s.h);
  const r = u * 5.5;
  const baklja = m.createRadialGradient(x, y, 0, x, y, r);
  baklja.addColorStop(0, 'rgba(0,0,0,1)');
  baklja.addColorStop(0.5, 'rgba(0,0,0,0.85)');
  baklja.addColorStop(1, 'rgba(0,0,0,0)');
  m.fillStyle = baklja;
  m.fillRect(x - r, y - r, r * 2, r * 2);

  // 2) osvijetljeni zidovi = svijetli sloj izrezan maskom
  const sv = s.svjetlo.g;
  sv.save();
  sv.setTransform(1, 0, 0, 1, 0, 0);
  sv.globalCompositeOperation = 'copy';
  sv.drawImage(s.svijetli, 0, 0);
  sv.globalCompositeOperation = 'destination-in';
  sv.drawImage(s.maska.c, 0, 0);
  sv.restore();

  // 3) slaganje: pod i tamni zidovi, topli sjaj baklje, osvijetljeni zidovi, tragovi
  g.drawImage(s.tamni, 0, 0, s.w, s.h);
  const sjaj = g.createRadialGradient(x, y, 0, x, y, u * 3.8);
  sjaj.addColorStop(0, boja('--baklja'));
  sjaj.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sjaj;
  g.fillRect(x - u * 4, y - u * 4, u * 8, u * 8);
  g.drawImage(s.svjetlo.c, 0, 0, s.w, s.h);
  g.drawImage(s.tragovi.c, 0, 0, s.w, s.h);

  // 4) sobe: šesterokuti koji pulsiraju dok nisu otkriveni
  const puls = manjeAnimacija.matches ? 0.75 : 0.6 + 0.4 * Math.sin(t / 380);
  const akcent = boja('--akcent');
  const akcent2 = boja('--akcent-2');
  const pozadina = boja('--pozadina');
  for (const [oznaka, soba] of stanje.sobe) {
    const p = sredisteCelije(stanje.lab.sobe[oznaka]);
    const otkrivena = stanje.otkriveno.has(oznaka);
    const bojaSobe = oznaka === 'K' ? akcent2 : akcent;
    const rr = u * 0.68;
    g.save();
    heksPut(g, p.x, p.y, rr);
    if (otkrivena) {
      g.fillStyle = bojaSobe;
      g.fill();
      nacrtajIkonu(g, soba.ikona, p.x, p.y, u * 0.78, pozadina);
    } else {
      g.fillStyle = pozadina;
      g.shadowColor = bojaSobe;
      g.shadowBlur = u * 0.9 * puls;
      g.fill();
      g.shadowBlur = 0;
      g.globalAlpha = 0.45 + 0.55 * puls;
      g.strokeStyle = bojaSobe;
      g.lineWidth = Math.max(1.5, u * 0.08);
      g.stroke();
      g.globalAlpha = 1;
      nacrtajIkonu(g, soba.ikona, p.x, p.y, u * 0.74, bojaSobe);
    }
    g.restore();
  }
  // početak: mala zastavica
  const ps = sredisteCelije(stanje.lab.start);
  if (kljuc(stanje.pozicija) !== kljuc(stanje.lab.start) || stanje.anim) {
    nacrtajIkonu(g, 'start', ps.x, ps.y, u * 0.7, boja('--zid-tamno'));
  }
}

function postaviZeton() {
  const z = $('zeton');
  const v = parseFloat(z.style.width) || stanje.u * 1.5;
  z.style.transform = `translate3d(${stanje.zeton.x - v / 2}px, ${stanje.zeton.y - v / 2}px, 0)`;
}

// ---------------------------------------------------------------------------
// Labirint: kretanje
// ---------------------------------------------------------------------------

function zadnjaCelija() {
  if (stanje.red.length) return stanje.red[stanje.red.length - 1].c;
  if (stanje.anim) return stanje.anim.cilj;
  return stanje.pozicija;
}

/** Smjer na ekranu -> smjer u labirintu (na okrenutom prikazu x i y zamijene mjesta). */
function logickiSmjer(dx, dy) {
  return stanje.transponirano ? { dx: dy, dy: dx } : { dx, dy };
}

function korak(vdx, vdy) {
  if (prozorOtvoren()) return;
  if (stanje.red.length > 1) return; // ne gomilaj korake dok se tipka drži
  const { dx, dy } = logickiSmjer(vdx, vdy);
  const od = zadnjaCelija();
  if (!prohodno(stanje.lab, od, dx, dy)) {
    if (!stanje.anim) udarioZid();
    return;
  }
  stanje.ciljKlika = null;
  stanje.red.push({ c: { cx: od.cx + dx, cy: od.cy + dy }, ms: 115 });
  sakrijUputu();
  pokreniPetlju();
}

function trci(vdx, vdy) {
  if (prozorOtvoren()) return;
  const { dx, dy } = logickiSmjer(vdx, vdy);
  const od = stanje.anim ? stanje.anim.cilj : stanje.pozicija;
  const put = trciHodnikom(stanje.lab, od, dx, dy);
  if (!put.length) {
    udarioZid();
    return;
  }
  stanje.ciljKlika = null;
  stanje.red = put.map((c) => ({ c, ms: 85 }));
  sakrijUputu();
  pokreniPetlju();
}

function idiNa(cilj) {
  if (prozorOtvoren()) return;
  const od = stanje.anim ? stanje.anim.cilj : stanje.pozicija;
  if (kljuc(od) === kljuc(cilj) && !stanje.anim) {
    const oznaka = oznakaCelije(stanje.lab, cilj);
    if (oznaka && stanje.sobe.has(oznaka)) otvoriSobu(oznaka, false);
    return;
  }
  const put = najkraciPut(stanje.lab, od, cilj);
  if (!put.length) return;
  stanje.ciljKlika = cilj;
  stanje.red = put.map((c) => ({ c, ms: 80 }));
  sakrijUputu();
  pokreniPetlju();
}

function udarioZid() {
  zvuk.zvukZid();
  const z = $('zeton');
  z.classList.remove('trese');
  void z.offsetWidth;
  z.classList.add('trese');
}

function pokreniPetlju() {
  if (stanje.petljaRadi) return;
  stanje.petljaRadi = true;
  requestAnimationFrame(petlja);
}

function petlja(t) {
  // sljedeći korak iz reda
  if (!stanje.anim && stanje.red.length) {
    const { c, ms } = stanje.red.shift();
    stanje.anim = {
      od: { ...stanje.zeton },
      do: sredisteCelije(c),
      cilj: c,
      t0: t,
      ms: manjeAnimacija.matches ? 1 : ms
    };
  }
  if (stanje.anim) {
    const a = stanje.anim;
    const k = Math.min(1, (t - a.t0) / a.ms);
    stanje.zeton.x = a.od.x + (a.do.x - a.od.x) * k;
    stanje.zeton.y = a.od.y + (a.do.y - a.od.y) * k;
    postaviZeton();
    if (k >= 1) {
      stanje.anim = null;
      stigaoU(a.cilj);
    }
  }
  nacrtaj(t);

  const animiraSe = stanje.anim || stanje.red.length;
  const pulsira = stanje.vidljivo && !document.hidden && !manjeAnimacija.matches;
  if (animiraSe || pulsira) {
    requestAnimationFrame(petlja);
  } else {
    stanje.petljaRadi = false;
  }
}

function stigaoU(c) {
  stanje.pozicija = c;
  const k = kljuc(c);
  if (!stanje.posjeceno.has(k)) {
    stanje.posjeceno.add(k);
    oznaciPosjeceno(c);
  }
  zvuk.zvukKorak();

  const oznaka = oznakaCelije(stanje.lab, c);
  if (!oznaka || !stanje.sobe.has(oznaka)) return;
  const nova = !stanje.otkriveno.has(oznaka);
  const kliknuta = stanje.ciljKlika && kljuc(stanje.ciljKlika) === k;
  if (nova || (kliknuta && !stanje.red.length)) {
    stanje.red = [];
    stanje.ciljKlika = null;
    otvoriSobu(oznaka, nova);
  }
}

// ---------------------------------------------------------------------------
// Prozor sobe
// ---------------------------------------------------------------------------

function prozorOtvoren() {
  return $('prozor').open;
}

function otvoriSobu(oznaka, nova) {
  const soba = stanje.sobe.get(oznaka);
  const prozor = $('prozor');
  const jeIzlaz = oznaka === 'K';

  if (nova) {
    stanje.otkriveno.add(oznaka);
    otkljucajKarticu(oznaka);
    azurirajHud();
    if (jeIzlaz) {
      zvuk.zvukIzlaz();
      konfeti();
    } else {
      zvuk.zvukSoba();
    }
  }

  $('prozorIkona').replaceChildren(ikona(soba.ikona));
  $('prozorNadnaslov').textContent = nova ? (jeIzlaz ? 'Izlaz pronađen!' : 'Nova soba otkrivena') : 'Soba';
  $('prozorNaslov').textContent = soba.naslov;
  $('prozorNajava').textContent = soba.najava || '';
  const tijelo = $('prozorTijelo');
  tijelo.replaceChildren(prikaziSobu(soba));
  if (jeIzlaz) {
    const kontakt = napraviKontakt(true);
    tijelo.appendChild(kontakt);
    umetniPotpis(kontakt.querySelector('.potpis-mjesto'), true);
  }

  const preostalo = stanje.sobe.size - stanje.otkriveno.size;
  $('prozorStatus').textContent =
    preostalo === 0 ? 'Sve sobe su otkrivene. Cijeli CV je otključan ispod labirinta.' : `Preostalo soba: ${preostalo}`;
  prozor.dataset.izlaz = jeIzlaz ? 'da' : 'ne';
  prozor.showModal();
  tijelo.scrollTop = 0;
}

// ---------------------------------------------------------------------------
// Konfeti (šesterokuti) na izlazu
// ---------------------------------------------------------------------------

function konfeti() {
  if (manjeAnimacija.matches) return;
  const platno = $('konfeti');
  const g = platno.getContext('2d');
  const boje = [boja('--akcent'), boja('--akcent-2'), boja('--tekst')];
  const izvor = sredisteCelije(stanje.lab.sobe.K);
  const cestice = Array.from({ length: 110 }, () => {
    const kut = Math.random() * Math.PI * 2;
    const brzina = 2 + Math.random() * 6;
    return {
      x: izvor.x,
      y: izvor.y,
      vx: Math.cos(kut) * brzina,
      vy: Math.sin(kut) * brzina - 4,
      r: 3 + Math.random() * 5,
      kut: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      boja: boje[Math.floor(Math.random() * boje.length)]
    };
  });
  const t0 = performance.now();
  function kadar(t) {
    const proslo = t - t0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, platno.width, platno.height);
    g.setTransform(stanje.dpr, 0, 0, stanje.dpr, 0, 0);
    g.globalAlpha = Math.max(0, 1 - proslo / 2600);
    for (const c of cestice) {
      c.vy += 0.18;
      c.vx *= 0.99;
      c.x += c.vx;
      c.y += c.vy;
      c.kut += c.vr;
      g.save();
      g.translate(c.x, c.y);
      g.rotate(c.kut);
      heksPut(g, 0, 0, c.r);
      g.fillStyle = c.boja;
      g.fill();
      g.restore();
    }
    if (proslo < 2600) requestAnimationFrame(kadar);
    else g.clearRect(0, 0, platno.width, platno.height);
  }
  requestAnimationFrame(kadar);
}

// ---------------------------------------------------------------------------
// Upravljanje: tipkovnica, klik/dodir, povlačenje prstom, tipke na ekranu
// ---------------------------------------------------------------------------

const TIPKE = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0]
};

function sakrijUputu() {
  $('uputa').classList.add('skriveno');
}

function postaviLabirint() {
  const pozornica = $('pozornica');
  rasporedi();

  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      rasporedi();
      azurirajLet();
    }, 120);
  });

  new IntersectionObserver(
    ([unos]) => {
      stanje.vidljivo = unos.isIntersecting;
      if (stanje.vidljivo) pokreniPetlju();
    },
    { threshold: 0.05 }
  ).observe(pozornica);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pokreniPetlju();
  });

  document.addEventListener('keydown', (e) => {
    if (prozorOtvoren() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) return;
    const smjer = TIPKE[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!smjer) return;
    // strelice upravljaju labirintom samo kad je on u fokusu; WASD radi dok je labirint na ekranu
    const fokus = document.activeElement === pozornica;
    if (e.key.startsWith('Arrow') ? !fokus : !(fokus || stanje.vidljivo)) return;
    e.preventDefault();
    korak(smjer[0], smjer[1]);
  });

  // klik ili dodir: kratki dodir = idi do polja, povlačenje = trči hodnikom
  let pocetak = null;
  const platno = $('platno');
  platno.addEventListener('pointerdown', (e) => {
    pocetak = { x: e.clientX, y: e.clientY };
    pozornica.focus({ preventScroll: true });
  });
  platno.addEventListener('pointerup', (e) => {
    if (!pocetak) return;
    const dx = e.clientX - pocetak.x;
    const dy = e.clientY - pocetak.y;
    pocetak = null;
    if (Math.hypot(dx, dy) > 24) {
      if (Math.abs(dx) > Math.abs(dy)) trci(Math.sign(dx), 0);
      else trci(0, Math.sign(dy));
      return;
    }
    const okvir = platno.getBoundingClientRect();
    idiNa(celijaNaPikselu(e.clientX - okvir.left, e.clientY - okvir.top));
  });
  platno.addEventListener('pointercancel', () => (pocetak = null));

  for (const gumb of document.querySelectorAll('[data-smjer]')) {
    gumb.addEventListener('click', () => {
      const [dx, dy] = gumb.dataset.smjer.split(',').map(Number);
      trci(dx, dy);
    });
  }

  $('gumbZvuk').addEventListener('click', () => {
    const da = !zvuk.zvukUkljucen();
    zvuk.postaviZvuk(da);
    $('gumbZvuk').setAttribute('aria-pressed', String(da));
    $('gumbZvuk').replaceChildren(ikona(da ? 'zvuk' : 'tiho'), el('span', 'nevidljivo', 'Zvuk'));
    if (da) zvuk.zvukSoba();
  });

  $('gumbOtkljucaj').addEventListener('click', () => {
    otkljucajSve();
    $('cv').scrollIntoView({ behavior: manjeAnimacija.matches ? 'auto' : 'smooth' });
  });
  $('gumbPreskoci').addEventListener('click', () => otkljucajSve());
  $('gumbIspis').addEventListener('click', () => {
    otkljucajSve();
    window.print();
  });

  $('prozor').addEventListener('close', () => pozornica.focus({ preventScroll: true }));
  $('prozor').addEventListener('click', (e) => {
    if (e.target === $('prozor')) $('prozor').close(); // klik izvan sadržaja zatvara prozor
  });
}

function celijaNaPikselu(px, py) {
  const u = stanje.u;
  let gx = px / u;
  let gy = py / u;
  if (stanje.transponirano) [gx, gy] = [gy, gx];
  // dodir blizu sobe "zalijepi" se za sobu (lakše na mobitelu)
  for (const oznaka of stanje.sobe.keys()) {
    const c = stanje.lab.sobe[oznaka];
    if (Math.hypot(gx - (2 * c.cx + 1.5), gy - (2 * c.cy + 1.5)) < 1.4) return c;
  }
  const lab = stanje.lab;
  return {
    cx: Math.min(lab.stupci - 1, Math.max(0, Math.floor(gx / 2))),
    cy: Math.min(lab.redci - 1, Math.max(0, Math.floor(gy / 2)))
  };
}

function otkljucajSve() {
  for (const oznaka of stanje.sobe.keys()) {
    stanje.otkriveno.add(oznaka);
    otkljucajKarticu(oznaka);
  }
  azurirajHud();
  pokreniPetlju();
}

// ---------------------------------------------------------------------------
// Let fotografije s naslovnice u labirint (vezan uz skrolanje)
// ---------------------------------------------------------------------------

function postaviLet() {
  window.addEventListener('scroll', azurirajLet, { passive: true });
  manjeAnimacija.addEventListener?.('change', azurirajLet);
  $('gumbUdi').addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: krajLeta(), behavior: manjeAnimacija.matches ? 'auto' : 'smooth' });
    $('pozornica').focus({ preventScroll: true });
  });
  azurirajLet();
}

/** Položaj skrola na kojem je labirint centriran na ekranu (kraj leta). */
function krajLeta() {
  const p = $('pozornica');
  const vrh = p.getBoundingClientRect().top + window.scrollY;
  return Math.max(1, vrh - Math.max(16, (window.innerHeight - p.offsetHeight) / 2));
}

function azurirajLet() {
  const hero = $('heroHeks');
  const zeton = $('zeton');
  const letac = $('letac');
  if (manjeAnimacija.matches) {
    hero.classList.remove('odletio');
    zeton.classList.add('vidljiv');
    letac.hidden = true;
    return;
  }
  const kraj = krajLeta();
  const pocetak = kraj * 0.12;
  const k = Math.min(1, Math.max(0, (window.scrollY - pocetak) / (kraj - pocetak)));
  hero.classList.toggle('odletio', k > 0);
  zeton.classList.toggle('vidljiv', k >= 1);
  letac.hidden = !(k > 0 && k < 1);
  if (letac.hidden) return;

  const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // ease-in-out
  const a = hero.getBoundingClientRect();
  const b = zeton.getBoundingClientRect();
  const w = a.width + (b.width - a.width) * e;
  const h = a.height + (b.height - a.height) * e;
  const x = a.left + (b.left - a.left) * e;
  const y = a.top + (b.top - a.top) * e;
  letac.style.width = w + 'px';
  letac.style.height = h + 'px';
  letac.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${e * 360}deg)`;
}

pokreni();
