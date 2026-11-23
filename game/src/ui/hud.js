// The heads-up display, sized to stay legible when the screen is shrunk. Top left: the job box
// (JOB 4/8 · GHOST CAR, the countdown, the goal, a STAGE bar and the NEXT line), the driving combo
// under it, then the event feed. Top right: the wanted stars with the response and the heat line
// (IN SIGHT / SEARCHING), cash and clock, the weapon slot bar, the STREET REP bar with the
// activities' tally, and the DPD + DitburyOS unit list or a side activity's panel. Bottom left:
// the district, the radar with the GPS line and the distance by road, health and armour. Bottom
// right: the radio panel over the car panel (speed, gear, condition, tyres), or on foot the weapon
// panel with its crosshair. Bottom centre: the dialogue box with the speaker's portrait. And the
// WANTED banner, the phone, job cards, key prompts and shop menus.
import { createMinimap } from './minimap.js';
import { createNotificationFeed } from './notifications.js';
import { createDistrictBanner } from './district-banner.js';
import { createWeaponHud } from './weapon-hud.js';
import { createWeaponSlots } from './weapon-slots.js';
import { createVehiclePanel } from './vehicle-panel.js';
import { createDialogueBox } from './dialogue-box.js';
import { createWantedBanner } from './wanted-banner.js';
import { createComboPopup } from './combo-popup.js';
import { createPhoneScreen } from './phone-screen.js';
import { createMissionCard } from './mission-card.js';
import { createInteractPrompt } from './interact-prompt.js';
import { createResponseList } from './police-response.js';
import { createActivityPanel } from './activity-panel.js';
import { createShopMenu } from './shop-menu.js';
import { createRadioPanel } from './radio-panel.js';
import { roadDistance } from './gps-route.js';

const HUD_HTML = `
<div class="hud-status">
  <div class="hud-stars" id="hud-stars"></div>
  <div class="hud-response" id="hud-response"></div>
  <div class="hud-heat" id="hud-heat"><b></b><span></span></div>
  <div class="hud-cashline"><div class="hud-money" id="hud-money"></div><div class="hud-clock" id="hud-clock"></div></div>
</div>
<div class="hud-left">
  <div class="hud-objective" id="hud-objective">
    <div class="obj-head"><div class="obj-title"></div><div class="obj-clock"></div></div>
    <div class="obj-text"></div>
    <div class="obj-stage"></div>
    <div class="obj-next"></div>
  </div>
  <div class="hud-units-slot"></div>
  <div class="hud-combo-slot"></div>
  <div class="hud-feed" id="hud-feed"></div>
</div>
<div class="hud-radar">
  <div class="hud-radar-head"><div class="hud-district" id="hud-district"></div><div class="hud-gps" id="hud-gps"></div></div>
  <canvas id="hud-minimap" width="250" height="250"></canvas>
  <div class="hud-bars"><div class="bar bar-health"><i></i></div><div class="bar bar-armor"><i></i></div></div>
</div>
<div class="hud-banner" id="hud-banner"><div class="banner-name"></div><div class="banner-tag"></div></div>`;

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

// The job box's head: "JOB 4/8 · GHOST CAR" in a job or on the way to the next one, else the title.
function jobTitle(o) {
  return o.progress ? `<em>JOB ${o.progress.job}/${o.progress.of}</em> · ${o.title}` : o.title;
}

// "STAGE 3/4" and a bar with one segment per stage, lit up to the stage Andrei is on.
function stageBar(progress) {
  if (!progress?.stages) return '';
  const segs = Array.from({ length: progress.stages }, (_, i) => `<i class="${i < progress.stage ? 'on' : ''}${i === progress.stage - 1 ? ' now' : ''}"></i>`).join('');
  return `<b>STAGE ${progress.stage}/${progress.stages}</b><span class="obj-segs">${segs}</span>`;
}

export function createHud(root, cityMap) {
  root.innerHTML = HUD_HTML;
  root.classList.add('hud');
  const $ = (id) => root.querySelector(id);
  const el = {
    stars: $('#hud-stars'), response: $('#hud-response'), heat: $('#hud-heat'), heatState: $('#hud-heat b'), heatText: $('#hud-heat span'),
    money: $('#hud-money'), clock: $('#hud-clock'),
    objTitle: $('.obj-title'), objClock: $('.obj-clock'), objText: $('.obj-text'), objStage: $('.obj-stage'), objNext: $('.obj-next'),
    district: $('#hud-district'), gps: $('#hud-gps'), health: $('.bar-health i'), armor: $('.bar-armor i'),
  };
  for (let i = 0; i < 5; i++) el.stars.insertAdjacentHTML('beforeend', '<span class="star">★</span>');
  const starEls = [...el.stars.children];
  const status = root.querySelector('.hud-status');
  const minimap = createMinimap($('#hud-minimap'), cityMap);
  const feed = createNotificationFeed($('#hud-feed'));
  const banner = createDistrictBanner($('#hud-banner'));
  const slots = createWeaponSlots(status);
  const activity = createActivityPanel(status, root);
  // the DPD's units sit under the job box, leaving the right of the screen to the road
  const units = createResponseList(root.querySelector('.hud-units-slot'));
  const combo = createComboPopup(root.querySelector('.hud-combo-slot'));
  const weapon = createWeaponHud(root);
  const vehicle = createVehiclePanel(root);
  const dialogue = createDialogueBox(root);
  const wanted = createWantedBanner(root);
  const phone = createPhoneScreen(root);
  const card = createMissionCard(root);
  const prompt = createInteractPrompt(root);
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
    // HUD SIZE in Settings: LARGE scales every panel up and keeps only the essentials (ui.css)
    setSize(size) { root.classList.toggle('hud-large', size === 'large'); },
    get size() { return root.classList.contains('hud-large') ? 'large' : 'normal'; },
    // view: buildHudView() in hud-view.js, plus radio and prompt from main.js
    update(view) {
      const { state } = view;
      const p = state.player;
      const w = view.wanted;
      starEls.forEach((s, i) => s.classList.toggle('on', i < w.stars));
      set('flash', el.stars, w.flashing ? 'hud-stars flashing' : 'hud-stars', 'className');
      set('response', el.response, w.response);
      const heat = view.heat;
      set('heatShow', el.heat.style, heat ? '' : 'none', 'display');
      set('heatClass', el.heat, `hud-heat${heat?.hot ? ' hot' : ''}`, 'className');
      set('heatState', el.heatState, heat?.state ?? '');
      set('heatText', el.heatText, heat?.text ?? '');
      set('money', el.money, `$${Math.floor(state.money).toLocaleString('en-US')}`);
      const h = Math.floor(state.hour);
      const m = Math.floor((state.hour - h) * 60);
      const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      set('clock', el.clock, `${DAYS[Math.floor(state.time / 1440 + 4) % 7]} ${hhmm}`);
      const o = view.objective;
      set('objTitle', el.objTitle, jobTitle(o), 'innerHTML');
      set('objClock', el.objClock, o.clock ? `⏱ ${o.clock}` : '');
      set('objText', el.objText, o.text);
      set('objStage', el.objStage, stageBar(o.progress), 'innerHTML');
      set('objNext', el.objNext, o.next ? `<b>NEXT ▸</b> ${o.next}` : '', 'innerHTML');
      const d = banner.update(p.x, p.z, state.time);
      set('district', el.district, d.name.toUpperCase());
      set('gps', el.gps, view.route ? `GPS ${roadDistance(view.route.metres)}` : '');
      set('gpsColour', el.gps.style, view.route?.colour ?? '#fff', 'color');
      set('health', el.health.style, `${Math.max(0, p.health)}%`, 'width');
      set('armor', el.armor.style, `${Math.max(0, p.armor)}%`, 'width');
      feed.update(state.time);
      minimap.draw(view.radar);
      const phoneUp = view.phone.mode !== 'hidden';
      slots.update(view.slots);
      weapon.update(view.weapon);
      vehicle.update(view.vehicle);
      dialogue.update(view.subtitle, state.time);
      wanted.update(view.banner, state.time);
      combo.update(view.combo);
      phone.update(view.phone, hhmm);
      units.update(view.response, phoneUp);
      card.update(view.card, state);
      prompt.update(view.prompt);
      activity.update(view.activity, phoneUp);
      shop.update(view.activity.shop);
      radio.update(view.radio, !!view.vehicle, phoneUp, state.time);
    },
  };
}
