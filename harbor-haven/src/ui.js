// DOM overlay: HUD, toolbar, palette, menus and screens.
import { TOOLS, ZONES } from './logic/tasks.js';
import { getLang, t, money, LANG_NAMES } from './i18n.js';
import { TOOL_COLORS } from './world/markers.js';
import { DAILY, PAINTS, PLATES, BADGES, RANKS } from './meta.js';

const icon = (tool) => lib.getAsset(`icon_${tool}`)?.url || '';

// T('key') marks static text so relabel() can swap it when the language changes
const T = (k) => ({ k });
const h = (tag, cls, parent, html) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html && typeof html === 'object') { el.dataset.i18n = html.k; el.innerHTML = t(html.k); }
  else if (html != null) el.innerHTML = html;
  if (parent) parent.appendChild(el);
  return el;
};

export class UI {
  constructor(root, handlers) {
    this.root = root;
    this.handlers = handlers;
    this.touch = h('div', 'touch-surface', root);
    this.joyBase = h('div', 'joy-base', root);
    for (const d of ['up', 'right', 'down', 'left']) h('i', `joy-arrow ${d}`, this.joyBase);
    this.joyKnob = h('div', 'joy-knob', this.joyBase);
    // mouse-and-keyboard players move with WASD: no stick for them
    if (lib.shouldUseTouchControls && !lib.shouldUseTouchControls()) root.classList.add('desktop');

    this.hud = h('div', 'hud hidden', root);
    const top = h('div', 'hud-top', this.hud);
    const prog = h('div', 'progress-pill', top);
    h('div', 'progress-house', prog, '⚓');
    const bar = h('div', 'progress-bar', prog);
    this.progFill = h('div', 'progress-fill', bar);
    this.progText = h('div', 'progress-text', prog, '0%');
    this.coins = h('div', 'coin-pill', top, '$0');
    this.findBtn = h('button', 'round-btn', top, '🔍');
    this.menuBtn = h('button', 'round-btn', top, '☰');
    // what's left to do where the player stands; tap to point at the nearest job
    this.objectives = h('button', 'objective-strip', this.hud);
    this.objectives.addEventListener('pointerdown', (e) => { e.stopPropagation(); handlers.onFind(); });
    this.carry = h('div', 'carry-chip hidden', this.hud);

    this.viewmodel = h('img', 'viewmodel', this.hud);
    this.crosshair = h('div', 'crosshair', this.hud);
    this.chip = h('button', 'target-chip hidden', this.hud);
    this.chipRing = h('div', 'chip-ring', this.chip);
    this.chipIcon = h('img', 'chip-icon', this.chip);
    this.chipLabel = h('span', 'chip-label', this.chip);
    this.chipSteps = h('span', 'chip-steps', this.chip);
    this.chipBar = h('div', 'chip-bar', this.chip);
    this.chipFill = h('div', 'chip-fill', this.chipBar);
    this.ui = {};

    this.palette = h('div', 'palette hidden', this.hud);
    this.actionBtn = h('button', 'action-btn', this.hud);
    this.actionIcon = h('img', '', this.actionBtn);
    this.toolbar = h('div', 'toolbar', this.hud);
    this.toolBtns = TOOLS.map((tool, i) => {
      const b = h('button', 'tool-btn', this.toolbar);
      const img = h('img', '', b);
      img.src = icon(tool);
      img.alt = t(`tool.${tool}`);
      h('span', 'tool-name', b, T(`tool.${tool}`));
      h('b', 'tool-key', b, `${i + 1}`);
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); handlers.onTool(i); });
      return b;
    });
    this.floatLayer = h('div', 'float-layer', root);
    // warm the cache so the gripping hand never flickers on the first pick-up
    const grip = lib.getAsset('vm_hand_grip');
    if (grip) new Image().src = grip.url;
    this.toast = h('div', 'toast hidden', root);
    this.beaconHint = null;

    // hold to work; drag the held thumb to sweep the aim across a surface
    let act = null;
    this.actionBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      act = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { this.actionBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      handlers.onAction(true);
    });
    this.actionBtn.addEventListener('pointermove', (e) => {
      if (!act || e.pointerId !== act.id) return;
      handlers.onActionDrag(e.clientX - act.x, e.clientY - act.y);
      act.x = e.clientX;
      act.y = e.clientY;
    });
    const release = (e) => { if (act && e.pointerId === act.id) { act = null; handlers.onAction(false); } };
    this.actionBtn.addEventListener('pointerup', release);
    this.actionBtn.addEventListener('pointercancel', release);
    this.actionBtn.addEventListener('lostpointercapture', release);
    this.chip.addEventListener('pointerdown', (e) => { e.stopPropagation(); handlers.onChip(); });
    this.menuBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); handlers.onMenu(); });
    this.findBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); handlers.onFind(); });

    this.buildTitle();
    this.buildModes();
    this.buildPause();
    this.buildSettings();
    this.buildWin();
    this.buildBoard();
    this.buildLog();
    this.buildDaily();
    this.buildCutscene();
    this.fader = h('div', 'fader', root);
  }

  /** Main menu: the live 3D harbor behind a logo, two status chips, two corner icons and a single PLAY. */
  buildTitle() {
    const s = (this.title = h('div', 'screen title-screen harbor-title', this.root));
    h('div', 'title-vignette', s);
    const top = h('div', 'title-top', s);
    const chips = h('div', 'title-chips', top);
    this.titleCoins = h('div', 'title-chip coin', chips, '$0');
    this.titleHarbor = h('div', 'title-chip harbor', chips, '⚓ #1');
    this.titleShells = h('div', 'title-chip shell', chips, '🐚 0');
    const icons = h('div', 'title-icons', top);
    const lg = h('button', 'icon-btn log-btn', icons, '📖');
    this.logDot = h('i', 'dot hidden', lg);
    lg.addEventListener('click', () => this.handlers.onLog());
    const lb = h('button', 'icon-btn', icons, '🏆');
    lb.addEventListener('click', () => this.handlers.onBoard());
    const st = h('button', 'icon-btn', icons, '⚙️');
    st.addEventListener('click', () => this.handlers.onSettings());
    const logo = h('div', 'title-logo title-name', s);
    h('span', 'tn-1', logo, 'HARBOR');
    h('span', 'tn-2', logo, 'HAVEN');
    h('b', 'sub-badge', logo, 'BOAT RESTORER 3D');
    this.titlePlate = h('button', 'rank-plate plate-rope', s, '');
    this.titlePlate.addEventListener('click', () => this.handlers.onLog());
    const bottom = h('div', 'title-bottom', s);
    this.playBtn = h('button', 'big-btn play-btn', bottom, T('ui.play'));
    h('i', 'shine', this.playBtn);
    this.playBtn.addEventListener('click', () => this.handlers.onPlay());
    for (const b of [lg, lb, st, this.playBtn]) b.addEventListener('pointerdown', () => b.classList.add('press'));
    for (const b of [lg, lb, st, this.playBtn]) for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => b.classList.remove('press'));
  }

  /** Chips on the main menu and the continue card on the mode sheet. */
  setTitleInfo(coins, house, pct) {
    this.titleCoins.textContent = `💰 ${money(coins)}`;
    this.titleHarbor.textContent = `⚓ #${house}`;
    this.info = { coins, house, pct };
    if (!this.modeMain) return;
    const fresh = coins === 0 && house === 1 && pct === 0;
    this.modeHarbor.textContent = t('mode.harborN', house);
    this.modePct.textContent = `${pct}%`;
    this.modeFill.style.transform = `scaleX(${pct / 100})`;
    this.modeGo.textContent = t(fresh ? 'mode.start' : 'mode.continue');
    this.modeNew.classList.toggle('hidden', fresh);
  }

  /** PLAY opens this sheet: the live mode up top, the modes still in the works under a COMING SOON ribbon. */
  buildModes() {
    const s = (this.modes = h('div', 'screen mode-screen hidden', this.root));
    const back = h('div', 'mode-backdrop', s);
    back.addEventListener('click', () => this.handlers.onModeBack());
    const sheet = h('div', 'mode-sheet', s);
    const head = h('div', 'mode-head', sheet);
    const bk = h('button', 'icon-btn', head, '←');
    bk.addEventListener('click', () => this.handlers.onModeBack());
    h('h2', '', head, T('mode.pick'));
    const grid = h('div', 'mode-grid', sheet);
    const art = (el, id) => { const a = lib.getAsset(id); if (a) el.style.backgroundImage = `url(${a.url})`; };

    const main = (this.modeMain = h('div', 'mode-card main', grid));
    art(h('div', 'mode-art', main), 'mode_harbor');
    h('div', 'mode-tag', main, '⚓');
    const body = h('div', 'mode-body', main);
    h('div', 'mode-name', body, T('mode.harbor'));
    h('div', 'mode-desc', body, T('mode.harborDesc'));
    const prog = h('div', 'mode-prog', body);
    this.modeHarbor = h('span', 'mode-n', prog, '');
    const bar = h('div', 'mode-bar', prog);
    this.modeFill = h('div', 'mode-fill', bar);
    this.modePct = h('span', 'mode-pct', prog, '0%');
    const row = h('div', 'mode-row', body);
    this.modeGo = h('button', 'big-btn mode-go', row, '');
    h('i', 'shine', this.modeGo);
    this.modeGo.addEventListener('click', (e) => { e.stopPropagation(); this.handlers.onStartMode('harbor'); });
    main.addEventListener('click', () => this.handlers.onStartMode('harbor'));
    this.modeNew = h('button', 'mode-new', row, T('mode.newGame'));
    this.modeNew.addEventListener('click', (e) => { e.stopPropagation(); this.modeConfirm.classList.remove('hidden'); });

    for (const [id, icon] of [['workshop', '🛠'], ['daily', '🌊'], ['free', '🎨']]) {
      const c = h('div', 'mode-card soon', grid);
      art(h('div', 'mode-art', c), `mode_${id}`);
      h('div', 'mode-tag', c, icon);
      h('div', 'mode-lock', c, '🔒');
      const rb = h('div', 'ribbon', c);
      h('span', '', rb, T('mode.soon'));
      const cb = h('div', 'mode-body', c);
      h('div', 'mode-name', cb, T(`mode.${id}`));
      h('div', 'mode-desc', cb, T(`mode.${id}Desc`));
      c.addEventListener('click', () => {
        c.classList.remove('nope');
        void c.offsetWidth;
        c.classList.add('nope');
        this.handlers.onSoon(id);
      });
    }

    // starting over asks once, inside the sheet
    this.modeConfirm = h('div', 'mode-confirm hidden', sheet);
    const box = h('div', 'card', this.modeConfirm);
    h('div', 'reset-warning', box, T('mode.newSure'));
    const yes = h('button', 'menu-btn danger', box, T('mode.yes'));
    const no = h('button', 'menu-btn', box, T('mode.no'));
    no.addEventListener('click', () => this.modeConfirm.classList.add('hidden'));
    yes.addEventListener('click', () => { this.modeConfirm.classList.add('hidden'); this.handlers.onNewGame(); });
    if (this.info) this.setTitleInfo(this.info.coins, this.info.house, this.info.pct);
  }

  /** Pause: four big choices. Tasks open in place; settings and the leaderboard are their own sheets. */
  buildPause() {
    const s = (this.pause = h('div', 'screen modal hidden pause-screen', this.root));
    const card = h('div', 'card pause-card', s);
    h('div', 'card-rivets', card);
    h('h2', '', card, T('ui.pause'));
    this.pauseMain = h('div', 'menu-col', card);
    const resume = h('button', 'big-btn', this.pauseMain, T('ui.resume'));
    resume.addEventListener('click', () => this.handlers.onResume());
    const tasks = h('button', 'menu-btn', this.pauseMain, T('ui.tasks'));
    tasks.addEventListener('click', () => { this.pauseMain.classList.add('hidden'); this.taskList.classList.remove('hidden'); });
    const st = h('button', 'menu-btn', this.pauseMain, T('ui.settings'));
    st.addEventListener('click', () => this.handlers.onSettings());
    const home = h('button', 'menu-btn', this.pauseMain, T('ui.home'));
    home.addEventListener('click', () => this.handlers.onHome());

    this.taskList = h('div', 'tasks-panel hidden', card);
    this.tasksSum = h('div', 'tasks-sum', this.taskList, '');
    this.taskRows = h('div', 'task-rows', this.taskList);
    const back = h('button', 'menu-btn', this.taskList, T('ui.back'));
    back.addEventListener('click', () => { this.taskList.classList.add('hidden'); this.pauseMain.classList.remove('hidden'); });
  }

  /** A bottom sheet with a back arrow and a title (settings, leaderboard). */
  sheet(cls, titleKey, onBack) {
    const s = h('div', `screen mode-screen sheet-top hidden ${cls}`, this.root);
    h('div', 'mode-backdrop', s).addEventListener('click', onBack);
    const panel = h('div', 'mode-sheet', s);
    const head = h('div', 'mode-head', panel);
    h('button', 'icon-btn', head, '←').addEventListener('click', onBack);
    h('h2', '', head, T(titleKey));
    return { s, panel };
  }

  /** Settings: four tabs (audio, graphics, language, controls); every change applies at once. */
  buildSettings() {
    const { s, panel } = this.sheet('settings-screen', 'ui.settings', () => this.handlers.onSettingsClose());
    this.settings = s;
    const tabs = h('div', 'tabs', panel);
    const body = h('div', 'tab-body', panel);
    this.tabs = {};
    for (const [id, ic, key] of [['audio', '🔊', 'set.audio'], ['gfx', '🖥', 'set.graphics'], ['lang', '🌐', 'set.language'], ['ctrl', '🎮', 'set.controls']]) {
      const b = h('button', 'tab', tabs);
      h('span', 'tab-ic', b, ic);
      h('span', 'tab-lb', b, T(key));
      b.addEventListener('click', () => { this.handlers.onTick(); this.setTab(id); });
      this.tabs[id] = { b, pane: h('div', 'pane hidden', body) };
    }
    const P = (id) => this.tabs[id].pane;
    this.sl = {};
    this.sl.music = this.slider(P('audio'), '🎵', 'set.music', 0, 100, 5, (v) => this.handlers.onPref('music', v / 100), (v) => `${v}%`);
    this.sl.sfx = this.slider(P('audio'), '🔔', 'set.sfx', 0, 100, 5, (v) => this.handlers.onPref('sfx', v / 100), (v) => `${v}%`);
    const grid = h('div', 'gfx-grid', P('gfx'));
    this.gfxCards = {};
    for (const [lv, ic] of [['low', '🔋'], ['mid', '⚖️'], ['high', '✨']]) {
      const c = h('button', 'gfx-card', grid);
      h('div', 'gfx-ic', c, ic);
      h('div', 'gfx-name', c, T(`gfx.${lv}`));
      h('div', 'gfx-desc', c, T(`gfx.${lv}Desc`));
      c.addEventListener('click', () => this.handlers.onGfx(lv));
      this.gfxCards[lv] = c;
    }
    const lg = h('div', 'lang-grid', P('lang'));
    for (const [code, name] of LANG_NAMES) {
      const b = h('button', 'lang-opt', lg, name);
      b.dataset.lang = code;
      b.addEventListener('click', () => this.handlers.onLang(code));
    }
    this.tg = {};
    this.tg.markers = this.toggle(P('ctrl'), '📍', 'set.markers', () => this.handlers.onMarkers());
    this.sl.look = this.slider(P('ctrl'), '👀', 'set.look', 50, 200, 10, (v) => this.handlers.onPref('look', v / 100), (v) => `×${(v / 100).toFixed(1)}`);
    this.tg.vibrate = this.toggle(P('ctrl'), '📳', 'set.vibrate', () => this.handlers.onPref('vibrate'));
    this.setTab('audio');
  }

  setTab(id) {
    for (const [k, t2] of Object.entries(this.tabs)) {
      t2.b.classList.toggle('on', k === id);
      t2.pane.classList.toggle('hidden', k !== id);
    }
  }

  slider(parent, ic, key, min, max, step, onInput, fmt) {
    const row = h('div', 'set-row', parent);
    h('span', 'set-ic', row, ic);
    h('span', 'set-lb', row, T(key));
    const val = h('span', 'set-val', row, '');
    const input = h('input', 'set-slider', row);
    Object.assign(input, { type: 'range', min, max, step });
    const paint = () => { val.textContent = fmt(+input.value); input.style.setProperty('--p', `${((input.value - min) / (max - min)) * 100}%`); };
    input.addEventListener('input', () => { paint(); onInput(+input.value); });
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    return { set: (v) => { input.value = v; paint(); } };
  }

  toggle(parent, ic, key, onClick) {
    const row = h('button', 'set-row toggle-row', parent);
    h('span', 'set-ic', row, ic);
    h('span', 'set-lb', row, T(key));
    const sw = h('span', 'switch', row);
    h('i', '', sw);
    row.addEventListener('click', onClick);
    return { set: (on) => row.classList.toggle('on', !!on) };
  }

  /** Reflect the current settings in every control. p: { music, sfx, look, vibrate, markers, gfx } */
  syncSettings(p) {
    this.sl.music.set(Math.round(p.music * 100));
    this.sl.sfx.set(Math.round(p.sfx * 100));
    this.sl.look.set(Math.round(p.look * 100));
    this.tg.markers.set(p.markers);
    this.tg.vibrate.set(p.vibrate);
    this.setGfx(p.gfx);
  }

  /** Win card: a slammed RESTORED stamp, the before/after photo, the reward counting up, then next / share. */
  buildWin() {
    const s = (this.win = h('div', 'screen modal hidden win-screen', this.root));
    this.winRays = h('div', 'win-rays', s);
    const card = (this.winCard = h('div', 'card win-card', s));
    h('div', 'card-rivets', card);
    h('div', 'sold-stamp', card, T('win.stamp'));
    h('h2', '', card, T('win.title'));
    const ba = (this.winBA = h('div', 'win-ba', card));
    this.winImg = h('img', '', ba);
    this.winLine = h('i', 'ba-line', ba);
    h('b', 'ba-tag before', ba, T('cut.before'));
    h('b', 'ba-tag after', ba, T('cut.after'));
    const stats = h('div', 'win-stats', card);
    const r1 = h('div', 'win-stat', stats);
    h('span', '', r1, T('win.sale'));
    this.winSale = h('b', 'count', r1, '$0');
    const r2 = h('div', 'win-stat', stats);
    h('span', '', r2, T('win.total'));
    this.winTotal = h('b', '', r2, '$0');
    this.winExtra = h('div', 'win-extra', card);
    const row = h('div', 'win-row', card);
    const go = h('button', 'big-btn', row, T('win.next'));
    h('i', 'shine', go);
    go.addEventListener('click', () => this.handlers.onWinClose());
    const sh = h('button', 'share-btn', row, T('ui.share'));
    sh.addEventListener('click', () => this.handlers.onShare('win'));
    this.confetti = h('div', 'confetti', s);
  }

  /** Fill the win card. shot: a canvas grabbed mid-wipe (or null); split: where the wipe stood in it (0..1). */
  setWin({ sale, total, shot, split, shells = 0, rankUp = null, badges = [] }) {
    this.winData = { sale, total };
    this.winExtra.innerHTML = '';
    if (rankUp) h('div', 'win-rankup', this.winExtra, `⬆ ${t('rank.up')} <b>${t('rank.' + rankUp)}</b>`);
    if (shells) h('span', 'win-chip shell', this.winExtra, `+${shells} 🐚`);
    for (const b of badges) h('span', 'win-chip badge', this.winExtra, `${b.ic} ${t('badge.' + b.id)}`);
    this.winExtra.classList.toggle('hidden', !this.winExtra.children.length);
    this.winSale.textContent = money(0);
    this.winTotal.textContent = money(total - sale);
    this.winBA.classList.toggle('hidden', !shot);
    if (!shot) return;
    // cover-crop the frame into a 16:9 thumbnail and keep the wipe line where it was
    const W = 640, Hh = 300;
    const c = document.createElement('canvas');
    c.width = W; c.height = Hh;
    const k = Math.max(W / shot.width, Hh / shot.height);
    const dw = shot.width * k, dh = shot.height * k;
    const dx = (W - dw) / 2;
    c.getContext('2d').drawImage(shot, dx, (Hh - dh) / 2, dw, dh);
    this.winImg.src = c.toDataURL('image/jpeg', 0.82);
    const x = Math.max(0.08, Math.min(0.92, (dx + split * dw) / W));
    this.winLine.style.left = `${(x * 100).toFixed(1)}%`;
  }

  /** Reward ticks up from zero, then the total rolls over. */
  countUp() {
    if (!this.winData) return;
    const { sale, total } = this.winData;
    const start = performance.now() + 650;
    const dur = this.lowFx ? 300 : 1100;
    const step = (now) => {
      if (this.screen !== 'win') return;
      const k = Math.max(0, Math.min(1, (now - start) / dur));
      const e = 1 - Math.pow(1 - k, 3);
      this.winSale.textContent = money(sale * e);
      this.winTotal.textContent = money(total - sale + sale * e);
      if (k < 1) requestAnimationFrame(step);
      else { this.winSale.classList.remove('done'); void this.winSale.offsetWidth; this.winSale.classList.add('done'); }
    };
    requestAnimationFrame(step);
  }

  /** Leaderboard: a podium for the top three, the rest below, and the player's own card pinned at the bottom. */
  buildBoard() {
    const { s, panel } = this.sheet('board-screen', 'ui.boardTitle', () => this.handlers.onBoardClose());
    this.board = s;
    const tabs = h('div', 'tabs board-tabs', panel);
    const g = h('button', 'tab on', tabs);
    h('span', 'tab-ic', g, '🌍');
    h('span', 'tab-lb', g, T('board.global'));
    const f = h('button', 'tab soon-tab', tabs);
    h('span', 'tab-ic', f, '👥');
    h('span', 'tab-lb', f, T('board.friends'));
    h('b', 'soon-chip', f, T('mode.soon'));
    f.addEventListener('click', () => this.handlers.onSoon('friends'));
    this.podium = h('div', 'podium', panel);
    this.boardList = h('div', 'board-list', panel);
    const you = h('div', 'board-you', panel);
    this.youAvatar = h('span', 'board-avatar', you, '★');
    const yt = h('div', 'you-text', you);
    h('div', 'you-label', yt, T('ui.you'));
    this.youPlate = h('span', 'rank-plate small plate-rope', yt, '');
    this.youLine = h('div', 'you-line', yt, '');
    const sh = h('button', 'share-btn', you, T('ui.share'));
    sh.addEventListener('click', () => this.handlers.onShare('board'));
  }

  /** entries: [{ username, profilePicture, score }] | null while loading */
  showBoard(entries, userRank, myScore) {
    this.board.classList.remove('hidden');
    this.title.classList.add('dim', 'deep');
    this.podium.innerHTML = '';
    const avatar = (parent, e) => {
      const av = h('span', 'board-avatar', parent);
      if (e && e.profilePicture) av.style.backgroundImage = `url(${e.profilePicture})`;
      else av.textContent = e ? (e.username || '?').slice(0, 1).toUpperCase() : '·';
      return av;
    };
    this.youLine.innerHTML = `<b>${userRank ? `#${userRank}` : '—'}</b> · ${money(myScore)}`;
    if (!entries) { this.boardList.innerHTML = `<div class="board-empty">${t('ui.loading')}</div>`; return; }
    if (!entries.length) { this.boardList.innerHTML = `<div class="board-empty">${t('ui.empty')}</div>`; return; }
    for (const i of [1, 0, 2]) {
      const e = entries[i];
      const col = h('div', `pod pod${i + 1}` + (e ? '' : ' empty'), this.podium);
      h('div', 'pod-medal', col, ['🥇', '🥈', '🥉'][i]);
      avatar(col, e);
      h('div', 'pod-name', col).textContent = e ? e.username || '—' : '—';
      h('div', 'pod-score', col, e ? money(e.score || 0) : '');
      h('div', 'pod-block', col, `${i + 1}`);
    }
    this.boardList.innerHTML = '';
    entries.slice(3).forEach((e, k) => {
      const row = h('div', 'board-row', this.boardList);
      h('span', 'board-rank', row, `${k + 4}`);
      avatar(row, e);
      h('span', 'board-name', row).textContent = e.username || '—';
      h('span', 'board-score', row, money(e.score || 0));
    });
  }

  /** Title plate, shell chip, logbook dot and (when open) the logbook itself. v: { meta, daily, rank, coins, palette } */
  setMeta(v) {
    this.metaView = v;
    const { meta, rank, daily } = v;
    this.titleShells.textContent = `🐚 ${meta.shells}`;
    this.titlePlate.className = `rank-plate plate-${meta.plate}`;
    this.titlePlate.innerHTML = `<i>⚓</i>${t('rank.' + rank.id)}`;
    this.logDot.classList.toggle('hidden', !daily.due);
    if (this.youPlate) { this.youPlate.className = `rank-plate small plate-${meta.plate}`; this.youPlate.textContent = t('rank.' + rank.id); }
    if (!this.log.classList.contains('hidden')) this.renderLog();
    if (!this.daily.classList.contains('hidden')) this.renderDaily();
  }

  /** Harbor Logbook: career log with rank and daily streak, badges, and the shell locker. */
  buildLog() {
    const { s, panel } = this.sheet('log-screen', 'log.title', () => this.handlers.onLogClose());
    this.log = s;
    const tabs = h('div', 'tabs', panel);
    const body = h('div', 'tab-body', panel);
    this.logTabs = {};
    for (const [id, ic, key] of [['log', '📜', 'log.tabLog'], ['badges', '🏅', 'log.tabBadges'], ['locker', '🎨', 'log.tabLocker']]) {
      const b = h('button', 'tab', tabs);
      h('span', 'tab-ic', b, ic);
      h('span', 'tab-lb', b, T(key));
      b.addEventListener('click', () => { this.handlers.onTick(); this.logTab = id; this.renderLog(); });
      this.logTabs[id] = { b, pane: h('div', 'pane hidden', body) };
    }
    this.logTab = 'log';
  }

  showLog(tab) {
    if (tab) this.logTab = tab;
    this.log.classList.remove('hidden');
    this.title.classList.add('dim', 'deep');
    this.renderLog();
  }

  hideLog() {
    this.log.classList.add('hidden');
    this.title.classList.remove('deep');
    if (this.screen === 'title') this.title.classList.remove('dim');
  }

  streakStrip(parent, daily) {
    const strip = h('div', 'streak-strip', parent);
    // claimed days of the current 7-day cycle are ticked, today's is lit
    const doneUpTo = daily.due ? daily.day - 1 : daily.day;
    DAILY.forEach((amt, i) => {
      const d = h('div', 'streak-day' + (i <= doneUpTo ? ' got' : '') + (daily.due && i === daily.day ? ' today' : '') + (i === 6 ? ' big' : ''), strip);
      h('span', 'sd-n', d, t('daily.day', i + 1));
      h('span', 'sd-ic', d, i <= doneUpTo ? '✔' : i === 6 ? '🎁' : '🐚');
      h('b', 'sd-amt', d, `${amt}`);
    });
    return strip;
  }

  renderLog() {
    const v = this.metaView;
    if (!v) return;
    const { meta, rank, daily, coins } = v;
    for (const [k, x] of Object.entries(this.logTabs)) { x.b.classList.toggle('on', k === this.logTab); x.pane.classList.toggle('hidden', k !== this.logTab); }
    const P = this.logTabs[this.logTab].pane;
    P.innerHTML = '';
    if (this.logTab === 'log') {
      const rc = h('div', 'rank-card', P);
      h('div', `rank-plate big plate-${meta.plate}`, rc, `<i>⚓</i>${t('rank.' + rank.id)}`);
      const steps = h('div', 'rank-steps', rc);
      RANKS.forEach((r, i) => h('i', i <= rank.i ? 'on' : '', steps));
      const bar = h('div', 'mode-bar rank-bar', rc);
      h('div', 'mode-fill', bar).style.transform = `scaleX(${rank.prog})`;
      h('div', 'rank-next', rc, rank.next ? t('rank.next', t('rank.' + rank.next)).replace('{n}', rank.left) : t('rank.max'));
      const dc = h('div', 'daily-card', P);
      const dh = h('div', 'daily-head', dc);
      h('b', '', dh, `🔥 ${t('daily.streak', daily.streak)}`);
      if (daily.due) {
        const cb = h('button', 'big-btn small claim-btn', dh, `${t('daily.claim')} +${daily.amount} 🐚`);
        cb.addEventListener('click', () => this.handlers.onClaim());
      } else h('span', 'daily-later', dh, t('daily.later'));
      this.streakStrip(dc, daily);
      const st = h('div', 'log-stats', P);
      for (const [ic, key, val] of [['⚓', 'log.harbors', meta.sold], ['💰', 'log.earned', money(coins)], ['🧽', 'log.jobs', meta.tasks], ['🔥', 'log.best', meta.best]]) {
        const c = h('div', 'log-stat', st);
        h('span', 'ls-ic', c, ic);
        h('b', '', c, `${val}`);
        h('span', 'ls-lb', c, t(key));
      }
      const list = h('div', 'log-list', P);
      if (!meta.log.length) h('div', 'log-empty', list, t('log.empty'));
      for (const e of [...meta.log].reverse()) {
        const row = h('div', 'log-row', list);
        h('span', 'lr-n', row, t('mode.harborN', e.h));
        h('span', 'lr-d', row, e.d || '');
        h('b', '', row, money(e.s));
      }
    } else if (this.logTab === 'badges') {
      h('div', 'log-sub', P, t('log.badgeCount').replace('{n}', meta.badges.length).replace('{m}', BADGES.length));
      const g = h('div', 'badge-grid', P);
      for (const b of BADGES) {
        const got = meta.badges.includes(b.id);
        const c = h('div', 'badge-card' + (got ? ' got' : ''), g);
        h('div', 'bc-ic', c, got ? b.ic : '🔒');
        h('b', '', c, t('badge.' + b.id));
        h('span', 'bc-desc', c, t('badge.' + b.id + 'D'));
        h('span', 'bc-reward', c, got ? '✔' : `+${b.shells} 🐚`);
      }
    } else {
      h('div', 'locker-bal', P, `🐚 <b>${meta.shells}</b>`);
      h('h3', 'locker-h', P, t('lock.paints'));
      const pg = h('div', 'locker-grid', P);
      for (const p of PAINTS) this.lockerItem(pg, 'paint', p, meta, `<i class="li-swatch" style="background:${p.c}"></i>`);
      h('h3', 'locker-h', P, t('lock.plates'));
      const lg = h('div', 'locker-grid plates', P);
      for (const p of PLATES) this.lockerItem(lg, 'plate', p, meta, `<i class="rank-plate small plate-${p.id}">${t('plate.' + p.id)}</i>`);
    }
  }

  lockerItem(parent, kind, item, meta, art) {
    const owned = (kind === 'paint' ? meta.paints : meta.plates).includes(item.id);
    const c = h('div', 'locker-item' + (owned ? ' owned' : ''), parent);
    h('div', 'li-art', c, art);
    let label, cls = 'li-btn', on = null;
    if (kind === 'plate' && meta.plate === item.id) { label = t('lock.inUse'); cls += ' using'; }
    else if (owned) { label = kind === 'paint' ? t('lock.inPalette') : t('lock.use'); if (kind === 'plate') on = () => this.handlers.onEquip(item.id); else cls += ' using'; }
    else if (item.rank != null) { label = `🔒 ${t('rank.' + RANKS[item.rank].id)}`; cls += ' locked'; }
    else { label = `${item.cost} 🐚`; cls += meta.shells >= item.cost ? ' buy' : ' poor'; on = () => this.handlers.onBuy(kind, item.id); }
    const b = h('button', cls, c, label);
    if (on) b.addEventListener('click', on);
  }

  /** Daily reward pop-up: the 7-day strip and one CLAIM button. */
  buildDaily() {
    const s = (this.daily = h('div', 'screen modal hidden daily-screen', this.root));
    h('div', 'mode-backdrop', s).addEventListener('click', () => this.handlers.onDailyClose());
    const card = h('div', 'card daily-pop', s);
    h('div', 'card-rivets', card);
    h('div', 'daily-gift', card, '🎁');
    h('h2', '', card, T('daily.title'));
    this.dailyBody = h('div', 'daily-body', card);
  }

  renderDaily() {
    const v = this.metaView;
    if (!v) return;
    const { daily } = v;
    const B = this.dailyBody;
    B.innerHTML = '';
    h('div', 'daily-sub', B, `🔥 ${t('daily.streak', daily.streak)}`);
    this.streakStrip(B, daily);
    if (this.dailyClaimed) {
      h('div', 'daily-got', B, `+${this.dailyClaimed} 🐚`);
      h('div', 'daily-later', B, t('daily.later'));
      const ok = h('button', 'big-btn', B, t('daily.ok'));
      ok.addEventListener('click', () => this.handlers.onDailyClose());
    } else {
      const cb = h('button', 'big-btn claim-btn', B, `${t('daily.claim')} +${daily.amount} 🐚`);
      h('i', 'shine', cb);
      cb.addEventListener('click', () => this.handlers.onClaim());
    }
  }

  showDaily(claimed = 0) {
    this.dailyClaimed = claimed;
    this.daily.classList.remove('hidden');
    this.title.classList.add('dim', 'deep');
    this.renderDaily();
  }

  hideDaily() {
    this.daily.classList.add('hidden');
    this.title.classList.remove('deep');
    if (this.screen === 'title') this.title.classList.remove('dim');
  }

  hideBoard() {
    this.board.classList.add('hidden');
    this.title.classList.remove('deep');
    if (this.screen === 'title') this.title.classList.remove('dim');
  }

  buildCutscene() {
    const s = (this.cut = h('div', 'cutscene hidden', this.root));
    h('div', 'cut-bar top', s);
    h('div', 'cut-bar bottom', s);
    this.cutLine = h('div', 'cut-line', s);
    h('div', 'cut-label before', s, T('cut.before'));
    h('div', 'cut-label after', s, T('cut.after'));
    const skip = h('button', 'round-btn cut-skip', s, '⏭');
    skip.addEventListener('click', () => this.handlers.onSkipCut());
  }

  setCutSplit(k) {
    this.cutLine.style.left = `${(k * 100).toFixed(2)}%`;
    this.cutLine.style.opacity = k > 0.005 && k < 0.995 ? 1 : 0;
  }

  /** Full-screen fade used while the next property is prepared. */
  fade(on) {
    this.fader.classList.toggle('on', on);
  }

  /** Re-translate every static label after a language switch (dynamic text refreshes itself). */
  relabel() {
    for (const el of this.root.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n);
    if (this.metaView) this.setMeta(this.metaView);
    this.toolBtns.forEach((b, i) => { b.querySelector('img').alt = t(`tool.${TOOLS[i]}`); });
    for (const b of this.root.querySelectorAll('.lang-opt')) b.classList.toggle('selected', b.dataset.lang === getLang());
    document.documentElement.lang = getLang();
    this.root.classList.toggle('rtl', getLang() === 'ar'); // Arabic reads right to left in menus and tips
  }

  setGfx(level) {
    this.lowFx = level === 'low';
    this.root.classList.toggle('gfx-low', this.lowFx);
    for (const [lv, c] of Object.entries(this.gfxCards)) c.classList.toggle('on', lv === level);
  }

  /** First-time coach bubble: text + optional highlighted element; null hides it. */
  coach(text, target = null) {
    if (!this.coachEl) {
      this.coachEl = h('div', 'coach hidden', this.root);
      this.coachText = h('div', 'coach-text', this.coachEl);
      const skip = h('button', 'coach-skip', this.coachEl, T('ftue.skip'));
      skip.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.handlers.onSkipTutorial(); });
    }
    if (this.coachTarget) this.coachTarget.classList.remove('coach-glow');
    this.coachTarget = target;
    if (!text) { this.coachEl.classList.add('hidden'); return; }
    this.coachText.textContent = text;
    this.coachEl.classList.remove('hidden');
    this.coachEl.classList.remove('pop');
    void this.coachEl.offsetWidth;
    this.coachEl.classList.add('pop');
    if (target) target.classList.add('coach-glow');
  }

  showScreen(name) {
    const prev = this.screen;
    this.screen = name;
    // the menu stays up behind its own sheets (modes, settings); pause settings sit over the game instead
    const menu = name === 'title' || name === 'modes' || name === 'settings';
    this.title.classList.toggle('hidden', !menu);
    this.title.classList.toggle('dim', name !== 'title');
    if (name === 'title' && prev !== 'modes' && prev !== 'settings') { this.title.classList.remove('enter'); void this.title.offsetWidth; this.title.classList.add('enter'); }
    this.modes.classList.toggle('hidden', name !== 'modes');
    if (name === 'modes') this.modeConfirm.classList.add('hidden');
    this.settings.classList.toggle('hidden', name !== 'settings' && name !== 'psettings');
    if (name === 'settings' || name === 'psettings') this.setTab('audio');
    if (name !== 'play' && this.momentBtn) this.momentBtn.classList.add('hidden');
    if (this.coachEl) this.coachEl.style.visibility = name === 'play' ? '' : 'hidden';
    this.hud.classList.toggle('hidden', !['play', 'pause', 'win', 'psettings'].includes(name));
    this.joyBase.classList.toggle('hidden', name !== 'play');
    this.pause.classList.toggle('hidden', name !== 'pause');
    this.win.classList.toggle('hidden', name !== 'win');
    this.cut.classList.toggle('hidden', name !== 'cutscene');
    if (name === 'pause') { this.taskList.classList.add('hidden'); this.pauseMain.classList.remove('hidden'); }
    if (name === 'win') { this.burstConfetti(); this.countUp(); }
  }

  setTool(i, tool) {
    this.toolBtns.forEach((b, k) => b.classList.toggle('selected', k === i));
    this.actionIcon.src = icon(tool);
    this.viewmodel.src = lib.getAsset(`vm_${tool}`)?.url || icon(tool);
    this.viewmodel.dataset.tool = tool;
    this.palette.classList.toggle('hidden', tool !== 'roller');
  }

  buildPalette(colors, selected, onPick) {
    this.palette.innerHTML = '';
    colors.forEach((c, i) => {
      const b = h('button', 'swatch' + (i === selected ? ' selected' : ''), this.palette);
      b.style.background = c;
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        [...this.palette.children].forEach((x, k) => x.classList.toggle('selected', k === i));
        onPick(i);
      });
    });
  }

  /** counts: { tool: n } for the current zone */
  setObjectives(zoneName, counts) {
    const key = zoneName + JSON.stringify(counts);
    if (key === this.ui.obj) return;
    this.ui.obj = key;
    const items = TOOLS.filter((t) => counts[t]);
    this.objectives.innerHTML = `<span class="obj-zone">${items.length ? zoneName : `✓ ${zoneName}`}</span>` +
      items.map((t) => `<span class="obj-item" style="border-color:${TOOL_COLORS[t]}"><img src="${icon(t)}">${counts[t]}</span>`).join('');
  }

  setProgress(sum, coins, zoneTools = {}) {
    this.progFill.style.transform = `scaleX(${sum.pct / 100})`;
    this.progText.textContent = `${sum.pct}%`;
    this.coins.textContent = money(coins);
    this.taskRows.innerHTML = '';
    this.tasksSum.innerHTML = `<span>${this.info ? t('mode.harborN', this.info.house) : ''}</span><b>${sum.pct}%</b>`;
    const ZI = { depan: '⚓', belakang: '⛵', dalam: '🛋' };
    for (const z of Object.keys(ZONES)) {
      const d = sum.byZone[z] || { done: 0, total: 0 };
      const done = d.done === d.total;
      const row = h('div', 'task-zone' + (done ? ' complete' : ''), this.taskRows);
      const head = h('div', 'tz-head', row);
      h('span', 'tz-ic', head, ZI[z] || '📍');
      h('span', 'tz-name', head, t(`zone.${z}`));
      h('span', 'tz-count', head, done ? '✓' : `${d.done}/${d.total}`);
      const bar = h('div', 'task-bar', row);
      h('div', 'task-fill', bar).style.transform = `scaleX(${d.total ? d.done / d.total : 1})`;
      const left = zoneTools[z] || {};
      const tools = TOOLS.filter((x) => left[x]);
      if (tools.length) h('div', 'task-tools', row, tools.map((x) => `<span class="obj-item" style="border-color:${TOOL_COLORS[x]}"><img src="${icon(x)}">${left[x]}</span>`).join(''));
    }
  }

  setCarry(name) {
    this.carry.classList.toggle('hidden', !name);
    this.carry.innerHTML = name ? `📦 ${name}` : '';
  }

  /** info: null | { label, tool, state: 'ok'|'wrong'|'needPart'|'crate', progress } */
  setTarget(info) {
    // DOM writes only when something visible changed (this runs every frame)
    const key = info ? `${info.label}|${info.tool}|${info.state}|${Math.round((info.progress || 0) * 50)}|${info.step}` : '';
    if (key === this.ui.target) return;
    this.ui.target = key;
    if (!info) { this.chip.classList.add('hidden'); this.crosshair.classList.remove('active'); return; }
    this.chip.classList.remove('hidden');
    this.crosshair.classList.add('active');
    this.chip.className = `target-chip state-${info.state}`;
    this.chipLabel.textContent = info.label;
    if (info.tool) { this.chipIcon.style.display = ''; if (this.chipIcon.dataset.tool !== info.tool) { this.chipIcon.src = icon(info.tool); this.chipIcon.dataset.tool = info.tool; } }
    else this.chipIcon.style.display = 'none';
    const p = Math.round((info.progress || 0) * 100);
    this.chipRing.style.background = p > 0 ? `conic-gradient(#ffd25a ${p}%, transparent ${p}%)` : 'transparent';
    this.chipBar.style.visibility = p > 0 ? 'visible' : 'hidden';
    this.chipFill.style.transform = `scaleX(${p / 100})`;
    const n = info.steps || 0;
    this.chipSteps.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<i class="${i < info.step ? 'done' : i === info.step ? 'cur' : ''}"></i>`).join('') : '';
  }

  pulseChip() {
    this.chip.classList.remove('pulse');
    void this.chip.offsetWidth;
    this.chip.classList.add('pulse');
  }

  setWorking(on) {
    if (this.ui.working === on) return;
    this.ui.working = on;
    this.viewmodel.classList.toggle('working', on);
    this.actionBtn.classList.toggle('pressed', on);
  }

  /** Pick-up: the open hand reaches toward the crosshair, closes on the item and pulls it back down. */
  grab() {
    const vm = this.viewmodel;
    const open = lib.getAsset('vm_hand')?.url;
    const grip = lib.getAsset('vm_hand_grip')?.url;
    vm.classList.remove('grab');
    void vm.offsetWidth;
    vm.classList.add('grab');
    clearTimeout(this.grabT1);
    clearTimeout(this.grabT2);
    if (grip) this.grabT1 = setTimeout(() => { if (vm.dataset.tool === 'hand') vm.src = grip; }, 150);
    this.grabT2 = setTimeout(() => {
      if (vm.dataset.tool === 'hand' && open) vm.src = open;
      vm.classList.remove('grab');
    }, 470);
  }

  swing() {
    this.viewmodel.classList.remove('swing');
    void this.viewmodel.offsetWidth;
    this.viewmodel.classList.add('swing');
  }

  setWalking(on) {
    if (this.ui.walking === on) return;
    this.ui.walking = on;
    this.viewmodel.classList.toggle('walking', on);
  }

  /** A share chip that pops in under the toast for a few seconds after an epic moment. */
  offerShare(moment) {
    if (!window.lib || !lib.share) return;
    if (!this.momentBtn) {
      this.momentBtn = h('button', 'moment-share hidden', this.root);
      this.momentBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      this.momentBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.momentBtn.classList.add('hidden');
        if (this.moment) this.handlers.onShare(this.moment);
      });
    }
    this.moment = moment;
    this.momentBtn.textContent = t('ui.share');
    this.momentBtn.classList.remove('hidden', 'show');
    void this.momentBtn.offsetWidth;
    this.momentBtn.classList.add('show');
    clearTimeout(this.momentT);
    this.momentT = setTimeout(() => this.momentBtn.classList.add('hidden'), 6000);
  }

  showToast(text) {
    this.toast.textContent = text;
    this.toast.classList.remove('hidden');
    this.toast.classList.remove('show');
    void this.toast.offsetWidth;
    this.toast.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => this.toast.classList.add('hidden'), 2600);
  }

  burstConfetti() {
    this.confetti.innerHTML = '';
    const colors = ['#ffd25a', '#ff7a59', '#5ad1ff', '#7be07b', '#ff9de2', '#fff'];
    const n = this.lowFx ? 24 : 70;
    for (let i = 0; i < n; i++) {
      const coin = i % 3 === 0;
      const c = h('i', coin ? 'coin' : '', this.confetti);
      c.style.left = `${Math.random() * 100}%`;
      if (!coin) c.style.background = colors[i % colors.length];
      c.style.animationDelay = `${0.3 + Math.random() * 1.2}s`;
      c.style.animationDuration = `${2 + Math.random() * 1.8}s`;
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
    }
  }

}
