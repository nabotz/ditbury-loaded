// The simulation always advances in fixed 1/60 s steps, whatever the display rate, so car
// handling and police behaviour do not change with the frame rate, and screenshot mode can
// replay an exact number of steps.

export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;
const MAX_STEPS_PER_FRAME = 5; // after a stall, drop time instead of spiralling

export function startFixedStepLoop({ step, render }) {
  let last = performance.now();
  let acc = 0;
  let running = true;
  const frame = (now) => {
    if (!running) return;
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    let steps = 0;
    while (acc >= SIM_DT && steps < MAX_STEPS_PER_FRAME) {
      step(SIM_DT);
      acc -= SIM_DT;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) acc = 0;
    render(acc / SIM_DT);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { stop: () => { running = false; } };
}
