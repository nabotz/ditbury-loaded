// Full-screen result cards in Ditbury's own words: BOOKED when the DPD cuffs Andrei, FLATLINED
// when he goes down, each with what it cost and where he wakes up.

export const RESULT_CARDS = {
  booked: { title: 'BOOKED', line: 'DPD Precinct 4. The coffee is free. The bail is not.', colour: '#4da3ff' },
  flatlined: { title: 'FLATLINED', line: 'Ditbury General. Your insurance laughed out loud.', colour: '#ff4d5e' },
};

export function createResultCard(root) {
  const el = document.createElement('div');
  el.className = 'result-card';
  el.innerHTML = '<div class="result-title"></div><div class="result-line"></div><ul class="result-details"></ul>';
  root.appendChild(el);
  return {
    show(kind, details) {
      const card = RESULT_CARDS[kind];
      el.querySelector('.result-title').textContent = card.title;
      el.querySelector('.result-title').style.color = card.colour;
      el.querySelector('.result-line').textContent = card.line;
      const list = el.querySelector('.result-details');
      list.innerHTML = '';
      for (const d of details) {
        const li = document.createElement('li');
        li.textContent = d;
        list.appendChild(li);
      }
      el.classList.add('show');
    },
    hide() { el.classList.remove('show'); },
  };
}
