// The dialogue box at the bottom of the screen: whoever is talking, with their portrait (the mouth
// moving while the line lasts), their name in their colour, who they are ("CHARLES · TOW & SALVAGE
// · PARTNER"), ON THE PHONE (HANDS-FREE CALL at the wheel) when the line comes down Andrei's phone,
// and the line itself. Story
// lines, phone calls, loudspeakers, passengers and the radio's hosts all speak through it.
import { drawPortrait, PORTRAIT_SIZE } from './portraits.js';

const HTML = `<canvas class="dlg-face" width="${PORTRAIT_SIZE}" height="${PORTRAIT_SIZE}"></canvas>
<div class="dlg-body"><div class="dlg-head"><b class="dlg-who"></b><span class="dlg-role"></span><em class="dlg-phone">ON THE PHONE</em></div><div class="dlg-text"></div></div>`;

export function createDialogueBox(root) {
  const el = document.createElement('div');
  el.className = 'hud-subtitle';
  el.id = 'hud-subtitle';
  el.innerHTML = HTML;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);
  const face = q('.dlg-face').getContext('2d');
  const parts = { who: q('.dlg-who'), role: q('.dlg-role'), phone: q('.dlg-phone'), text: q('.dlg-text') };
  const last = {};
  const set = (key, node, value, prop = 'textContent') => {
    if (last[key] === value) return;
    last[key] = value;
    if (prop === 'style.color') node.style.color = value;
    else if (prop === 'style.display') node.style.display = value;
    else node[prop] = value;
  };
  return {
    // line: { who, colour, role, text, phone } or null; `time` moves the mouth
    update(line, time) {
      set('show', el.style, line ? '1' : '0', 'opacity');
      if (!line) return;
      set('who', parts.who, line.who);
      set('colour', parts.who, line.colour, 'style.color');
      set('role', parts.role, line.role ?? '');
      set('phone', parts.phone, line.phone ? '' : 'none', 'style.display');
      set('phoneText', parts.phone, line.phone ?? '');
      set('text', parts.text, line.text);
      // the mouth: open and shut about seven times a second, shut between lines
      const open = line.talking !== false && Math.floor(time * 7) % 2 === 0;
      const key = `${line.who}|${line.colour}|${open}`;
      if (last.face !== key) {
        last.face = key;
        drawPortrait(face, line.who, line.colour, open);
      }
    },
  };
}
