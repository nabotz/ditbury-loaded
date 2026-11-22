// Speaker portraits for the dialogue box, painted on a canvas from the cast's own looks
// (actors/cast-looks.js): Andrei's curls and stubble, Charles's orange tow-yard cap and grey beard,
// Preston's silver swoop and fleece vest, a DPD cap, MADDOX SECURE's shades, Air One's pilot
// helmet. Machines get an icon instead of a face (a DitburyOS drone's eye, a robotaxi's nose), and
// radio hosts a studio microphone in the station's colour. The mouth opens and closes while
// they talk.
import { ANDREI_LOOK, CHARLES_LOOK, MADDOX_LOOK, GUARD_LOOK, COP_LOOK } from '../actors/cast-looks.js';

const S = 96;

// who → how to paint them: a person (look + extras) or an icon
const CAST = {
  ANDREI: { look: ANDREI_LOOK, hair: 'curls', stubble: true },
  CHARLES: { look: CHARLES_LOOK, hair: 'cap', beard: '#b9b9b9' },
  PRESTON: { look: MADDOX_LOOK, hair: 'swoop', smirk: true },
  'MADDOX SECURE': { look: GUARD_LOOK, hair: 'buzz', shades: true },
  DPD: { look: COP_LOOK, hair: 'cap', badge: true },
  'AIR ONE': { look: COP_LOOK, hair: 'helmet' },
  PASSENGER: { look: { skin: '#e6b48f', hair: '#6b4423', top: '#7a5cc7', under: '#f0f0e0' }, hair: 'bob' },
  OWNER: { look: { skin: '#b97a52', hair: '#121212', top: '#2fb38e', under: '#f4f4f4' }, hair: 'short' },
  'RADIO DITBURY': { icon: 'mic', label: 'NEWS' },
  DITBURYOS: { icon: 'drone' },
  GHOST: { icon: 'car', paint: '#e9edf2' },
  GLIDE: { icon: 'car', paint: '#13c6c6' },
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function ellipse(g, x, y, rx, ry, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function backdrop(g, colour) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, shade(colour, 0.55));
  grad.addColorStop(1, '#0b0e16');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 6; i++) g.fillRect(0, i * 16 + 4, S, 6);
}

function shoulders(g, look, who) {
  g.fillStyle = look.top;
  g.beginPath();
  g.moveTo(4, S);
  g.quadraticCurveTo(8, 72, 30, 70);
  g.lineTo(66, 70);
  g.quadraticCurveTo(88, 72, 92, S);
  g.fill();
  // the shirt in the collar's V, and a fleece vest or a badge on top
  g.fillStyle = look.under ?? look.top;
  g.beginPath();
  g.moveTo(38, 70); g.lineTo(48, 88); g.lineTo(58, 70);
  g.fill();
  if (who.badge) ellipse(g, 66, 84, 4, 5, '#ffd23f');
  if (look.vest) {
    g.fillStyle = '#5c6f8a';
    g.fillRect(14, 78, 18, 18);
    g.fillRect(64, 78, 18, 18);
  }
}

function hair(g, look, who) {
  const h = look.hair;
  switch (who.hair) {
    case 'curls':
      for (const [x, y, r] of [[34, 30, 8], [42, 24, 9], [52, 23, 9], [61, 29, 8], [31, 39, 6], [65, 38, 6], [47, 28, 8]]) ellipse(g, x, y, r, r, h);
      break;
    case 'swoop':
      g.fillStyle = h;
      g.beginPath();
      g.moveTo(30, 44); g.quadraticCurveTo(26, 18, 50, 18); g.quadraticCurveTo(72, 17, 70, 34);
      g.quadraticCurveTo(58, 26, 44, 30); g.quadraticCurveTo(34, 33, 30, 44);
      g.fill();
      break;
    case 'buzz':
      g.fillStyle = h;
      g.beginPath();
      g.ellipse(48, 34, 17, 12, 0, Math.PI, 0);
      g.fill();
      break;
    case 'bob':
      ellipse(g, 48, 34, 21, 16, h);
      g.fillRect(27, 34, 9, 24);
      g.fillRect(60, 34, 9, 24);
      break;
    case 'cap': {
      const cap = look.cap ?? '#14213d';
      g.fillStyle = h;
      g.fillRect(30, 38, 4, 12);
      g.fillRect(62, 38, 4, 12);
      g.fillStyle = cap;
      g.beginPath();
      g.ellipse(48, 33, 19, 13, 0, Math.PI, 0);
      g.fill();
      g.fillRect(29, 31, 38, 6);
      g.fillStyle = shade(cap, 0.7);
      g.fillRect(40, 34, 30, 5); // the brim, tipped to one side
      if (who.badge) ellipse(g, 48, 26, 3, 3.5, '#ffd23f');
      break;
    }
    case 'helmet':
      ellipse(g, 48, 36, 22, 21, '#e9edf2');
      g.fillStyle = '#1b2f5e';
      g.fillRect(27, 30, 42, 5);
      g.fillStyle = 'rgba(20,30,50,0.85)';
      g.fillRect(32, 38, 32, 11); // the visor down
      g.strokeStyle = '#222';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(30, 50); g.quadraticCurveTo(32, 62, 44, 62); // the mic boom
      g.stroke();
      ellipse(g, 45, 62, 3, 2.5, '#222');
      break;
    default:
      g.fillStyle = h;
      g.beginPath();
      g.ellipse(48, 32, 18, 11, 0, Math.PI, 0);
      g.fill();
  }
}

function face(g, look, who, open) {
  ellipse(g, 48, 66, 8, 8, shade(look.skin, 0.8)); // neck
  ellipse(g, 30, 46, 3, 5, shade(look.skin, 0.9));
  ellipse(g, 66, 46, 3, 5, shade(look.skin, 0.9));
  ellipse(g, 48, 45, 17, 21, look.skin);
  if (who.beard) {
    g.fillStyle = who.beard;
    g.beginPath();
    g.moveTo(32, 48); g.quadraticCurveTo(34, 68, 48, 67); g.quadraticCurveTo(62, 68, 64, 48); g.quadraticCurveTo(48, 58, 32, 48);
    g.fill();
  }
  if (who.stubble) {
    g.fillStyle = 'rgba(40,25,15,0.35)';
    g.beginPath();
    g.moveTo(33, 50); g.quadraticCurveTo(35, 66, 48, 66); g.quadraticCurveTo(61, 66, 63, 50); g.quadraticCurveTo(48, 58, 33, 50);
    g.fill();
  }
  if (who.hair !== 'helmet') {
    if (who.shades) {
      g.fillStyle = '#0b0b0b';
      g.fillRect(34, 40, 12, 7);
      g.fillRect(50, 40, 12, 7);
      g.fillRect(45, 42, 6, 2);
    } else {
      ellipse(g, 41, 44, 3.2, 2.4, '#fff');
      ellipse(g, 55, 44, 3.2, 2.4, '#fff');
      ellipse(g, 41.6, 44.2, 1.8, 1.9, '#1d1612');
      ellipse(g, 55.6, 44.2, 1.8, 1.9, '#1d1612');
    }
    g.strokeStyle = shade(look.hair, 0.9);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(36, 38); g.lineTo(45, who.smirk ? 37 : 38.5);
    g.moveTo(51, who.smirk ? 36 : 38.5); g.lineTo(60, 38);
    g.stroke();
  }
  g.strokeStyle = shade(look.skin, 0.7);
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(48, 46); g.lineTo(46, 52); g.lineTo(49, 53);
  g.stroke();
  // the mouth: a line, a smirk, or open mid-word
  if (open) ellipse(g, 48, 58.5, 4.5, 3, '#3a1414');
  else {
    g.strokeStyle = '#5a2a22';
    g.lineWidth = 2;
    g.beginPath();
    if (who.smirk) { g.moveTo(42, 57); g.quadraticCurveTo(50, 61, 56, 55); } else { g.moveTo(43, 58); g.quadraticCurveTo(48, 60, 53, 58); }
    g.stroke();
  }
}

function icon(g, who, colour, open) {
  if (who.icon === 'drone') {
    g.strokeStyle = '#c9ced6';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(16, 30); g.lineTo(80, 66); g.moveTo(80, 30); g.lineTo(16, 66);
    g.stroke();
    for (const [x, y] of [[16, 30], [80, 30], [16, 66], [80, 66]]) ellipse(g, x, y, 12, 3, 'rgba(220,230,240,0.55)');
    ellipse(g, 48, 48, 18, 14, '#1a1d24');
    ellipse(g, 48, 49, 10, 10, open ? '#ff4fd8' : '#b52c97');
    ellipse(g, 48, 49, 4, 4, '#fff');
    return;
  }
  if (who.icon === 'car') {
    g.fillStyle = who.paint;
    g.beginPath();
    g.moveTo(10, 78); g.lineTo(14, 52); g.quadraticCurveTo(48, 40, 82, 52); g.lineTo(86, 78);
    g.fill();
    g.fillStyle = '#0d1117';
    g.fillRect(22, 52, 52, 12);
    ellipse(g, 22, 70, 7, 4, open ? '#fffbd0' : '#d8d2a0');
    ellipse(g, 74, 70, 7, 4, open ? '#fffbd0' : '#d8d2a0');
    g.fillStyle = colour;
    g.fillRect(36, 40, 24, 6); // the roof light
    return;
  }
  // a studio microphone in the station's colour, ON AIR above it
  g.fillStyle = colour;
  g.fillRect(30, 8, 36, 12);
  g.fillStyle = '#10141c';
  g.font = 'bold 9px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText(who.label ?? 'ON AIR', 48, 17);
  ellipse(g, 48, 44, 14, 18, '#2a2f38');
  g.strokeStyle = open ? colour : '#6c7a88';
  g.lineWidth = 2;
  for (let y = 32; y <= 56; y += 6) { g.beginPath(); g.moveTo(36, y); g.lineTo(60, y); g.stroke(); }
  g.fillStyle = '#6c7a88';
  g.fillRect(45, 62, 6, 20);
  g.fillRect(32, 82, 32, 5);
}

// Paints `who` into a 96 x 96 context, mouth open or shut. Unknown speakers (radio hosts, ads)
// get the microphone in `colour`.
export function drawPortrait(g, who, colour, open) {
  const c = CAST[who] ?? { icon: 'mic' };
  g.save();
  g.clearRect(0, 0, S, S);
  backdrop(g, colour);
  if (c.icon) icon(g, c, colour, open);
  else {
    shoulders(g, c.look, c);
    face(g, c.look, c, open);
    hair(g, c.look, c);
  }
  g.restore();
}

export const PORTRAIT_SIZE = S;
