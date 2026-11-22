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
      case 'wantedUp':
        feed.push(`${'★'.repeat(e.stars)} WANTED`, e.reason, 'crime', time, 'wanted');
        break;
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
        feed.push('RESPRAYED', `${e.colour} · new plates · -$${RESPRAY.price} · heat cleared`, 'good', time);
        break;
      case 'resprayRefused':
        feed.push('SPRAYDAY: DOOR STAYS SHUT', e.reason === 'seen' ? 'Not with the DPD watching. Lose them first.' : `Cash only: $${RESPRAY.price}.`, 'crime', time);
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
      default:
        break;
    }
  }
}
