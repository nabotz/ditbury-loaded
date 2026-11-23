// Every car on Ditbury's streets, with its maker, handling and paint. All names are invented.
// Speeds in m/s (x3.6 for km/h), accelerations in m/s^2, angles in radians. `height` is the roof,
// which is what a bullet has to clear when someone hides behind the car.

export const CAR_CATALOG = {
  sedan: {
    name: 'Velora Pendant', length: 4.6, width: 1.86, height: 1.45, wheelbase: 2.75, wheelR: 0.34, mass: 1400,
    accel: 7.2, top: 47, brake: 15, reverse: 11, grip: 9, driftGrip: 1.3, steer: 0.58, drag: 0.0009,
    paints: ['#c0392b', '#2c3e50', '#ecf0f1', '#7f8c8d', '#2e86de', '#16a085', '#8e44ad', '#d35400', '#1e272e'],
  },
  sports: {
    name: 'Vortex GT', length: 4.45, width: 1.96, height: 1.2, wheelbase: 2.6, wheelR: 0.35, mass: 1250,
    accel: 11.5, top: 64, brake: 18, reverse: 11, grip: 11.5, driftGrip: 1.6, steer: 0.52, drag: 0.0008,
    paints: ['#ff3b30', '#ffcc00', '#00c2a8', '#ff5e9a', '#111111', '#f5f5f5', '#3d5afe'],
  },
  hatch: {
    name: 'Kiwi Hatch', length: 3.95, width: 1.76, height: 1.46, wheelbase: 2.45, wheelR: 0.31, mass: 1050,
    accel: 6.6, top: 42, brake: 14, reverse: 10, grip: 9.5, driftGrip: 1.4, steer: 0.62, drag: 0.001,
    paints: ['#9be15d', '#ff9f43', '#54a0ff', '#feca57', '#ff6b6b', '#c8d6e5', '#48dbfb'],
  },
  van: {
    name: 'Bramble Haulmate', length: 5.0, width: 2.0, height: 2.0, wheelbase: 3.1, wheelR: 0.36, mass: 2100,
    accel: 5.2, top: 37, brake: 12, reverse: 9, grip: 7.5, driftGrip: 1.1, steer: 0.5, drag: 0.0012,
    paints: ['#f5f5f5', '#dfe6e9', '#b2bec3', '#2d3436', '#e17055'],
  },
  truck: {
    name: 'Ox Haul 900', length: 5.6, width: 2.08, height: 2.0, wheelbase: 3.4, wheelR: 0.4, mass: 2400,
    accel: 5, top: 36, brake: 12, reverse: 9, grip: 7.5, driftGrip: 1.1, steer: 0.48, drag: 0.0012,
    paints: ['#8d6e63', '#455a64', '#c62828', '#f9a825', '#2e7d32', '#eceff1'],
  },
  taxi: {
    name: 'DitCab', length: 4.6, width: 1.86, height: 1.45, wheelbase: 2.75, wheelR: 0.34, mass: 1450,
    accel: 7, top: 45, brake: 15, reverse: 11, grip: 9, driftGrip: 1.3, steer: 0.58, drag: 0.0009,
    paints: ['#ffc312'],
  },
  police: {
    name: 'DPD Interceptor', length: 4.85, width: 1.92, height: 1.45, wheelbase: 2.85, wheelR: 0.35, mass: 1600,
    accel: 9.8, top: 57, brake: 17, reverse: 12, grip: 10.5, driftGrip: 1.5, steer: 0.55, drag: 0.0008,
    // white, with the DPD's navy on the doors and the boot (vehicles/car-liveries.js)
    paints: ['#eef1f5'],
  },
  // Glide's driverless cabs: a spinning lidar on the roof and a sign that says what it is thinking
  robotaxi: {
    name: 'Glide Robotaxi', length: 4.7, width: 1.9, height: 1.5, wheelbase: 2.8, wheelR: 0.34, mass: 1700,
    accel: 6.4, top: 40, brake: 16, reverse: 9, grip: 9, driftGrip: 1.3, steer: 0.56, drag: 0.001,
    paints: ['#f4f7f8'], robot: true,
  },
  // HYPERFLOP's prototype, "GHOST": quick, quiet, and built with more sensors than bodywork; matte
  // black with cyan light strips and an underglow (vehicles/car-models.js)
  ghost: {
    name: 'HYPERFLOP Ghost', length: 4.6, width: 2.0, height: 1.3, wheelbase: 2.75, wheelR: 0.36, mass: 1500,
    accel: 10.5, top: 60, brake: 18, reverse: 11, grip: 11, driftGrip: 1.6, steer: 0.54, drag: 0.0008,
    paints: ['#1b1f26'], robot: true, toughness: 0.35,
  },
};

// Two wheels: Ditbury's courier bikes. Quick off the line and nimble in traffic; a gap at the kerb
// beside a DPD roadblock is wide enough for one. They lean into corners (vehicles/motorbike-models.js).
CAR_CATALOG.bike = {
  name: 'Zipline 600', length: 2.15, width: 0.82, height: 1.25, wheelbase: 1.42, wheelR: 0.33, mass: 260,
  accel: 12.5, top: 60, brake: 17, reverse: 3, grip: 12, driftGrip: 2.4, steer: 0.62, drag: 0.0011,
  paints: ['#ff3b30', '#111111', '#ffcc00', '#1fd6a6', '#3d5afe', '#f5f5f5', '#ff7a1a'], bike: true, toughness: 0.8,
};

// On the bay: an outboard speedboat. Slides through its turns, needs speed before the rudder
// bites, and goes anywhere the water is deep enough (vehicles/boat-physics.js).
CAR_CATALOG.speedboat = {
  name: 'Riptide 24', length: 7.0, width: 2.5, height: 1.5, wheelbase: 3.5, wheelR: 0.3, mass: 1500,
  accel: 8.5, top: 44, brake: 6, reverse: 4, grip: 1.4, driftGrip: 0.7, steer: 0.5, drag: 0.0012,
  paints: ['#f5f5f5', '#ff3b30', '#1fd6a6', '#ffcc00', '#3d5afe', '#ff5fa2'], boat: true, toughness: 0.7,
};

// How often each kind appears in ordinary traffic.
export const TRAFFIC_MIX = [['sedan', 28], ['hatch', 16], ['robotaxi', 12], ['taxi', 8], ['van', 10], ['truck', 8], ['sports', 6], ['bike', 9]];

export const kmh = (ms) => Math.round(Math.abs(ms) * 3.6);
