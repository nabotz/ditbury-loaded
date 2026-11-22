// RICOCHET RICK'S, Ditbury's only gun shop that admits it: two shipping containers welded side by
// side on the Harborside dock apron, a serving hatch cut in the front, a sign on the roof you can
// read from the ring road. Plain data (no three.js, no random numbers): where it stands, the
// ring at its hatch, its collider and its sign. The stock is in systems/weapon-shop.js.
export const GUN_SHOP = {
  name: "Ricochet Rick's",
  x: -34, z: 508, w: 12.4, d: 5.2, h: 2.9,
  colour: '#d9622b',
  door: { x: -34, z: 503.4 }, // in front of the hatch, on the apron
};

export function gunShopColliders() {
  const s = GUN_SHOP;
  return [{ minX: s.x - s.w / 2, minZ: s.z - s.d / 2, maxX: s.x + s.w / 2, maxZ: s.z + s.d / 2, top: s.h }];
}

export function gunShopSign() {
  const s = GUN_SHOP;
  return {
    x: s.x, y: s.h + 1.45, z: s.z - s.d / 2 + 0.2, w: 11, h: 2.4, face: Math.PI,
    text: "RICOCHET RICK'S", sub: 'Guns · rounds · vests · est. last Tuesday', colour: '#ff8a3d', bg: '#1a1210',
  };
}
