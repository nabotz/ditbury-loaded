// The radio in every car, bike and boat: three stations on air around the clock whether Andrei
// listens or not, so tuning in lands mid-song like a real broadcast. Each station runs a fixed
// order (a host link, a song, an ad, a song, another link...) on the game clock; Q in a vehicle
// steps to the next station and then to OFF. Songs are decoded from their files and start where
// the broadcast has got to; links and ads are the
// host's words as subtitles, with the station's jingle under them. What is on air is a pure
// function of the clock, so a screenshot shows the same song every time.
import { STATIONS, LINK_SECONDS } from './stations.js';
import { tone } from '../audio/sound-engine.js';

// link, song, ad, song, link, song, ad, link: three songs, three links and two ads an hour
function runningOrder(st) {
  const [l0, l1, l2] = st.links;
  const [a0, a1] = st.ads;
  const [s0, s1, s2] = st.songs.map((s) => ({ kind: 'song', ...s }));
  const link = (text) => ({ kind: 'link', text, seconds: LINK_SECONDS });
  const ad = (text) => ({ kind: 'ad', text, seconds: LINK_SECONDS });
  return [link(l0), s0, ad(a0), s1, link(l1), s2, ad(a1), link(l2)];
}

const ORDERS = STATIONS.map(runningOrder);
const LENGTHS = ORDERS.map((o) => o.reduce((sum, seg) => sum + seg.seconds, 0));

// What station `i` is playing at game time `time`, and how far into it.
export function onAir(i, time) {
  let t = (time + i * 137) % LENGTHS[i];
  for (let k = 0; k < ORDERS[i].length; k++) {
    const seg = ORDERS[i][k];
    if (t < seg.seconds) return { seg, index: k, offset: t, left: seg.seconds - t };
    t -= seg.seconds;
  }
  return { seg: ORDERS[i][0], index: 0, offset: 0, left: ORDERS[i][0].seconds };
}

export function createRadio() {
  return { station: 0, playing: null, source: null, gain: null, started: null, jingleFor: null };
}

const inVehicle = (state) => state.phase === 'play' && (state.player.mode === 'car' || state.player.mode === 'passenger');

// Q in a vehicle: the next station, then OFF, then the first again.
export function tuneNext(radio) {
  radio.station = radio.station === null ? 0 : radio.station + 1 < STATIONS.length ? radio.station + 1 : null;
}

// What the HUD's radio panel and the subtitle show; null on foot or with the radio off.
export function radioView(radio, state) {
  if (!inVehicle(state) || radio.station === null) return null;
  const st = STATIONS[radio.station];
  const { seg, left } = onAir(radio.station, state.time);
  const now = seg.kind === 'song' ? { title: `"${seg.title}"`, artist: seg.artist } : { title: seg.kind === 'ad' ? 'AD BREAK' : `${st.host} ON THE MIC`, artist: '' };
  return {
    name: st.name, genre: st.genre, host: st.host, colour: st.colour, kind: seg.kind, now, left: Math.ceil(left),
    line: seg.kind === 'song' ? null : {
      who: seg.kind === 'ad' ? `${st.name} AD` : st.host, colour: st.colour, text: seg.text,
      role: seg.kind === 'ad' ? `PAID FOR · ${st.genre.toUpperCase()}` : `HOST · ${st.name}`, radio: st.id,
    },
  };
}

function stopSong(radio) {
  radio.source?.stop();
  radio.source = null;
  radio.playing = null;
}

// Fetch and decode the song, then start it where the broadcast has got to by now (the clock ran
// on while it loaded). Only the song on air is kept decoded.
async function playSong(sound, radio, key, song, from, state) {
  const buffer = await fetch(song.file).then((r) => r.arrayBuffer()).then((b) => sound.ctx.decodeAudioData(b)).catch(() => null);
  if (!buffer || radio.playing !== key) return; // tuned away while it loaded
  const src = sound.ctx.createBufferSource();
  src.buffer = buffer;
  if (!radio.gain) {
    radio.gain = sound.ctx.createGain();
    radio.gain.connect(sound.buses.radio);
  }
  src.connect(radio.gain);
  const offset = Math.max(0, Math.min(buffer.duration - 0.5, state.time - from));
  src.start(0, offset);
  radio.source = src;
  radio.started = { at: sound.ctx.currentTime, offset };
}

// Per frame: the song on air, quieter under story dialogue, and the station's jingle at the
// top of a link or an ad.
export function updateRadio(sound, radio, state, talking) {
  const on = inVehicle(state) && radio.station !== null && sound.ready();
  const air = on ? onAir(radio.station, state.time) : null;
  const song = air?.seg.kind === 'song' ? air.seg : null;
  const key = air ? `${radio.station}:${air.index}` : null;
  if (!song) {
    if (radio.playing) stopSong(radio);
  } else if (radio.playing !== key) {
    stopSong(radio);
    radio.playing = key;
    playSong(sound, radio, key, song, state.time - air.offset, state);
  }
  if (radio.gain) radio.gain.gain.setTargetAtTime(talking ? 0.35 : 1, sound.ctx.currentTime, 0.2);
  if (air && !song && radio.jingleFor !== key) {
    radio.jingleFor = key;
    [523, 659, 784].forEach((f, i) => tone(sound, 'radio', { type: 'triangle', f0: f * (1 + radio.station * 0.12), at: i * 0.12, decay: 0.3, gain: 0.18 }));
  }
}
