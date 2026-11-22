// The phone on screen, right-hand side: a call with the caller's name, business and a running
// timer, or the message thread with the newest texts from Charles and the Glide driver app; held
// up (T), it also lists Charles's favours on their number keys, each READY or counting down.
import { CONTACTS } from '../story/phone.js';

export function createPhoneScreen(root) {
  const el = document.createElement('div');
  el.className = 'phone';
  el.innerHTML = '<div class="phone-top"><span>DITCELL 5G</span><span class="phone-clock"></span></div><div class="phone-body"></div><div class="phone-hint">T: phone</div>';
  root.appendChild(el);
  const body = el.querySelector('.phone-body');
  const clock = el.querySelector('.phone-clock');
  let lastKey = '';
  return {
    // view: phoneView() from story/phone.js, plus the clock text
    update(view, clockText) {
      el.classList.toggle('show', view.mode !== 'hidden');
      clock.textContent = clockText;
      if (view.mode === 'hidden') return; // keep the last screen while the phone slides away
      const key = view.mode === 'call' ? `call:${view.from}:${Math.floor(view.seconds)}` : `texts:${view.texts.map((t) => t.time).join(',')}|${(view.favours ?? []).map((f) => f.state).join(',')}`;
      if (key === lastKey) return;
      lastKey = key;
      body.replaceChildren();
      if (view.mode === 'call') {
        const c = CONTACTS[view.from];
        const s = Math.floor(view.seconds);
        body.append(
          node('div', 'call-avatar', c.name[0], c.colour),
          node('div', 'call-name', c.name.toUpperCase()),
          node('div', 'call-tag', c.tag),
          node('div', 'call-time', view.seconds > 0 ? `ON CALL ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'CALLING...'),
        );
      } else if (view.mode === 'texts') {
        body.append(node('div', 'phone-title', 'MESSAGES'));
        for (const t of view.texts) {
          const c = CONTACTS[t.from];
          const bubble = node('div', 'text-bubble');
          bubble.append(node('b', '', c.name, c.colour), node('span', '', t.body));
          body.append(bubble);
        }
        if (view.favours) {
          body.append(node('div', 'phone-title favours-title', "CHARLES'S FAVOURS"));
          for (const f of view.favours) {
            const row = node('div', `favour ${f.state === 'READY' ? 'ready' : ''}`);
            row.append(node('i', '', String(f.key)), node('b', '', f.name), node('em', '', f.state === 'READY' && f.price ? `$${f.price}` : f.state), node('span', '', f.line));
            body.append(row);
          }
        }
      }
    },
  };
}

function node(tag, cls, text = '', colour = null) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.textContent = text;
  if (colour) n.style[tag === 'b' ? 'color' : 'background'] = colour;
  return n;
}
