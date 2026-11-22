// The feed under the objective, in the game's own voice: one short card per thing that just
// happened ("CARJACKED", "PLATE MATCH", "RESPRAYED", "OFFICER DOWN · HEADSHOT").
import { RESPRAY } from '../systems/respray.js';

export function feedForEvents(feed, events, time) {
  for (const e of events) {
    switch (e.type) {
      case 'carjack':
        feed.push('CARJACKED', e.report === 'called' ? `${e.car.spec.name} · a witness is dialling the DPD` : e.car.spec.name, 'crime', time);
        break;
      case 'enterCar':
        if (!e.jacked) feed.push('NEW RIDE', e.car.spec.name, 'info', time);
        break;
      case 'pedHit':
        if (e.byPlayer) feed.push('PEDESTRIAN DOWN', 'They will live. Their phone will not.', 'crime', time);
        break;
      // 'wantedUp' has its own big banner (wanted-banner.js)
      case 'witnessCall':
        feed.push('WITNESS CALLED THE DPD', e.reason, 'crime', time);
        break;
      case 'heatLost':
        feed.push('HEAT LOST', 'The DPD has gone back to its doughnuts.', 'good', time);
        break;
      case 'officerHit':
        if (e.byPlayer) feed.push('OFFICER DOWN', 'That is going on your record.', 'crime', time);
        break;
      case 'personHit':
        if (e.kind === 'vip' && e.byPlayer) feed.push('PRESTON IS WEARING KEVLITE', 'Limited edition, gold trim. Of course he is.', 'info', time, 'vip');
        if (!e.byPlayer || !e.killed) break;
        if (e.kind === 'officer') feed.push(e.part === 'head' ? 'OFFICER DOWN · HEADSHOT' : 'OFFICER DOWN', 'He will be fine. His pension plan less so.', 'crime', time);
        else if (e.kind === 'ped') feed.push('BYSTANDER DOWN', 'Ditbury General will send them the invoice.', 'crime', time);
        else if (e.kind === 'guard') feed.push(e.part === 'head' ? 'GUARD DOWN · HEADSHOT' : 'GUARD DOWN', 'MADDOX SECURE will bill the shareholders.', 'good', time, 'guard');
        break;
      case 'securityAlert':
        feed.push('MADDOX SECURE JAMMER ON', 'No signal for a block around: nobody can call the DPD. Not even the DPD.', 'crime', time);
        break;
      case 'billboardHacked':
        feed.push(`BILLBOARD HACKED ${e.done}/${e.of}`, e.done < e.of ? 'DitburyOS felt that. It is tracing the panel.' : "Every screen in Ditbury now shows Preston's chat.", e.done < e.of ? 'crime' : 'good', time);
        break;
      case 'pickup':
        feed.push(e.title, e.line, 'good', time);
        break;
      case 'dryFire':
        feed.push('OUT OF AMMO', 'Find rounds: pick-ups glow yellow, downed officers drop them.', 'info', time);
        break;
      case 'carWrecked':
        if (e.car.driver === 'player') feed.push('WRECKED', 'The engine has left the chat. Find another ride.', 'crime', time);
        break;
      case 'spraying':
        feed.push('SPRAYDAY AUTO PAINT', 'Hold still. The crew is on it.', 'info', time);
        break;
      case 'resprayed':
        feed.push('RESPRAYED', `${e.colour} · new plates · -$${e.price ?? RESPRAY.price} · heat cleared`, 'good', time);
        break;
      case 'resprayRefused':
        feed.push('SPRAYDAY: DOOR STAYS SHUT', e.reason === 'seen' ? 'Not with the DPD watching. Lose them first.' : `Cash only: $${e.price ?? RESPRAY.price}.`, 'crime', time);
        break;
      // side activities, the shops and STREET REP
      case 'taxiDuty':
        feed.push(e.on ? 'HUMAN TAXI · ON DUTY' : 'HUMAN TAXI · OFF DUTY', e.on ? 'Drivers who actually talk to you. Watch for a waving fare.' : 'The meter sleeps.', 'info', time, 'taxi');
        break;
      case 'fareWaiting':
        feed.push(`FARE: ${e.name}`, `Waving on ${e.street}, ${e.district}. Pull in beside them.`, 'info', time, 'taxi');
        break;
      case 'fareAboard':
        feed.push(`${e.name} IS ABOARD`, `To ${e.dest} · ${e.par} s for a good tip`, 'info', time, 'taxi');
        break;
      case 'fareDone':
        feed.push(`FARE ${e.fares} DONE · +$${e.pay}`, `Meter $${e.meter} · tip $${e.tip}${e.bonus ? ` · streak +$${e.bonus}` : ''} · ${'★'.repeat(e.stars)}${'☆'.repeat(5 - e.stars)}`, 'good', time, 'taxi');
        break;
      case 'fareLost':
        feed.push('FARE LOST', e.reason, 'crime', time, 'taxi');
        break;
      case 'raceStart':
        feed.push(`STREET RACE · ${e.name}`, `Entry -$${e.entry}. Three... two...`, 'info', time, 'race');
        break;
      case 'raceGo':
        feed.push('GO GO GO', `${e.name}: follow the purple checkpoints`, 'good', time, 'race');
        break;
      case 'raceCheckpoint':
        feed.push(`CHECKPOINT ${e.cp}/${e.of}`, e.cp === e.of - 1 ? 'Final stretch!' : 'Keep it floored.', 'info', time, 'race');
        break;
      case 'raceFinished':
        feed.push(e.place === 1 ? 'RACE WON' : `FINISHED ${e.place}/${e.of}`, `${e.name} · ${e.time.toFixed(1)} s${e.record ? ' · NEW BEST' : ''}${e.pay ? ` · +$${e.pay.toLocaleString('en-US')}` : ''} · races won ${e.won}/${e.races}`, e.place === 1 ? 'good' : 'info', time, 'race');
        break;
      case 'raceLost':
        feed.push(`RACE OVER · ${e.name}`, e.reason, 'crime', time, 'race');
        break;
      case 'raceRefused':
        feed.push(`STREET RACE · ${e.name}`, e.reason ?? `The entry is $${e.entry}, cash.`, 'crime', time, 'race');
        break;
      case 'exportSpotted':
        feed.push(`ON THE EXPORT LIST · ${e.done}/${e.of}`, `${e.name}: Charles pays up to $${e.pay.toLocaleString('en-US')} at his workshop door`, 'good', time, 'export');
        break;
      case 'exported':
        feed.push(`EXPORTED · ${e.done}/${e.of}`, `${e.name} at ${e.condition}% · +$${e.pay.toLocaleString('en-US')}`, 'good', time, 'export');
        break;
      case 'exportRefused':
        feed.push('CHARLES: NOT LIKE THIS', 'Lose the stars before you lead the DPD to my yard.', 'crime', time, 'export');
        break;
      case 'exportListDone':
        feed.push('EXPORT LIST COMPLETE', `The buyer's bonus: +$${e.bonus.toLocaleString('en-US')}`, 'good', time, 'export');
        break;
      case 'posterTorn':
        feed.push(`PRESTON POSTER ${e.done}/${e.of}`, `Torn down in ${e.district} · +$${e.pay}`, 'good', time, 'poster');
        break;
      case 'shopOpen':
        feed.push(e.shop, '1-4 to buy · E to leave', 'info', time, 'shop');
        break;
      case 'shopBought':
        feed.push(`BOUGHT · ${e.name}`, `${e.shop} · -$${e.price.toLocaleString('en-US')}`, 'good', time, 'shop');
        break;
      case 'shopRefused':
        feed.push(e.shop, e.reason, 'crime', time, 'shop');
        break;
      case 'repLevel':
        feed.push(`STREET REP ${e.level} · ${e.name}`, `Perk: ${e.perk}`, 'good', time, 'rep');
        break;
      case 'plateMatch':
        feed.push('PLATE MATCH', 'A Glide robotaxi filmed your stolen plates and told the DPD.', 'crime', time);
        break;
      case 'hijack':
        feed.push('ROBOTAXI HIJACKED', `${e.car.spec.name} · it reported itself`, 'crime', time);
        break;
      case 'rideHailed':
        feed.push('GLIDE ROBOTAXI HAILED', 'Pulling over. Please stand by the kerb.', 'info', time);
        break;
      case 'rideStart':
        feed.push('GLIDE RIDE', `To ${e.dest}. F to get out early.`, 'info', time);
        break;
      case 'rideEnd':
        feed.push(e.arrived ? 'YOU HAVE ARRIVED' : 'RIDE ENDED', `Fare $${e.fare.toFixed(2)}. Please rate your robot.`, 'good', time);
        break;
      case 'droneDown':
        feed.push('DRONE DOWN', 'DitburyOS has filed a complaint with itself.', 'crime', time);
        break;
      case 'heliDown':
        feed.push('AIR ONE IS GOING DOWN', 'The pilots bail out over the bay. The DPD budget does not.', 'crime', time);
        break;
      case 'roadblockSmashed':
        feed.push('ROADBLOCK SMASHED', 'Two cruisers, one insurance claim, zero brakes.', 'crime', time);
        break;
      case 'tooDeep':
        feed.push('TOO DEEP TO SWIM', 'Andrei never learned. Pull up at the pier, the quay or the beach.', 'info', time);
        break;
      case 'pitManoeuvre':
        feed.push('PIT MANOEUVRE', `${e.by} clipped your rear quarter. Steer into it.`, 'crime', time, 'pit');
        break;
      case 'tyresBurst':
        feed.push('SPIKE STRIP', `${e.count === 1 ? 'A tyre' : `${e.count} tyres`} gone · TYRES ${e.left}/4 · SprayDay or Charles will fit new ones`, 'crime', time, 'tyres');
        break;
      case 'cityEvent':
        feed.push(`HAPPENING NOW · ${e.name}`, `${e.line} (orange ! on the radar)`, 'info', time, 'event');
        break;
      case 'wantedNotice':
        feed.push('DPD WANTED NOTICE', `${e.text} is on the billboards now. A respray takes it down.`, 'crime', time, 'notice');
        break;
      case 'wantedNoticeDown':
        feed.push('WANTED NOTICE DOWN', 'New paint, new plates: the DPD is looking for a car that no longer exists.', 'good', time, 'notice');
        break;
      case 'favour':
        feed.push(`FAVOUR · ${e.name}`, e.price ? `Charles is on it · -$${e.price}` : 'Charles is on it.', 'phone', time, 'favour');
        break;
      case 'favourRefused':
        feed.push(e.name, e.why, 'info', time, 'favour');
        break;
      case 'comboLost':
        feed.push('COMBO LOST', e.why === 'CRASHED' ? 'You hit something that was not a cop.' : 'Busted mid-combo.', 'info', time, 'combo');
        break;
      default:
        break;
    }
  }
}
