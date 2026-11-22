// The player's hands on the wheel: keys to throttle, brake/reverse, steering and handbrake, with
// steering eased in so a tap is a lane change and a hold is a hairpin. Keeps Andrei's own state
// riding along with the car (the camera, the minimap and the police all follow `player`).

export function playerCarControls(input, car, dt) {
  const c = car.controls;
  c.throttle = input.held('forward') ? 1 : 0;
  c.brake = input.held('back') ? 1 : 0;
  c.handbrake = input.held('handbrake');
  // a key is all or nothing, so at speed a full press asks for less lock: a tap at 100 km/h is
  // a lane change, not a spin. The handbrake, and a boat's rudder, still get the whole wheel.
  const speed = Math.abs(car.forward);
  const reach = c.handbrake || car.spec.boat ? 1 : 1 / (1 + Math.max(0, speed - 18) / 45);
  const want = input.axisX() * reach;
  const rate = want === 0 ? 7 : Math.sign(want) !== Math.sign(c.steer) ? 9 : 4.5;
  c.steer += (want - c.steer) * Math.min(1, rate * dt);
  if (Math.abs(c.steer) < 0.01 && want === 0) c.steer = 0;
}

export function rideAlong(p, car, dt) {
  p.x = car.x;
  p.y = car.y;
  p.z = car.z;
  p.heading = car.heading;
  p.speed = car.forward;
  p.vx = car.vx;
  p.vz = car.vz;
  p.driveDistance = (p.driveDistance ?? 0) + Math.abs(car.forward) * dt;
}
