/**
 * DOM rendering for the skin shop and the daily missions panel.
 * Pure presentation: game.js owns the state and passes callbacks.
 */
import { SKINS } from './progression.js';

export function createMetaUi({ i18n, onSkin, onClaim }) {
  const els = {
    shopCoins: document.getElementById('shop-coins'),
    shopGrid: document.getElementById('shop-grid'),
    missionList: document.getElementById('mission-list'),
  };

  els.shopGrid.addEventListener('click', (e) => {
    const card = e.target.closest ? e.target.closest('.skin-card') : null;
    if (card) onSkin(card.dataset.skin);
  });
  els.missionList.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('.m-claim') : null;
    if (btn && !btn.disabled) onClaim(Number(btn.dataset.index));
  });

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /** classicColors: the creator's edit-mode colours, used by the free 'classic' skin. */
  function renderShop({ wallet, owned, selected, classicColors }) {
    els.shopCoins.textContent = String(wallet);
    els.shopGrid.textContent = '';
    for (const skin of SKINS) {
      const isOwned = owned.includes(skin.id);
      const isSelected = selected === skin.id;
      const card = el('button', 'skin-card');
      card.dataset.skin = skin.id;
      card.classList.toggle('on', isSelected);
      card.classList.toggle('locked', !isOwned && wallet < skin.price);
      const swatch = el('span', 'sw');
      const shirt = el('i', 'sw-shirt');
      const chair = el('i', 'sw-chair');
      shirt.style.background = skin.shirt || classicColors.shirt;
      chair.style.background = skin.chair || classicColors.chair;
      swatch.append(shirt, chair);
      card.append(swatch, el('span', 'skin-tag', isSelected ? '✓' : isOwned ? '' : `🪙 ${skin.price}`));
      els.shopGrid.append(card);
    }
  }

  function flashNotEnough() {
    const box = els.shopCoins.parentElement;
    box.classList.remove('shake');
    void box.offsetWidth; // restart the animation
    box.classList.add('shake');
  }

  function renderMissions(missions) {
    els.missionList.textContent = '';
    missions.list.forEach((m, i) => {
      const done = m.progress >= m.target;
      const row = el('div', 'm-row');
      const text = el('div', 'm-text', i18n.t(`m_${m.type}`, { n: m.target }));
      const bar = el('div', 'm-bar');
      const fill = el('i');
      fill.style.transform = `scaleX(${Math.min(1, m.progress / m.target)})`;
      bar.append(fill);
      const count = el('div', 'm-count', `${m.progress}/${m.target}`);
      const btn = el('button', 'm-claim');
      btn.dataset.index = String(i);
      if (m.claimed) {
        btn.textContent = '✓';
        btn.disabled = true;
      } else {
        btn.textContent = done ? `${i18n.t('claim')} +${m.reward}🪙` : `🪙 ${m.reward}`;
        btn.disabled = !done;
        btn.classList.toggle('ready', done);
      }
      row.append(text, bar, count, btn);
      els.missionList.append(row);
    });
  }

  return { renderShop, renderMissions, flashNotEnough };
}
