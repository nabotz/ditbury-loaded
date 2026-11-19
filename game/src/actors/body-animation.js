// Procedural body animation for every person in Ditbury: idle breathing, a walk and a run cycle
// driven by distance travelled (so feet do not slide), jumps, hands up, a punch, a gun raised in
// one or both hands, a crouch behind cover, a flinch when hit, and being knocked flat. Pure pose
// maths on the humanoid rig, no keyframes.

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
  if (a.riding) {
    // astride a motorbike: knees tucked against the tank, leaning over the bars, chin up
    r.thighL.rotation.x = r.thighR.rotation.x = -1.25;
    r.shinL.rotation.x = r.shinR.rotation.x = 1.75;
    r.spine.rotation.x = 0.55;
    r.spine.rotation.y = 0;
    r.head.rotation.x = -0.45;
    r.upperArmL.rotation.x = r.upperArmR.rotation.x = -1.0;
    r.lowerArmL.rotation.x = r.lowerArmR.rotation.x = -0.35;
  }
  if (a.crouch > 0) {
    const c = a.crouch;
    r.hips.position.y -= 0.42 * c;
    r.thighL.rotation.x = lerp(r.thighL.rotation.x, -1.5, c);
    r.thighR.rotation.x = lerp(r.thighR.rotation.x, -0.9, c);
    r.shinL.rotation.x = lerp(r.shinL.rotation.x, 1.9, c);
    r.shinR.rotation.x = lerp(r.shinR.rotation.x, 1.6, c);
    r.spine.rotation.x = lerp(r.spine.rotation.x, 0.35, c);
  }
  if (a.flinch > 0) {
    const f = Math.min(1, a.flinch / 0.22);
    r.spine.rotation.x -= 0.3 * f;
    r.head.rotation.x -= 0.25 * f;
  }
  if (a.aim > 0) {
    // gun hand straight out from the shoulder whatever the spine is doing (the arms hang from
    // it), so the gun stays level through a flinch; two-handed guns bring the left hand under it
    const k = a.aim;
    const lean = r.spine.rotation.x;
    r.upperArmR.rotation.x = lerp(r.upperArmR.rotation.x, -1.5 - lean, k);
    r.upperArmR.rotation.z = lerp(r.upperArmR.rotation.z, 0.12, k);
    r.lowerArmR.rotation.x = lerp(r.lowerArmR.rotation.x, -0.05, k);
    if (a.twoHanded) {
      r.upperArmL.rotation.x = lerp(r.upperArmL.rotation.x, -1.2 - lean, k);
      r.upperArmL.rotation.z = lerp(r.upperArmL.rotation.z, -0.6, k);
      r.lowerArmL.rotation.x = lerp(r.lowerArmL.rotation.x, -0.55, k);
    }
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
