// The radio panel over the car panel whenever Andrei is in a vehicle: the station in its own
// colour with its genre, what is on air (song · artist, the host on the mic, or an ad break),
// and the key that changes station. RADIO OFF when he has switched it off.

export function createRadioPanel(root) {
  const el = document.createElement('div');
  el.className = 'hud-radio';
  el.innerHTML = '<div class="radio-station"><b></b><span></span></div><div class="radio-now"><b></b><span></span></div><div class="radio-hint">Q · NEXT STATION</div>';
  root.appendChild(el);
  const name = el.querySelector('b');
  const genre = el.querySelector('.radio-station span');
  const now = el.querySelector('.radio-now b');
  const artist = el.querySelector('.radio-now span');
  let last = '';
  let coveredAt = -99;
  return {
    // view: radioView() or null; `seated`: Andrei is in a vehicle (OFF shows then); `covered`:
    // the phone is up in the same corner, so the panel steps aside until it is put away and has
    // slid off the screen (its slide takes 0.3 s); `time` is the game clock in seconds
    update(view, seated, covered = false, time = 0) {
      if (covered) coveredAt = time;
      const hidden = covered || time - coveredAt < 0.45;
      const key = hidden ? '' : view ?`${view.name}|${view.now.title}|${view.now.artist}` : seated ? 'off' : '';
      if (key === last) return;
      last = key;
      el.style.display = key ? 'block' : 'none';
      if (!key) return;
      name.textContent = view ? view.name : 'RADIO OFF';
      name.style.color = view?.colour ?? '#9aa6b2';
      genre.textContent = view ? view.genre : '';
      now.textContent = view ? view.now.title : '';
      artist.textContent = view?.now.artist ? ` · ${view.now.artist}` : '';
      el.style.borderRightColor = view?.colour ?? '#555';
    },
  };
}
