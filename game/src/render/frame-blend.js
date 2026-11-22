// Smooth motion between simulation steps. The simulation moves in fixed 1/60 s steps, but the
// screen refreshes when it likes (75, 120, 144 Hz, or an uneven 60), so drawing each step as it
// lands makes a fast car jump half a metre on one frame and not at all on the next: the car
// judders against the camera. Before each step this remembers where every moving thing was; before
// each frame it puts every one of them at the in-between pose for the moment being drawn, and puts
// the true pose back afterwards, so the simulation never sees the blend.

const TELEPORT = 8; // metres in one step: a respawn or a car being swapped in, not motion

function movers(sim) {
  const { state, fleet, crowd, police, security, drones, helicopter } = sim;
  return [state.player, ...fleet.cars, ...crowd.peds, ...police.officers, ...security.guards, ...security.vips, ...drones.list, ...helicopter.list];
}

// The shortest way round from angle a to angle b.
function turn(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export function createFrameBlend() {
  const before = new WeakMap(); // mover -> its pose before the latest step
  const held = [];              // movers posed for this frame, with their true pose
  return {
    // call just before each simulation step
    remember(sim) {
      for (const m of movers(sim)) {
        let b = before.get(m);
        if (!b) before.set(m, b = {});
        b.x = m.x; b.y = m.y; b.z = m.z; b.heading = m.heading;
      }
    },
    // call before drawing: `alpha` is how far the clock has run into the next step (0..1)
    pose(sim, alpha) {
      held.length = 0;
      if (!(alpha < 1)) return;
      const back = 1 - alpha;
      for (const m of movers(sim)) {
        const b = before.get(m);
        if (!b || Math.abs(m.x - b.x) + Math.abs(m.z - b.z) > TELEPORT) continue;
        held.push(m, m.x, m.y, m.z, m.heading);
        m.x -= (m.x - b.x) * back;
        m.y -= (m.y - b.y) * back;
        m.z -= (m.z - b.z) * back;
        if (m.heading !== undefined && b.heading !== undefined) m.heading -= turn(b.heading, m.heading) * back;
      }
    },
    // call after drawing: every mover back where the simulation left it
    restore() {
      for (let i = 0; i < held.length; i += 5) {
        const m = held[i];
        m.x = held[i + 1]; m.y = held[i + 2]; m.z = held[i + 3]; m.heading = held[i + 4];
      }
      held.length = 0;
    },
  };
}
