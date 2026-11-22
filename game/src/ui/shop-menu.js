// The counter menu at RICOCHET RICK'S and CHARLES'S WORKSHOP: the shop's name and tag line, one
// row per item with its key, name, a line about it and the price (greyed out when Andrei cannot
// buy it: maxed, or short of cash), his cash, and how to leave.

export function createShopMenu(root) {
  const el = document.createElement('div');
  el.className = 'shop-menu';
  el.innerHTML = '<div class="shop-title"></div><div class="shop-tag"></div><div class="shop-rows"></div><div class="shop-foot"></div>';
  root.appendChild(el);
  const title = el.querySelector('.shop-title');
  const tag = el.querySelector('.shop-tag');
  const rows = el.querySelector('.shop-rows');
  const foot = el.querySelector('.shop-foot');
  let last = '';
  return {
    // shop: { title, tag, rows: [{ key, name, detail, price, state }], cash } or null
    update(shop) {
      const html = shop ? JSON.stringify(shop) : '';
      if (html === last) return;
      last = html;
      el.classList.toggle('show', !!shop);
      if (!shop) return;
      title.textContent = shop.title;
      tag.textContent = shop.tag;
      rows.innerHTML = shop.rows.map((r) => {
        const off = r.state !== 'buy' || r.price > shop.cash;
        const price = r.state === 'max' ? '—' : `$${r.price.toLocaleString('en-US')}`;
        return `<div class="shop-row${off ? ' off' : ''}"><b>${r.key}</b><div><div class="shop-name">${r.name}</div><div class="shop-detail">${r.detail}</div></div><span>${price}</span></div>`;
      }).join('');
      foot.textContent = `CASH $${Math.floor(shop.cash).toLocaleString('en-US')} · 1-4 BUY · E LEAVE`;
    },
  };
}
