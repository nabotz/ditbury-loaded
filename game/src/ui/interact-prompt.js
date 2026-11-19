// The key to press, floating over whatever Andrei can use right now (see interaction-hint.js):
// a key cap and a word, pinned above the car door or the robotaxi on screen, red when the
// action is a crime, hidden when there is nothing to do.

export function createInteractPrompt(root) {
  const el = document.createElement('div');
  el.className = 'interact';
  el.innerHTML = '<b class="interact-key"></b><span class="interact-text"></span>';
  root.appendChild(el);
  const key = el.querySelector('.interact-key');
  const text = el.querySelector('.interact-text');
  return {
    // prompt: { key, text, crime, screen: {x, y} | null } or null
    update(prompt) {
      const show = !!prompt?.screen;
      el.style.opacity = show ? '1' : '0';
      if (!show) return;
      el.style.left = `${Math.round(prompt.screen.x)}px`;
      el.style.top = `${Math.round(prompt.screen.y)}px`;
      if (key.textContent !== prompt.key) key.textContent = prompt.key;
      if (text.textContent !== prompt.text) text.textContent = prompt.text;
      el.classList.toggle('crime', prompt.crime);
    },
  };
}
