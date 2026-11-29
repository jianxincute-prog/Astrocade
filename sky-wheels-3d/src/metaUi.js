/**
 * DOM rendering for the skin shop and the daily missions panel.
 * Pure presentation: game.js owns the state and passes callbacks.
 */
import { SKINS } from './progression.js';
import { prepareRows } from './leaderboard.js';

/** Fills `container` with leaderboard rows (text only, so names can never inject markup). */
export function renderLeaderboardRows(container, entries, userRank, limit, i18n) {
  container.textContent = '';
  for (const row of prepareRows(entries, userRank, limit)) {
    const div = document.createElement('div');
    div.className = row.me ? 'lb-row me' : 'lb-row';
    const left = document.createElement('span');
    left.textContent = `#${row.rank} ${row.name || i18n.t('player')}`;
    const right = document.createElement('span');
    right.textContent = String(row.score);
    div.append(left, right);
    container.append(div);
  }
}

const SKIN_ICONS = { classic: '🕶️', sunny: '☀️', ocean: '🌊', candy: '🍬', neon: '⚡', golden: '👑' };

export function createMetaUi({ i18n, onSkin, onAction, onClaim }) {
  const els = {
    shopCoins: document.getElementById('shop-coins'),
    shopGrid: document.getElementById('shop-grid'),
    missionList: document.getElementById('mission-list'),
    btnAction: document.getElementById('btn-skin-action'),
  };
  els.btnAction.addEventListener('click', () => onAction());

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

  /**
   * equipped = skin in use, preview = skin shown on the 3D model. classicColors: the creator's
   * edit-mode colours, used by the free 'classic' skin.
   */
  function renderShop({ wallet, owned, equipped, preview, classicColors }) {
    els.shopCoins.textContent = String(wallet);
    els.shopGrid.textContent = '';
    for (const skin of SKINS) {
      const isOwned = owned.includes(skin.id);
      const isEquipped = equipped === skin.id;
      const card = el('button', 'skin-card');
      card.dataset.skin = skin.id;
      card.classList.toggle('on', preview === skin.id);
      card.classList.toggle('locked', !isOwned && wallet < skin.price);
      const swatch = el('span', 'sw');
      const shirt = el('i', 'sw-shirt');
      const chair = el('i', 'sw-chair');
      shirt.style.background = skin.shirt || classicColors.shirt;
      chair.style.background = skin.chair || classicColors.chair;
      swatch.append(shirt, chair);
      card.append(
        swatch,
        el('span', 'badge', SKIN_ICONS[skin.id] || ''),
        el('span', 'skin-tag', isEquipped ? '✓' : isOwned ? '' : `🪙 ${skin.price}`)
      );
      els.shopGrid.append(card);
    }

    // Action button for the previewed skin: equip, buy, or already equipped
    const previewSkin = SKINS.find((s) => s.id === preview) || SKINS[0];
    const ownsPreview = owned.includes(previewSkin.id);
    els.btnAction.classList.remove('locked');
    if (equipped === previewSkin.id) {
      els.btnAction.textContent = '✓';
      els.btnAction.disabled = true;
    } else if (ownsPreview) {
      els.btnAction.textContent = i18n.t('equip');
      els.btnAction.disabled = false;
    } else {
      els.btnAction.textContent = `🪙 ${previewSkin.price}`;
      els.btnAction.disabled = false;
      els.btnAction.classList.toggle('locked', wallet < previewSkin.price);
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
