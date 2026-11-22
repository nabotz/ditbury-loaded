// The STATS page of the pause menu: how much of Ditbury Andrei has done as a ring ("62.5%
// COMPLETE"), a checklist of everything that counts with a bar each (story jobs, street races, the
// export list, posters, fares, Charles's upgrades, the arsenal), and his career in numbers (cash,
// STREET REP, cars stolen, the longest chase, officers downed, the best combo, distance driven,
// nights in a cell).

// completion: completionView(); rep: repView()
export function statsPanelHtml(state, completion, rep) {
  const s = state.stats;
  const pct = completion.percent;
  const checklist = completion.rows.map((r) => {
    const fill = r.of ? Math.min(1, r.done / r.of) : 0;
    return `<li class="${fill >= 1 ? 'full' : ''}"><b>${r.name}</b><span>${r.done}/${r.of}</span><i><u style="width:${Math.round(fill * 100)}%"></u></i></li>`;
  }).join('');
  const career = [
    ['CASH', `$${Math.floor(state.money).toLocaleString('en-US')}`],
    ['STREET REP', `${rep.level} · ${rep.name}`],
    ['CARS STOLEN', s.carsStolen],
    ['LONGEST CHASE', `${Math.floor(s.bestChaseSeconds / 60)}:${String(Math.round(s.bestChaseSeconds % 60)).padStart(2, '0')}`],
    ['OFFICERS DOWNED', s.officersDowned],
    ['DRONES DOWNED', s.dronesDowned ?? 0],
    ['BEST COMBO', state.progress.bestCombo ? `$${state.progress.bestCombo.toLocaleString('en-US')} x${state.progress.bestComboMult}` : '—'],
    ['DISTANCE DRIVEN', `${((state.player.driveDistance ?? 0) / 1000).toFixed(1)} KM`],
    ['HEADSHOTS', s.headshots ?? 0],
    ['BOOKED / FLATLINED', `${s.timesBooked} / ${s.timesFlatlined}`],
  ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  return `<div class="stats-ring" style="--pct:${pct}"><div><b>${pct.toFixed(1)}%</b><span>COMPLETE</span></div></div>
<ul class="stats-list">${checklist}</ul>
<h3>CAREER</h3><table class="stats-career">${career}</table>`;
}
