// Andrei's phone: texts and calls. Charles calls when there is work and texts the details; the
// Glide driver app sends push notifications, the last of which fires him. A new text slides the
// phone up for a few seconds; a call keeps it up, with a timer, while its lines play as
// subtitles. T holds the phone up to read the thread.
import { say } from './dialogue.js';

export const CONTACTS = {
  CHARLES: { name: 'Charles', tag: 'Tow & Salvage', colour: '#ffb02e' },
  GLIDE: { name: 'Glide Driver', tag: 'App notification', colour: '#13c6c6' },
};
export const PHONE = { showText: 7, keep: 12 };

export function createPhone() {
  return { texts: [], unread: 0, call: null, raisedAt: -99, open: false };
}

export function receiveText(phone, from, body, time) {
  phone.texts.push({ from, body, time });
  while (phone.texts.length > PHONE.keep) phone.texts.shift();
  phone.unread++;
  phone.raisedAt = time;
}

// A call: the phone rings, then the lines play; the call ends when they have all been said.
export function startCall(phone, dialogue, from, lines, time) {
  const length = lines.reduce((s, [, text]) => s + 1.4 + text.split(' ').length * 0.32, 0) + 1.2;
  phone.call = { from, start: time, end: time + length };
  say(dialogue, [[from, '(calling...)'], ...lines]);
}

export function stepPhone(phone, input, time) {
  if (phone.call && time > phone.call.end) phone.call = null;
  if (input.tapped('phone')) phone.open = !phone.open;
  if (phone.open) phone.unread = 0;
}

// What the phone screen shows: a call, or the latest texts while it is raised or open.
export function phoneView(phone, time) {
  if (phone.call) return { mode: 'call', from: phone.call.from, seconds: Math.max(0, time - phone.call.start - 1.4) };
  if (phone.open || time - phone.raisedAt < PHONE.showText) return { mode: 'texts', texts: phone.texts.slice(-3), unread: phone.unread };
  return { mode: 'hidden', unread: phone.unread };
}
