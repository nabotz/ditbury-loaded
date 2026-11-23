// The third-person camera: on foot it orbits Andrei's shoulder under the mouse, and moves in over
// his right shoulder with a narrower view while he aims; in a car it swings in behind the bonnet,
// pulls back and widens with speed, looks back on C, and returns behind the car a moment after
// the mouse goes still. It never sinks into a wall: a ray to the camera pulls it in front of any
// building. Its centre ray is handed to the simulation each frame: that is where the crosshair is.
import * as THREE from 'three';

export const CAMERA_TUNING = {
  footDist: 4.4, footHeight: 1.55, shoulder: 0.45, pitchMin: -0.72, pitchMax: 1.2,
  aimDist: 2.6, aimHeight: 1.55, aimShoulder: 0.8, aimFov: -14, gunElevation: 0.08,
  recentreAfter: 1.4, fovBase: 62, fovMax: 80,
};

// The car camera, picked under CAMERA in Settings. STANDARD is the play camera as it was tuned;
// NEAR sits closer for tight streets; FAR shows the road ahead and the units behind; CINEMA rides
// low behind the bumper with a longer lens, so the car fills the frame and the city behind it
// looms (the cover uses it). dist/height: metres behind and above the car; pull: extra metres
// per m/s; pitch: where it settles; fov: added to the field of view; fovSpeed: widening per m/s.
export const CHASE_VIEWS = {
  standard: { label: 'STANDARD', dist: 7.2, height: 2.4, pull: 0.07, pitch: 0.16, fov: 0, fovSpeed: 0.28 },
  near: { label: 'NEAR', dist: 5.4, height: 1.95, pull: 0.05, pitch: 0.14, fov: 0, fovSpeed: 0.24 },
  far: { label: 'FAR', dist: 10.5, height: 3.4, pull: 0.08, pitch: 0.2, fov: 2, fovSpeed: 0.24 },
  cinema: { label: 'CINEMA', dist: 4.6, height: 1.25, pull: 0.02, pitch: 0.02, fov: -6, fovSpeed: 0.12 },
};

export function createChaseCamera(camera) {
  const cam = {
    yaw: 0, pitch: 0.18, sensitivity: 0.0026, invertY: false, idle: 9, view: 'standard',
    shake: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), ready: false,
    ray: { ox: 0, oy: 2, oz: 0, dx: 0, dy: 0, dz: 1 },
  };
  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3();

  cam.addShake = (amount) => { cam.shake = Math.min(1.2, cam.shake + amount); };

  // A kick for what Andrei feels: his own crashes by impact, a shotgun in his hands, hits he
  // takes, and any explosion close enough to feel.
  cam.shakeForEvents = (events, p) => {
    for (const e of events) {
      // a real hit only: kerbs, scrapes and nudges in traffic do not move the camera
      if (e.type === 'crash' && e.impact >= 6 && (e.car?.driver === 'player' || e.other?.driver === 'player')) cam.addShake(Math.min(0.8, (e.impact - 4) * 0.06));
      else if (e.type === 'gunshot' && e.byPlayer && e.weapon === 'shotgun') cam.addShake(0.3);
      else if (e.type === 'playerHurt') cam.addShake(Math.min(0.4, 0.1 + e.damage * 0.015));
      else if ((e.type === 'carWrecked' || e.type === 'heliCrash') && e.x !== undefined) {
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < 60) cam.addShake(1.1 * (1 - d / 60));
      }
    }
  };

  // `target` is {x, y, z, heading, speed, gun, aiming}; `inCar` picks the rig; mouse deltas are
  // in pixels.
  cam.update = (target, inCar, mouse, lookBack, collision, dt) => {
    const moved = Math.abs(mouse[0]) + Math.abs(mouse[1]) > 0;
    cam.yaw -= mouse[0] * cam.sensitivity;
    cam.pitch += mouse[1] * cam.sensitivity * (cam.invertY ? -1 : 1);
    cam.pitch = Math.max(CAMERA_TUNING.pitchMin, Math.min(CAMERA_TUNING.pitchMax, cam.pitch));
    cam.idle = moved ? 0 : cam.idle + dt;
    const T = CAMERA_TUNING;
    const V = CHASE_VIEWS[cam.view] ?? CHASE_VIEWS.standard;
    let dist;
    let height;
    let side = 0;
    if (inCar) {
      if (cam.idle > T.recentreAfter) {
        // swing back behind the car, along its travel when it slides
        const behind = target.heading + (lookBack ? Math.PI : 0);
        let d = behind - cam.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        cam.yaw += d * Math.min(1, dt * (lookBack ? 20 : 3.2));
        cam.pitch += (V.pitch - cam.pitch) * Math.min(1, dt * 2);
      }
      dist = V.dist + Math.min(6, Math.abs(target.speed) * V.pull);
      height = V.height;
    } else if (target.aiming) {
      dist = T.aimDist;
      height = T.aimHeight;
      side = T.aimShoulder;
    } else {
      dist = T.footDist;
      height = T.footHeight;
      side = T.shoulder;
    }
    const fx = Math.sin(cam.yaw);
    const fz = Math.cos(cam.yaw);
    // with a gun out the camera rides lower, nearly level with the shoulder, so the arm points
    // into the screen at the crosshair instead of up it
    const gunUp = !inCar && target.gun;
    const elev = gunUp ? cam.pitch - 0.18 + T.gunElevation : cam.pitch;
    const cp = Math.cos(elev);
    lookAt.set(target.x - fz * side, target.y + height, target.z + fx * side);
    desired.set(lookAt.x - fx * dist * cp, lookAt.y + Math.sin(elev) * dist + (inCar ? 0.6 : 0), lookAt.z - fz * dist * cp);
    // pull in front of walls between the target and the camera
    const t = collision.raycast(lookAt.x, lookAt.z, desired.x, desired.z, desired.y);
    if (t < 1) desired.lerpVectors(lookAt, desired, Math.max(0.15, t - 0.06));
    desired.y = Math.max(desired.y, target.y + 0.5);
    if (gunUp) {
      // gun out: look 20 m past the shoulder; the resting pitch aims level, so the crosshair
      // starts on the horizon instead of on the pavement in front of Andrei
      const ap = cam.pitch - 0.18;
      lookAt.set(lookAt.x + fx * 20 * Math.cos(ap), lookAt.y - Math.sin(ap) * 20, lookAt.z + fz * 20 * Math.cos(ap));
    }
    const k = cam.ready ? 1 - Math.exp(-dt * (inCar ? 10 : 18)) : 1;
    cam.pos.lerp(desired, k);
    cam.look.lerp(lookAt, cam.ready ? 1 - Math.exp(-dt * 20) : 1);
    cam.ready = true;
    const r = cam.ray;
    r.ox = cam.pos.x; r.oy = cam.pos.y; r.oz = cam.pos.z;
    r.dx = cam.look.x - cam.pos.x; r.dy = cam.look.y - cam.pos.y; r.dz = cam.look.z - cam.pos.z;
    const rl = Math.hypot(r.dx, r.dy, r.dz) || 1;
    r.dx /= rl; r.dy /= rl; r.dz /= rl;
    // a shake is a short, smooth sway that dies away (a fresh random offset every frame read as
    // the whole car vibrating)
    cam.shake *= Math.exp(-dt * 6);
    cam.shakeTime = (cam.shakeTime ?? 0) + dt;
    const s = cam.shake * 0.09;
    const sway = cam.shakeTime;
    camera.position.set(cam.pos.x + Math.sin(sway * 37) * s, cam.pos.y + Math.sin(sway * 29 + 1.3) * s, cam.pos.z + Math.sin(sway * 33 + 2.1) * s);
    camera.lookAt(cam.look);
    const fov = inCar ? Math.min(T.fovMax, T.fovBase + V.fov + Math.abs(target.speed) * V.fovSpeed) : T.fovBase + (target.aiming ? T.aimFov : 0);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
  };
  return cam;
}
