// Generates login/resources/img/auditorium.svg: an original illustration of a cinema seen from the back row
// (glowing screen, projector beam over the audience, rows of seats). Deterministic: re-run to regenerate.
//   node build-background.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 1920, H = 1080;
const CX = 1290;                                   // scene is right of centre so the sign-in card sits in the dark on the left
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const parts = [];
const add = (s) => parts.push(s);

add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`);
add(`<defs>
  <radialGradient id="glow" cx="${CX}" cy="300" r="900" gradientUnits="userSpaceOnUse" gradientTransform="translate(${CX} 300) scale(1 .55) translate(-${CX} -300)">
    <stop offset="0" stop-color="#f4ead9" stop-opacity=".30"/><stop offset=".45" stop-color="#d9c9b0" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff4e2" stop-opacity=".03"/><stop offset="1" stop-color="#fff4e2" stop-opacity=".30"/>
  </linearGradient>
  <linearGradient id="screen" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0d1626"/><stop offset=".45" stop-color="#2b3550"/><stop offset=".78" stop-color="#e08a45"/><stop offset="1" stop-color="#f3c27a"/>
  </linearGradient>
  <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3d6"/><stop offset=".35" stop-color="#ffd08a" stop-opacity=".8"/><stop offset="1" stop-color="#ff9a4d" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx="${CX}" cy="470" r="1100" gradientUnits="userSpaceOnUse">
    <stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/>
  </radialGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>`);
add(`<rect width="${W}" height="${H}" fill="#08080a"/>`);
add(`<rect width="${W}" height="${H}" fill="url(#glow)"/>`);

// projector beam: narrow at the booth (top of frame, behind the viewer), opening onto the screen
const SX = CX - 400, SY = 150, SW = 800, SH = 290;
add(`<polygon points="${CX - 38},-10 ${CX + 38},-10 ${SX + SW},${SY} ${SX + SW},${SY + SH} ${SX},${SY + SH} ${SX},${SY}" fill="url(#beam)" filter="url(#soft)"/>`);
// screen with a soft bloom, showing a dusk landscape still
add(`<rect x="${SX - 20}" y="${SY - 20}" width="${SW + 40}" height="${SH + 40}" fill="#f2c890" opacity=".22" filter="url(#soft)"/>`);
add(`<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#screen)"/>`);
add(`<circle cx="${CX + 120}" cy="${SY + SH * 0.74}" r="150" fill="url(#sun)"/>`);
add(`<path d="M${SX} ${SY + SH} V${SY + SH * 0.80} l90 -34 l70 22 l95 -60 l80 40 l110 -28 l100 48 l90 -36 l95 30 l70 -18 V${SY + SH}Z" fill="#0a0b12"/>`);
add(`<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>`);
// dust motes in the beam
for (let i = 0; i < 70; i++) {
    const t = rnd(), y = -10 + t * (SY + SH + 10), half = 38 + t * 380;
    add(`<circle cx="${(CX + (rnd() * 2 - 1) * half).toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.7 + rnd() * 1.8).toFixed(1)}" fill="#fff4e2" opacity="${(0.12 + rnd() * 0.35).toFixed(2)}"/>`);
}

// seats: far rows are small and lit by the screen, near rows are large and almost black
const ROWS = 9;
for (let i = 0; i < ROWS; i++) {
    const s = 0.42 + i * 0.2;                         // perspective scale
    const base = 545 + Math.pow(i, 1.55) * 60 + i * 8; // row baseline
    const sw = 150 * s, sh = 128 * s;
    const aisle = sw * 0.9;
    const lit = Math.max(0.03, 0.22 - i * 0.026);      // rim light fades towards the viewer
    const n = Math.ceil((W - aisle / 2) / sw) + 1;
    for (const side of [-1, 1]) {
        for (let k = 0; k < n; k++) {
            const cx = CX + side * (aisle / 2 + sw / 2 + k * sw);
            const top = base - sh;
            // person (head + shoulders) in roughly half the seats, darker than the seat so it reads as a silhouette
            if (rnd() < 0.5 && i < ROWS - 1) {
                const hr = sw * 0.17, hy = top - hr * 0.55 + rnd() * hr * 0.3, dx = (rnd() - 0.5) * sw * 0.12;
                add(`<path d="M${(cx - sw * 0.34 + dx).toFixed(1)} ${(top + sh * 0.18).toFixed(1)} q${(sw * 0.04).toFixed(1)} ${(-sw * 0.2).toFixed(1)} ${(sw * 0.3).toFixed(1)} ${(-sw * 0.22).toFixed(1)} q${(sw * 0.3).toFixed(1)} ${(sw * 0.02).toFixed(1)} ${(sw * 0.34).toFixed(1)} ${(sw * 0.22).toFixed(1)}z" fill="#030304"/>`);
                add(`<circle cx="${(cx + dx).toFixed(1)}" cy="${hy.toFixed(1)}" r="${hr.toFixed(1)}" fill="#030304"/>`);
            }
            add(`<rect x="${(cx - sw * 0.43).toFixed(1)}" y="${top.toFixed(1)}" width="${(sw * 0.86).toFixed(1)}" height="${sh.toFixed(1)}" rx="${(sw * 0.1).toFixed(1)}" fill="#0c0c0f"/>`);
            add(`<path d="M${(cx - sw * 0.43).toFixed(1)} ${(top + sw * 0.1).toFixed(1)} q0 ${(-sw * 0.1).toFixed(1)} ${(sw * 0.1).toFixed(1)} ${(-sw * 0.1).toFixed(1)} h${(sw * 0.66).toFixed(1)} q${(sw * 0.1).toFixed(1)} 0 ${(sw * 0.1).toFixed(1)} ${(sw * 0.1).toFixed(1)}" fill="none" stroke="#fff1de" stroke-opacity="${lit.toFixed(3)}" stroke-width="${Math.max(1, 2 * s).toFixed(1)}"/>`);
        }
    }
    add(`<rect x="0" y="${base.toFixed(1)}" width="${W}" height="${(40 + i * 30).toFixed(1)}" fill="#050507"/>`);
}
add(`<rect width="${W}" height="${H}" fill="url(#floor)"/>`);
add(`<rect width="${W}" height="${H}" fill="url(#vig)"/>`);
add('</svg>');

const out = join(dirname(fileURLToPath(import.meta.url)), 'login/resources/img/auditorium.svg');
writeFileSync(out, parts.join('\n'));
console.log('wrote', out, (parts.join('').length / 1024).toFixed(0) + ' KB');
