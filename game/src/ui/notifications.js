// The feed under the objective: short cards for what just happened ("CARJACKED · Velora Pendant",
// "HEAT LOST", texts from Charles). Each card lives a few seconds; at most two are shown (the job
// box and the combo sit above them, the radar below). A card
// with a `key` replaces the newest card with the same key (three stars in a row are one WANTED
// card that climbs, not three cards).

const LIFETIME = 5;

export function createNotificationFeed(el) {
  const cards = [];
  return {
    push(title, body = '', kind = 'info', now = 0, key = null) {
      const same = key && cards.find((c) => c.key === key);
      if (same) {
        same.card.firstChild.textContent = title;
        same.card.lastChild.textContent = body;
        same.born = now;
        return;
      }
      const card = document.createElement('div');
      card.className = `feed-card feed-${kind}`;
      card.innerHTML = '<b></b><span></span>';
      card.firstChild.textContent = title;
      card.lastChild.textContent = body;
      el.prepend(card);
      cards.unshift({ card, born: now, key });
      while (cards.length > 2) cards.pop().card.remove();
    },
    // every card off at once (a staged scene starts with a clean column)
    clear() {
      for (const c of cards) c.card.remove();
      cards.length = 0;
    },
    update(now) {
      for (let i = cards.length - 1; i >= 0; i--) {
        const age = now - cards[i].born;
        if (age > LIFETIME || age < 0) { cards[i].card.remove(); cards.splice(i, 1); } else cards[i].card.style.opacity = String(Math.min(1, (LIFETIME - age) * 2));
      }
      // a card that does not fit whole in the column above the radar waits, rather than show cut off
      const room = el.offsetParent?.clientHeight ?? Infinity;
      for (const c of cards) c.card.style.visibility = c.card.offsetTop + c.card.offsetHeight <= room ? '' : 'hidden';
    },
  };
}
