// Procedural body animation for every person in Ditbury: idle breathing, a walk and a run cycle
// driven by distance travelled (so feet do not slide), jumps, hands up, a punch, and being
// knocked flat by a car. Pure pose maths on the humanoid rig, no keyframes.

export function poseBody(body, a) {
  const r = body.rig;
  const swing = Math.sin(a.phase);
  const run = Math.min(1, Math.max(0, a.gait - 1));
  const walk = Math.min(1, a.gait);
  const legAmp = 0.5 * walk + 0.35 * run;
  const kneeAmp = 0.55 * walk + 0.7 * run;
  r.thighL.rotation.x = -swing * legAmp;
  r.thighR.rotation.x = swing * legAmp;
  r.shinL.rotation.x = Math.max(0, Math.sin(a.phase + 1.4)) * kneeAmp + 0.05;
  r.shinR.rotation.x = Math.max(0, Math.sin(a.phase + 1.4 + Math.PI)) * kneeAmp + 0.05;
  const armAmp = 0.35 * walk + 0.55 * run;
  r.upperArmL.rotation.x = swing * armAmp;
  r.upperArmR.rotation.x = -swing * armAmp;
  r.upperArmL.rotation.z = 0.08 + run * 0.1;
  r.upperArmR.rotation.z = -0.08 - run * 0.1;
  r.lowerArmL.rotation.x = -0.15 - run * 1.1 - walk * 0.15;
  r.lowerArmR.rotation.x = -0.15 - run * 1.1 - walk * 0.15;
  r.spine.rotation.x = 0.05 * walk + 0.2 * run + Math.sin(a.time * 2.2) * 0.015 * (1 - walk);
  r.spine.rotation.y = swing * 0.1 * walk;
  r.head.rotation.x = -r.spine.rotation.x * 0.6;
  r.hips.position.y = 0.94 - Math.abs(Math.cos(a.phase)) * (0.03 * walk + 0.05 * run);

  if (a.airborne) {
    r.thighL.rotation.x = -0.6; r.shinL.rotation.x = 0.9;
    r.thighR.rotation.x = 0.2; r.shinR.rotation.x = 0.4;
    r.upperArmL.rotation.x = -0.5; r.upperArmR.rotation.x = -0.5;
  }
  if (a.handsUp > 0) {
    const k = a.handsUp;
    r.upperArmL.rotation.x = lerp(r.upperArmL.rotation.x, -2.9, k);
    r.upperArmR.rotation.x = lerp(r.upperArmR.rotation.x, -2.9, k);
    r.lowerArmL.rotation.x = lerp(r.lowerArmL.rotation.x, -0.4, k);
    r.lowerArmR.rotation.x = lerp(r.lowerArmR.rotation.x, -0.4, k);
  }
  if (a.punch > 0) {
    const k = Math.sin(Math.min(1, a.punch) * Math.PI);
    r.upperArmR.rotation.x = lerp(r.upperArmR.rotation.x, -1.5, k);
    r.lowerArmR.rotation.x = lerp(r.lowerArmR.rotation.x, -0.1, k);
    r.spine.rotation.y = lerp(r.spine.rotation.y, -0.4, k);
  }
  if (a.seated) {
    r.thighL.rotation.x = r.thighR.rotation.x = -1.45;
    r.shinL.rotation.x = r.shinR.rotation.x = 1.45;
    r.upperArmL.rotation.x = r.upperArmR.rotation.x = -0.9;
    r.lowerArmL.rotation.x = r.lowerArmR.rotation.x = -0.5;
  }
  // knocked down: the whole body tips onto its back; `down` runs 0 (standing) to 1 (flat)
  const d = a.down ?? 0;
  body.mesh.rotation.x = -d * Math.PI / 2;
  body.mesh.position.y = d * 0.15;
  body.mesh.position.z = d * 0.85;
  if (d > 0.5) {
    r.upperArmL.rotation.z = 1.1; r.upperArmR.rotation.z = -1.1;
    r.thighL.rotation.x = -0.15; r.thighR.rotation.x = 0.1;
  }
}

const lerp = (a, b, t) => a + (b - a) * t;
