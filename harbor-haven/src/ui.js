// DOM overlay: HUD, toolbar, palette, menus and screens.
import { TOOLS, ZONES } from './logic/tasks.js';
import { getLang, t, money, LANG_NAMES } from './i18n.js';
import { TOOL_COLORS } from './world/markers.js';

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
    this.joyKnob = h('div', 'joy-knob', this.joyBase);

    this.hud = h('div', 'hud hidden', root);
    const top = h('div', 'hud-top', this.hud);
    const prog = h('div', 'progress-pill', top);
    h('div', 'progress-house', prog, '🏠');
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
    this.buildWin();
    this.buildBoard();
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
    const icons = h('div', 'title-icons', top);
    const lb = h('button', 'icon-btn', icons, '🏆');
    lb.addEventListener('click', () => this.handlers.onBoard());
    const st = h('button', 'icon-btn', icons, '⚙️');
    st.addEventListener('click', () => this.handlers.onSettings());
    const logo = h('div', 'title-logo title-name', s);
    h('span', 'tn-1', logo, 'HARBOR');
    h('span', 'tn-2', logo, 'HAVEN');
    h('b', 'sub-badge', logo, 'BOAT RESTORER 3D');
    const bottom = h('div', 'title-bottom', s);
    this.playBtn = h('button', 'big-btn play-btn', bottom, T('ui.play'));
    h('i', 'shine', this.playBtn);
    this.playBtn.addEventListener('click', () => this.handlers.onPlay());
    for (const b of [lb, st, this.playBtn]) b.addEventListener('pointerdown', () => b.classList.add('press'));
    for (const b of [lb, st, this.playBtn]) for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => b.classList.remove('press'));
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

  buildPause() {
    const s = (this.pause = h('div', 'screen modal hidden', this.root));
    const card = h('div', 'card', s);
    h('h2', 'pause-only', card, T('ui.pause'));
    h('h2', 'settings-only', card, T('ui.settings'));
    this.pauseMain = h('div', 'menu-col', card);
    const resume = h('button', 'big-btn pause-only', this.pauseMain, T('ui.resume'));
    const tasks = h('button', 'menu-btn pause-only', this.pauseMain, T('ui.tasks'));
    const board = h('button', 'menu-btn pause-only', this.pauseMain, T('ui.board'));
    board.addEventListener('click', () => this.handlers.onBoard());
    this.soundBtn = h('button', 'menu-btn', this.pauseMain, t('ui.sound'));
    this.markerBtn = h('button', 'menu-btn', this.pauseMain, t('ui.markersOn'));
    this.markerBtn.addEventListener('click', () => this.handlers.onMarkers());
    this.gfxBtn = h('button', 'menu-btn', this.pauseMain, '');
    this.gfxBtn.addEventListener('click', () => this.handlers.onGfx());
    this.langBtn = h('button', 'menu-btn lang-btn', this.pauseMain, '');
    this.langBtn.addEventListener('click', () => { this.pauseMain.classList.add('hidden'); this.langPanel.classList.remove('hidden'); });
    const home = h('button', 'menu-btn pause-only', this.pauseMain, T('ui.home'));
    home.addEventListener('click', () => this.handlers.onHome());
    this.resetBtn = h('button', 'menu-btn danger pause-only', this.pauseMain, T('ui.reset'));
    const done = h('button', 'big-btn settings-only', this.pauseMain, T('ui.back'));
    done.addEventListener('click', () => this.handlers.onSettingsClose());
    // language picker: the globe opens a grid of languages, each written in its own script
    this.langPanel = h('div', 'menu-col hidden', card);
    h('div', 'lang-title', this.langPanel, '🌐');
    const grid = h('div', 'lang-grid', this.langPanel);
    for (const [code, name] of LANG_NAMES) {
      const b = h('button', 'lang-opt', grid, name);
      b.dataset.lang = code;
      b.addEventListener('click', () => { this.handlers.onLang(code); this.langPanel.classList.add('hidden'); this.pauseMain.classList.remove('hidden'); });
    }
    const langBack = h('button', 'menu-btn', this.langPanel, T('ui.back'));
    langBack.addEventListener('click', () => { this.langPanel.classList.add('hidden'); this.pauseMain.classList.remove('hidden'); });
    this.taskList = h('div', 'menu-col hidden', card);
    this.taskRows = h('div', 'task-rows', this.taskList);
    const back = h('button', 'menu-btn', this.taskList, T('ui.back'));
    resume.addEventListener('click', () => this.handlers.onResume());
    tasks.addEventListener('click', () => { this.pauseMain.classList.add('hidden'); this.taskList.classList.remove('hidden'); });
    back.addEventListener('click', () => { this.taskList.classList.add('hidden'); this.pauseMain.classList.remove('hidden'); });
    this.soundBtn.addEventListener('click', () => this.handlers.onSound());
    // restart asks once, in plain view, with two big buttons
    this.resetConfirm = h('div', 'menu-col hidden', card);
    h('div', 'reset-warning', this.resetConfirm, T('ui.resetSure'));
    const yes = h('button', 'menu-btn danger', this.resetConfirm, T('ui.reset'));
    const no = h('button', 'menu-btn', this.resetConfirm, T('ui.back'));
    this.resetBtn.addEventListener('click', () => {
      this.pauseMain.classList.add('hidden');
      this.resetConfirm.classList.remove('hidden');
    });
    no.addEventListener('click', () => {
      this.resetConfirm.classList.add('hidden');
      this.pauseMain.classList.remove('hidden');
    });
    yes.addEventListener('click', () => {
      this.resetConfirm.classList.add('hidden');
      this.pauseMain.classList.remove('hidden');
      this.handlers.onReset();
    });
  }

  buildWin() {
    const s = (this.win = h('div', 'screen modal hidden', this.root));
    const card = h('div', 'card win-card', s);
    h('div', 'sold-stamp', card, T('win.stamp'));
    h('h2', '', card, T('win.title'));
    this.winValue = h('div', 'win-value', card, '');
    const go = h('button', 'big-btn', card, T('win.next'));
    go.addEventListener('click', () => this.handlers.onWinClose());
    const sh = h('button', 'share-btn', card, T('ui.share'));
    sh.addEventListener('click', () => this.handlers.onShare('win'));
    this.confetti = h('div', 'confetti', s);
  }

  buildBoard() {
    const s = (this.board = h('div', 'screen modal hidden board-screen', this.root));
    const card = h('div', 'card', s);
    h('h2', '', card, T('ui.boardTitle'));
    this.boardList = h('div', 'board-list', card);
    this.boardYou = h('div', 'board-you', card);
    const sh = h('button', 'share-btn', card, T('ui.share'));
    sh.addEventListener('click', () => this.handlers.onShare('board'));
    const back = h('button', 'menu-btn', card, T('ui.back'));
    back.addEventListener('click', () => this.handlers.onBoardClose());
  }

  /** entries: [{ username, profilePicture, score }] | null while loading */
  showBoard(entries, userRank, myScore) {
    this.board.classList.remove('hidden');
    if (!entries) { this.boardList.innerHTML = `<div class="board-empty">${t('ui.loading')}</div>`; this.boardYou.textContent = ''; return; }
    this.boardList.innerHTML = entries.length ? '' : `<div class="board-empty">${t('ui.empty')}</div>`;
    entries.forEach((e, i) => {
      const row = h('div', 'board-row' + (i < 3 ? ` top${i + 1}` : ''), this.boardList);
      h('span', 'board-rank', row, i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}`);
      const av = h('span', 'board-avatar', row);
      if (e.profilePicture) av.style.backgroundImage = `url(${e.profilePicture})`;
      else av.textContent = (e.username || '?').slice(0, 1).toUpperCase();
      h('span', 'board-name', row).textContent = e.username || '—';
      h('span', 'board-score', row, money(e.score || 0));
    });
    this.boardYou.textContent = `${t('ui.you')}: ${userRank ? `#${userRank}` : '—'} · ${money(myScore)}`;
  }

  hideBoard() {
    this.board.classList.add('hidden');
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
    this.toolBtns.forEach((b, i) => { b.querySelector('img').alt = t(`tool.${TOOLS[i]}`); });
    const cur = LANG_NAMES.find(([c]) => c === getLang());
    this.langBtn.textContent = `🌐 ${cur ? cur[1] : 'English'}`;
    for (const b of this.root.querySelectorAll('.lang-opt')) b.classList.toggle('selected', b.dataset.lang === getLang());
    document.documentElement.lang = getLang();
    this.root.classList.toggle('rtl', getLang() === 'ar'); // Arabic reads right to left in menus and tips
  }

  setGfx(level) {
    this.gfxBtn.textContent = `${t('ui.gfx')}: ${t(`gfx.${level}`)}`;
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
    // the menu stays up behind its own sheets (modes, settings, leaderboard)
    this.title.classList.toggle('hidden', name !== 'title' && name !== 'modes' && name !== 'settings');
    this.title.classList.toggle('dim', name !== 'title');
    if (name === 'title' && prev !== 'modes' && prev !== 'settings') { this.title.classList.remove('enter'); void this.title.offsetWidth; this.title.classList.add('enter'); }
    this.modes.classList.toggle('hidden', name !== 'modes');
    if (name === 'modes') this.modeConfirm.classList.add('hidden');
    if (name !== 'play' && this.momentBtn) this.momentBtn.classList.add('hidden');
    if (this.coachEl) this.coachEl.style.visibility = name === 'play' ? '' : 'hidden';
    this.hud.classList.toggle('hidden', name !== 'play' && name !== 'pause' && name !== 'win');
    this.pause.classList.toggle('hidden', name !== 'pause' && name !== 'settings');
    this.pause.classList.toggle('settings-mode', name === 'settings');
    this.win.classList.toggle('hidden', name !== 'win');
    this.cut.classList.toggle('hidden', name !== 'cutscene');
    if (name === 'pause' || name === 'settings') { this.taskList.classList.add('hidden'); this.resetConfirm.classList.add('hidden'); this.langPanel.classList.add('hidden'); this.pauseMain.classList.remove('hidden'); }
    if (name === 'win') this.burstConfetti();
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
    for (const [z, name] of Object.entries(ZONES)) {
      const d = sum.byZone[z] || { done: 0, total: 0 };
      const row = h('div', 'task-row' + (d.done === d.total ? ' complete' : ''), this.taskRows);
      h('div', 'task-name', row, `${d.done === d.total ? '✅' : '🔨'} ${name}`);
      h('div', 'task-count', row, `${d.done}/${d.total}`);
      const left = zoneTools[z] || {};
      const tools = TOOLS.filter((t) => left[t]);
      if (tools.length) {
        h('div', 'task-tools', row, tools.map((t) => `<span class="obj-item" style="border-color:${TOOL_COLORS[t]}"><img src="${icon(t)}">${left[t]}</span>`).join(''));
      }
      const bar = h('div', 'task-bar', row);
      h('div', 'task-fill', bar).style.transform = `scaleX(${d.total ? d.done / d.total : 1})`;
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
    for (let i = 0; i < 70; i++) {
      const c = h('i', '', this.confetti);
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = colors[i % colors.length];
      c.style.animationDelay = `${Math.random() * 0.8}s`;
      c.style.animationDuration = `${2 + Math.random() * 1.8}s`;
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
    }
  }
}
