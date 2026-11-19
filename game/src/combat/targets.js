// Who a bullet or a punch can hit: groups of upright capsules (see ballistics.js). Each group says
// who in it is standing (people lying down are left alone), how tall they are right now (an
// officer crouched behind a car is shorter than its roof), where the head starts, and how far
// off the ground they are (a DitburyOS drone is a short capsule twelve metres up). Andrei is a
// group too, for the DPD's bullets.
const STANDING_PED = new Set(['walk', 'idle', 'flee']);
const FIGHTING_OFFICER = new Set(['chase', 'gunfight', 'return']);
const ground = () => 0;

export function createTargets(state, crowd, police, drones, helicopter) {
  return [
    {
      kind: 'drone', list: drones.list, radius: 0.85, lift: () => -0.4,
      canHit: (d) => d.mode !== 'falling', height: () => 0.8, headAt: () => 99,
    },
    {
      // DPD Air One: a fat capsule round the cabin, hanging from the rotor mast
      kind: 'heli', list: helicopter.list, radius: 2.2, lift: () => -2.2,
      canHit: (h) => h.mode !== 'falling', height: () => 2.4, headAt: () => 99,
    },
    {
      kind: 'ped', list: crowd.peds, radius: 0.33, lift: ground,
      canHit: (ped) => STANDING_PED.has(ped.mode), height: () => 1.8, headAt: () => 1.5,
    },
    {
      kind: 'officer', list: police.officers, radius: 0.35, lift: ground,
      canHit: (o) => FIGHTING_OFFICER.has(o.mode),
      height: (o) => (o.crouch > 0.5 ? 1.05 : 1.8),
      headAt: (o) => (o.crouch > 0.5 ? 0.8 : 1.5),
    },
    {
      kind: 'player', list: [state.player], radius: 0.36, lift: ground,
      canHit: (p) => (p.mode === 'foot' || p.mode === 'entering') && !(p.dying > 0), height: () => 1.8, headAt: () => 1.5,
    },
  ];
}
