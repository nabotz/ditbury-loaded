// P3 check: walk and sprint around Old Ditbury and push into walls; Andrei must never end up
// inside a building.
export const query = '?test&seed=1';
export async function run(t) {
  const pos = () => t.eval('(({x, z, speed, gait}) => ({ x: +x.toFixed(2), z: +z.toFixed(2), speed: +speed.toFixed(2), gait: +gait.toFixed(2) }))(__ditbury.state.player)');
  const inside = () => t.eval('!!__ditbury.world.collision.resolveCircle(__ditbury.state.player.x, __ditbury.state.player.z, 0.3)');
  t.log('start', await pos());
  await t.hold({ forward: 1 }, 90);
  t.log('jog north 1.5 s', await pos());
  await t.shot('p3-jog.jpg');
  await t.hold({ back: 1 }, 400);
  t.log('pushed south into the block 6.6 s', await pos(), 'inside wall:', await inside());
  await t.mouse(500, 0);
  await t.hold({ forward: 1, sprint: 1 }, 240);
  t.log('sprint 4 s after turning', await pos(), 'inside wall:', await inside());
  await t.shot('p3-sprint.jpg');
  for (let k = 0; k < 6; k++) {
    await t.mouse(260, 0);
    await t.hold({ forward: 1, sprint: 1 }, 200);
    t.log(`leg ${k}`, await pos(), 'inside wall:', await inside());
  }
  await t.hold({ right: 1 }, 30);
  await t.shot('p3-side.jpg');
}
