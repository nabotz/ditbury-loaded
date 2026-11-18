// Who a bullet or a punch can hit: groups of upright capsules (see ballistics.js). Each group says
// who in it is standing (people lying down are left alone), how tall they are right now (an
// officer crouched behind a car is shorter than its roof), where the head starts, and how far
// off the ground they are. Andrei is a group too, for the DPD's bullets.
const STANDING_PED = new Set(['walk', 'idle', 'flee']);
const FIGHTING_OFFICER = new Set(['chase', 'gunfight', 'return']);
const ground = () => 0;

export function createTargets(state, crowd, police) {
  return [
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
