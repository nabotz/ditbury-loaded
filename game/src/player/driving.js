// The player's hands on the wheel: keys to throttle, brake/reverse, steering and handbrake, with
// steering eased in so a tap is a lane change and a hold is a hairpin. Keeps Andrei's own state
// riding along with the car (the camera, the minimap and the police all follow `player`).

export function playerCarControls(input, car, dt) {
  const c = car.controls;
  c.throttle = input.held('forward') ? 1 : 0;
  c.brake = input.held('back') ? 1 : 0;
  c.handbrake = input.held('handbrake');
  const want = input.axisX();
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
