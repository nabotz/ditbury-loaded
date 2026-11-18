// The title screen's camera: a slow circle high over Downtown, HYPERFLOP Tower in the middle of
// the frame and the bay sliding past behind it.

export function flyoverCamera(camera, t, focus) {
  const a = t * 0.03 + 2.35;
  const r = 470;
  camera.position.set(focus.x + Math.sin(a) * r, 175 + Math.sin(t * 0.07) * 15, focus.z + Math.cos(a) * r);
  camera.lookAt(focus.x, 70, focus.z);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
}
