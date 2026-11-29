/**
 * Player-facing text in English (default), Indonesian and Arabic.
 * Pure module (no DOM) so completeness can be unit-tested.
 * Placeholders use {name}, e.g. t('best', { n: 120 }).
 */

export const LANGS = ['en', 'id', 'ar'];
export const DEFAULT_LANG = 'en';
export const RTL_LANGS = ['ar'];

// Each language is named in its own script so players can always find theirs.
export const LANG_NAMES = { en: 'English', id: 'Indonesia', ar: 'العربية' };

export const STRINGS = {
  en: {
    play: 'PLAY',
    again: 'AGAIN',
    best: 'BEST: {n}',
    jump: 'JUMP',
    boost: 'BOOST',
    ok: 'OK',
    on: 'ON',
    off: 'OFF',
    player: 'Player',
    edit_chair: 'CHAIR',
    edit_shirt: 'SHIRT',
    help_steer: '🕹️ Joystick / A D : Steer',
    help_jump: '⬆️ JUMP / Space : Hop',
    help_boost: '🔥 BOOST / W : Turbo',
    ftue_steer_touch: '🕹️ Use the joystick to steer',
    ftue_steer_key: '👈 Press A / D to steer 👉',
    ftue_jump_touch: '⬇️ Tap JUMP before the gap!',
    ftue_jump_key: '⬆️ Press SPACE before the gap!',
    ftue_boost_touch: '🔥 Hold BOOST to go faster!',
    ftue_boost_key: '🔥 Hold W to go faster!',
    shop: 'SHOP',
    equip: 'EQUIP',
    leaderboard: 'LEADERBOARD',
    rank_you: 'Your rank: #{n}',
    lb_empty: 'No scores yet. Be the first!',
    lb_loading: 'Loading...',
    lb_error: "Can't load the leaderboard right now.",
    missions: 'MISSIONS',
    claim: 'CLAIM',
    revive: 'REVIVE',
    skip: 'SKIP',
    resume: 'RESUME',
    paused: 'PAUSED',
    perfect: 'PERFECT! x1.5',
    mission_done: '🎯 Mission complete!',
    m_coins: 'Collect {n} coins in one run',
    m_distance: 'Reach {n} m in one run',
    m_boost: 'Boost for {n} seconds',
    m_perfect: 'Land perfectly {n} times',
    m_jumps: 'Clear {n} gaps',
    m_runs: 'Play {n} runs',
    share_text: 'I scored {n} in Sky Wheels 3D! Can you beat me?',
  },
  id: {
    play: 'MAIN',
    again: 'ULANGI',
    best: 'TERBAIK: {n}',
    jump: 'LOMPAT',
    boost: 'TURBO',
    ok: 'OKE',
    on: 'NYALA',
    off: 'MATI',
    player: 'Pemain',
    edit_chair: 'KURSI',
    edit_shirt: 'BAJU',
    help_steer: '🕹️ Joystick / A D : Belok',
    help_jump: '⬆️ LOMPAT / Spasi : Loncat',
    help_boost: '🔥 TURBO / W : Ngebut',
    ftue_steer_touch: '🕹️ Pakai joystick untuk belok',
    ftue_steer_key: '👈 Tekan A / D untuk belok 👉',
    ftue_jump_touch: '⬇️ Tekan LOMPAT sebelum celah!',
    ftue_jump_key: '⬆️ Tekan SPASI sebelum celah!',
    ftue_boost_touch: '🔥 Tahan TURBO biar lebih cepat!',
    ftue_boost_key: '🔥 Tahan W biar lebih cepat!',
    shop: 'TOKO',
    equip: 'PAKAI',
    leaderboard: 'PERINGKAT',
    rank_you: 'Peringkatmu: #{n}',
    lb_empty: 'Belum ada skor. Jadilah yang pertama!',
    lb_loading: 'Memuat...',
    lb_error: 'Peringkat belum bisa dimuat sekarang.',
    missions: 'MISI',
    claim: 'AMBIL',
    revive: 'HIDUP LAGI',
    skip: 'LEWATI',
    resume: 'LANJUT',
    paused: 'JEDA',
    perfect: 'SEMPURNA! x1.5',
    mission_done: '🎯 Misi selesai!',
    m_coins: 'Kumpulkan {n} koin dalam satu main',
    m_distance: 'Capai {n} m dalam satu main',
    m_boost: 'Turbo selama {n} detik',
    m_perfect: 'Mendarat sempurna {n} kali',
    m_jumps: 'Lompati {n} celah',
    m_runs: 'Main {n} kali',
    share_text: 'Aku dapat {n} poin di Sky Wheels 3D! Bisa kalahkan aku?',
  },
  ar: {
    play: 'ابدأ',
    again: 'مرة أخرى',
    best: 'الأفضل: {n}',
    jump: 'قفز',
    boost: 'تسريع',
    ok: 'حسنًا',
    on: 'تشغيل',
    off: 'إيقاف',
    player: 'لاعب',
    edit_chair: 'الكرسي',
    edit_shirt: 'القميص',
    help_steer: '🕹️ عصا التحكم / A D : توجيه',
    help_jump: '⬆️ قفز / Space : قفزة',
    help_boost: '🔥 تسريع / W : توربو',
    ftue_steer_touch: '🕹️ استخدم عصا التحكم للتوجيه',
    ftue_steer_key: '👈 اضغط A / D للتوجيه 👉',
    ftue_jump_touch: '⬇️ اضغط قفز قبل الفجوة!',
    ftue_jump_key: '⬆️ اضغط Space قبل الفجوة!',
    ftue_boost_touch: '🔥 اضغط مطولًا على تسريع لتنطلق أسرع!',
    ftue_boost_key: '🔥 اضغط مطولًا على W لتنطلق أسرع!',
    shop: 'المتجر',
    equip: 'تجهيز',
    leaderboard: 'المتصدرون',
    rank_you: 'ترتيبك: #{n}',
    lb_empty: 'لا توجد نتائج بعد. كن الأول!',
    lb_loading: 'جارٍ التحميل...',
    lb_error: 'تعذر تحميل لوحة المتصدرين الآن.',
    missions: 'المهام',
    claim: 'استلم',
    revive: 'إحياء',
    skip: 'تخطي',
    resume: 'متابعة',
    paused: 'متوقف مؤقتًا',
    perfect: 'مثالي! x1.5',
    mission_done: '🎯 اكتملت المهمة!',
    m_coins: 'اجمع {n} عملة في جولة واحدة',
    m_distance: 'اصل إلى {n} م في جولة واحدة',
    m_boost: 'استخدم التسريع لمدة {n} ثانية',
    m_perfect: 'اهبط بشكل مثالي {n} مرات',
    m_jumps: 'اقفز فوق {n} فجوات',
    m_runs: 'العب {n} جولات',
    share_text: 'حصلت على {n} نقطة في Sky Wheels 3D! هل تستطيع التغلب علي؟',
  },
};

export function isValidLang(lang) {
  return LANGS.includes(lang);
}

export function isRtl(lang) {
  return RTL_LANGS.includes(lang);
}

/** Looks up a string (falls back to English, then to the key) and fills {placeholders}. */
export function translate(lang, key, params = {}) {
  const table = STRINGS[lang] || STRINGS[DEFAULT_LANG];
  const raw = table[key] ?? STRINGS[DEFAULT_LANG][key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
}

export function createI18n(initial = DEFAULT_LANG) {
  let lang = isValidLang(initial) ? initial : DEFAULT_LANG;
  return {
    get lang() {
      return lang;
    },
    get rtl() {
      return isRtl(lang);
    },
    set(next) {
      lang = isValidLang(next) ? next : DEFAULT_LANG;
    },
    t(key, params) {
      return translate(lang, key, params);
    },
  };
}
