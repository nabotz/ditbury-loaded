// The heads-up display, sized to stay legible when the screen is shrunk: wanted stars with the
// police response in words and its unit list, cash, the clock, the current objective, the event feed, the radar with
// health and armour, the district name, the speedometer of whatever Andrei is driving, on foot the
// weapon panel with its crosshair, subtitles with the speaker's name, the phone and job cards,
// the STREET REP bar with the side activities' tally and panel, a shop counter's menu, and in a
// vehicle the radio panel (station, song, artist).
import { createMinimap } from './minimap.js';
import { createNotificationFeed } from './notifications.js';
import { createDistrictBanner } from './district-banner.js';
import { createWeaponHud } from './weapon-hud.js';
import { createPhoneScreen } from './phone-screen.js';
import { createMissionCard } from './mission-card.js';
import { createInteractPrompt } from './interact-prompt.js';
import { createResponseList } from './police-response.js';
import { createActivityPanel } from './activity-panel.js';
import { createShopMenu } from './shop-menu.js';
import { createRadioPanel } from './radio-panel.js';
import { kmh } from '../vehicles/car-catalog.js';

const HUD_HTML = `
<div class="hud-status">
  <div class="hud-stars" id="hud-stars"></div>
  <div class="hud-response" id="hud-response"></div>
  <div class="hud-money" id="hud-money"></div>
  <div class="hud-clock" id="hud-clock"></div>
</div>
<div class="hud-objective" id="hud-objective"><div class="obj-head"><div class="obj-title"></div><div class="obj-meta"></div></div><div class="obj-text"></div></div>
<div class="hud-feed" id="hud-feed"></div>
<div class="hud-radar">
  <div class="hud-district" id="hud-district"></div>
  <canvas id="hud-minimap" width="250" height="250"></canvas>
  <div class="hud-bars"><div class="bar bar-health"><i></i></div><div class="bar bar-armor"><i></i></div></div>
</div>
<div class="hud-vehicle" id="hud-vehicle"><div class="veh-speed"><b>0</b><span>KM/H</span></div><div class="veh-name"></div><div class="bar bar-damage"><i></i></div></div>
<div class="hud-banner" id="hud-banner"><div class="banner-name"></div><div class="banner-tag"></div></div>
<div class="hud-subtitle" id="hud-subtitle"><b class="sub-who"></b><span class="sub-text"></span></div>`;

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

// Where a job sits in the story, beside its title: "JOB 4/8", and in a job one pip per stage,
// lit up to the stage Andrei is on.
function storyProgress(progress) {
  if (!progress) return '';
  const pips = progress.stages
    ? `<span class="obj-pips">${Array.from({ length: progress.stages }, (_, i) => `<i class="${i < progress.stage ? 'on' : ''}"></i>`).join('')}</span>`
    : '';
  return `JOB ${progress.job}/${progress.of}${pips}`;
}

export function createHud(root, cityMap) {
  root.innerHTML = HUD_HTML;
  root.classList.add('hud');
  const $ = (id) => root.querySelector(id);
  const el = {
    stars: $('#hud-stars'), response: $('#hud-response'), money: $('#hud-money'), clock: $('#hud-clock'),
    objTitle: $('.obj-title'), objMeta: $('.obj-meta'), objText: $('.obj-text'), objective: $('#hud-objective'), district: $('#hud-district'),
    health: $('.bar-health i'), armor: $('.bar-armor i'), vehicle: $('#hud-vehicle'), speed: $('.veh-speed b'),
    carName: $('.veh-name'), damage: $('.bar-damage i'), subtitle: $('#hud-subtitle'),
    subWho: $('.sub-who'), subText: $('.sub-text'),
  };
  for (let i = 0; i < 5; i++) el.stars.insertAdjacentHTML('beforeend', '<span class="star">★</span>');
  const starEls = [...el.stars.children];
  const minimap = createMinimap($('#hud-minimap'), cityMap);
  const feed = createNotificationFeed($('#hud-feed'));
  const banner = createDistrictBanner($('#hud-banner'));
  const weapon = createWeaponHud(root);
  const phone = createPhoneScreen(root);
  const card = createMissionCard(root);
  const prompt = createInteractPrompt(root);
  const units = createResponseList(root.querySelector('.hud-status'));
  const activity = createActivityPanel(root.querySelector('.hud-status'), root);
  const shop = createShopMenu(root);
  const radio = createRadioPanel(root);
  const last = {};
  const set = (key, node, value, prop = 'textContent') => {
    if (last[key] === value) return;
    last[key] = value;
    node[prop] = value;
  };

  return {
    feed,
    banner,
    minimap,
    show(visible) { root.style.display = visible ? '' : 'none'; },
    // view: { state, wanted: {stars, response, flashing}, objective: {title, text}, subtitle, radar }
    update(view) {
      const { state } = view;
      const p = state.player;
      const w = view.wanted;
      starEls.forEach((s, i) => s.classList.toggle('on', i < w.stars));
      set('flash', el.stars, w.flashing ? 'hud-stars flashing' : 'hud-stars', 'className');
      set('response', el.response, w.response);
      set('money', el.money, `$${Math.floor(state.money).toLocaleString('en-US')}`);
      const h = Math.floor(state.hour);
      const m = Math.floor((state.hour - h) * 60);
      const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      set('clock', el.clock, `${DAYS[Math.floor(state.time / 1440 + 4) % 7]} ${hhmm}`);
      set('objTitle', el.objTitle, view.objective.title);
      set('objMeta', el.objMeta, storyProgress(view.objective.progress), 'innerHTML');
      set('objText', el.objText, view.objective.text);
      const d = banner.update(p.x, p.z, state.time);
      set('district', el.district, d.name.toUpperCase());
      set('health', el.health.style, `${Math.max(0, p.health)}%`, 'width');
      set('armor', el.armor.style, `${Math.max(0, p.armor)}%`, 'width');
      const car = p.mode === 'car' || p.mode === 'passenger' ? p.car : null;
      set('vehicle', el.vehicle.style, car ? '1' : '0', 'opacity');
      if (car) {
        set('speed', el.speed, String(kmh(car.forward)));
        set('carName', el.carName, view.vehicleLine);
        set('damage', el.damage.style, `${Math.round(car.health)}%`, 'width');
      }
      // subtitle: { who, colour, text }, the speaker's name in their colour
      const sub = view.subtitle;
      set('subWho', el.subWho, sub?.who ? `${sub.who}: ` : '');
      set('subColour', el.subWho.style, sub?.colour ?? '#fff', 'color');
      set('subText', el.subText, sub?.text ?? '');
      set('subtitleShow', el.subtitle.style, sub ? '1' : '0', 'opacity');
      feed.update(state.time);
      minimap.draw(view.radar);
      weapon.update(view.weapon);
      phone.update(view.phone, hhmm);
      units.update(view.response, view.phone.mode !== 'hidden');
      card.update(view.card, state);
      prompt.update(view.prompt);
      activity.update(view.activity, view.phone.mode !== 'hidden');
      shop.update(view.activity.shop);
      radio.update(view.radio, !!car, view.phone.mode !== 'hidden', state.time);
    },
  };
}
