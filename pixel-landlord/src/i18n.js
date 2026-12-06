// In-game language: auto-detected from the device (en, id, ar, es, fr; fallback en).
// Strings live in game_config.json under "strings"; DEFAULT_STRINGS is the fallback copy.

export const LANGS = ["en", "id", "ar", "es", "fr"];

export function detectLanguage(list) {
  for (const tag of Array.isArray(list) ? list : []) {
    const primary = String(tag || "").toLowerCase().split(/[-_]/)[0];
    if (primary === "in" || primary === "id") return "id";
    if (LANGS.includes(primary)) return primary;
  }
  return "en";
}

export function deviceLanguage() {
  try {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    return detectLanguage(list);
  } catch (error) {
    return "en";
  }
}

export function makeT(strings, lang) {
  return function t(key, vars) {
    const table = (strings && strings[lang]) || {};
    let text = table[key] ?? (strings && strings.en && strings.en[key]) ?? key;
    if (vars) for (const [name, value] of Object.entries(vars)) text = text.split("{" + name + "}").join(String(value));
    return text;
  };
}

export const DEFAULT_STRINGS = {
  en: { play: "PLAY", tipDrag: "Drag tenants into rooms they like", tipCoins: "Tap coins before they fade", tooExpensive: "Too pricey for them!", needCoins: "Need {n} coins", unlocked: "New room open!", movedIn: "Moved in!", perfect: "Perfect match!", loading: "Loading", nextTenant: "Next tenant in {n}s", tipZoom: "Tap a room to look inside", tipSlot: "Tap + to add furniture", wishGranted: "Wish granted!", sell: "Sell +{n}", rentUp: "Rent {a} → {b}", itBed: "Bed", itPlant: "Plant", itBookshelf: "Bookshelf", itTv: "TV", itPet: "Pet House", itAc: "Air Con", itKitchen: "Mini Kitchen", itPiano: "Piano", tipFix: "Tap a complaint to fix it", fixed: "Fixed!", movedOut: "A tenant moved out!", tipRent: "Rent is too high for them. Sell an item.", tipWish: "Buy what they wish for.", rentDay: "RENT DAY!", swipeCoins: "Swipe over the coins!", rushResult: "Rent Day #{n}", collected: "Collected", leftover: "Left on the floor (half)", bestCombo: "Best combo ×{n}", perfectBonus: "All collected!", totalPay: "Total", best: "Best: {n}", newBest: "New best!", tapContinue: "Tap to continue", combo: "Combo ×{n}" },
  id: { play: "MAIN", tipDrag: "Seret penghuni ke kamar yang mereka suka", tipCoins: "Ketuk koin sebelum memudar", tooExpensive: "Terlalu mahal untuknya!", needCoins: "Butuh {n} koin", unlocked: "Kamar baru terbuka!", movedIn: "Pindah masuk!", perfect: "Cocok sekali!", loading: "Memuat", nextTenant: "Penghuni berikutnya {n} dtk", tipZoom: "Ketuk kamar untuk melihat ke dalam", tipSlot: "Ketuk + untuk menaruh furnitur", wishGranted: "Keinginan terpenuhi!", sell: "Jual +{n}", rentUp: "Sewa {a} → {b}", itBed: "Kasur", itPlant: "Tanaman", itBookshelf: "Rak Buku", itTv: "TV", itPet: "Rumah Hewan", itAc: "AC", itKitchen: "Dapur Mini", itPiano: "Piano", tipFix: "Ketuk keluhan untuk memperbaikinya", fixed: "Beres!", movedOut: "Seorang penghuni pindah keluar!", tipRent: "Sewanya terlalu mahal. Jual satu barang.", tipWish: "Belikan barang yang dia inginkan.", rentDay: "HARI SEWA!", swipeCoins: "Usap koin-koinnya!", rushResult: "Hari Sewa #{n}", collected: "Terkumpul", leftover: "Tertinggal di lantai (separuh)", bestCombo: "Kombo terbaik ×{n}", perfectBonus: "Semua terkumpul!", totalPay: "Total", best: "Terbaik: {n}", newBest: "Rekor baru!", tapContinue: "Ketuk untuk lanjut", combo: "Kombo ×{n}" },
  ar: { play: "العب", tipDrag: "اسحب السكان إلى الغرف التي يحبونها", tipCoins: "اضغط على العملات قبل أن تختفي", tooExpensive: "غالية جدًا عليه!", needCoins: "تحتاج {n} عملة", unlocked: "غرفة جديدة مفتوحة!", movedIn: "انتقل للسكن!", perfect: "تطابق مثالي!", loading: "جارٍ التحميل", nextTenant: "الساكن التالي بعد {n} ث", tipZoom: "اضغط على غرفة لترى داخلها", tipSlot: "اضغط + لإضافة أثاث", wishGranted: "تحققت الأمنية!", sell: "بيع +{n}", rentUp: "الإيجار: {a} ← {b}", itBed: "سرير", itPlant: "نبتة", itBookshelf: "مكتبة كتب", itTv: "تلفاز", itPet: "بيت حيوان", itAc: "مكيف", itKitchen: "مطبخ صغير", itPiano: "بيانو", tipFix: "اضغط على الشكوى لإصلاحها", fixed: "تم الإصلاح!", movedOut: "غادر أحد السكان!", tipRent: "الإيجار مرتفع جدًا. بِع قطعة أثاث.", tipWish: "اشترِ ما يتمناه الساكن.", rentDay: "يوم الإيجار!", swipeCoins: "مرّر إصبعك على العملات!", rushResult: "يوم الإيجار رقم {n}", collected: "تم الجمع", leftover: "بقي على الأرض (النصف)", bestCombo: "أفضل سلسلة ×{n}", perfectBonus: "جمعت الكل!", totalPay: "المجموع", best: "الأفضل: {n}", newBest: "رقم قياسي جديد!", tapContinue: "اضغط للمتابعة", combo: "سلسلة ×{n}" },
  es: { play: "JUGAR", tipDrag: "Arrastra inquilinos a las habitaciones que les gustan", tipCoins: "Toca las monedas antes de que se desvanezcan", tooExpensive: "¡Demasiado caro para ellos!", needCoins: "Necesitas {n} monedas", unlocked: "¡Nueva habitación abierta!", movedIn: "¡Se mudó!", perfect: "¡Combinación perfecta!", loading: "Cargando", nextTenant: "Próximo inquilino en {n} s", tipZoom: "Toca una habitación para ver dentro", tipSlot: "Toca + para añadir muebles", wishGranted: "¡Deseo cumplido!", sell: "Vender +{n}", rentUp: "Alquiler {a} → {b}", itBed: "Cama", itPlant: "Planta", itBookshelf: "Estantería", itTv: "TV", itPet: "Casita mascota", itAc: "Aire acond.", itKitchen: "Minicocina", itPiano: "Piano", tipFix: "Toca una queja para arreglarla", fixed: "¡Arreglado!", movedOut: "¡Un inquilino se mudó!", tipRent: "El alquiler es muy alto. Vende un mueble.", tipWish: "Compra lo que desea.", rentDay: "¡DÍA DE ALQUILER!", swipeCoins: "¡Desliza sobre las monedas!", rushResult: "Día de alquiler n.º {n}", collected: "Recogido", leftover: "Quedó en el suelo (mitad)", bestCombo: "Mejor combo ×{n}", perfectBonus: "¡Todo recogido!", totalPay: "Total", best: "Récord: {n}", newBest: "¡Nuevo récord!", tapContinue: "Toca para continuar", combo: "Combo ×{n}" },
  fr: { play: "JOUER", tipDrag: "Glisse les locataires dans les chambres qu'ils aiment", tipCoins: "Touche les pièces avant qu'elles disparaissent", tooExpensive: "Trop cher pour eux !", needCoins: "Il faut {n} pièces", unlocked: "Nouvelle chambre ouverte !", movedIn: "Emménagé !", perfect: "Accord parfait !", loading: "Chargement", nextTenant: "Prochain locataire dans {n} s", tipZoom: "Touche une chambre pour voir l'intérieur", tipSlot: "Touche + pour ajouter un meuble", wishGranted: "Souhait exaucé !", sell: "Vendre +{n}", rentUp: "Loyer {a} → {b}", itBed: "Lit", itPlant: "Plante", itBookshelf: "Bibliothèque", itTv: "TV", itPet: "Niche", itAc: "Clim", itKitchen: "Mini-cuisine", itPiano: "Piano", tipFix: "Touche une plainte pour la régler", fixed: "Réparé !", movedOut: "Un locataire est parti !", tipRent: "Le loyer est trop cher. Vends un meuble.", tipWish: "Achète ce qu'il souhaite.", rentDay: "JOUR DU LOYER !", swipeCoins: "Glisse sur les pièces !", rushResult: "Jour du loyer n° {n}", collected: "Récolté", leftover: "Resté au sol (moitié)", bestCombo: "Meilleur combo ×{n}", perfectBonus: "Tout récolté !", totalPay: "Total", best: "Record : {n}", newBest: "Nouveau record !", tapContinue: "Touche pour continuer", combo: "Combo ×{n}" }
};
