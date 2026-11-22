// The side activities on the HUD, in the status column under the cash and the clock: the STREET
// REP bar (level, name, fill to the next level), one tally line of every activity ("FARES 4 ·
// RACES 1/3 · EXPORTS 3/8 · POSTERS 7/24"), and while one is running its panel (the Human Taxi
// meter and clock, or a race's position, checkpoint, time and standings). A race's countdown
// fills the middle of the screen.

export function createActivityPanel(status, root) {
  const rep = document.createElement('div');
  rep.className = 'hud-rep';
  rep.innerHTML = '<div class="rep-head"><b></b><span></span></div><div class="rep-bar"><i></i></div>';
  const tally = document.createElement('div');
  tally.className = 'hud-tally';
  status.insertBefore(tally, status.querySelector('.hud-units'));
  status.insertBefore(rep, tally);
  const panel = document.createElement('div');
  panel.className = 'hud-activity';
  panel.innerHTML = '<div class="act-title"></div><div class="act-lines"></div>';
  status.appendChild(panel);
  const count = document.createElement('div');
  count.className = 'race-count';
  root.appendChild(count);
  const el = {
    repLevel: rep.querySelector('b'), repName: rep.querySelector('span'), repFill: rep.querySelector('.rep-bar i'),
    title: panel.querySelector('.act-title'), lines: panel.querySelector('.act-lines'),
  };
  const last = {};
  const set = (key, node, value, prop = 'textContent') => {
    if (last[key] === value) return;
    last[key] = value;
    node[prop] = value;
  };
  return {
    // view: { rep: repView(), tally: activityTally(), panel: {title, lines, warn} | null, countdown }
    update(view, phoneUp = false) {
      const r = view.rep;
      set('repLevel', el.repLevel, `REP ${r.level}`);
      set('repName', el.repName, r.next ? `${r.name} · ${r.rep.toLocaleString('en-US')}/${r.next.toLocaleString('en-US')}` : `${r.name} · MAX`);
      set('repFill', el.repFill.style, `${Math.round(r.fill * 100)}%`, 'width');
      const t = view.tally;
      set('tally', tally, `FARES ${t.fares} · RACES ${t.racesWon}/${t.races} · EXPORTS ${t.exported}/${t.exports} · POSTERS ${t.posters}/${t.postersOf}`);
      const p = view.panel;
      set('panelShow', panel.style, p && !phoneUp ? '' : 'none', 'display');
      if (p) {
        set('panelTitle', el.title, p.title);
        set('panelLines', el.lines, p.lines.map((l) => `<div>${l}</div>`).join(''), 'innerHTML');
        set('panelWarn', panel, p.warn ? 'hud-activity warn' : 'hud-activity', 'className');
      }
      set('count', count, view.countdown ? String(view.countdown) : '');
      set('countShow', count.style, view.countdown ? '1' : '0', 'opacity');
    },
  };
}
