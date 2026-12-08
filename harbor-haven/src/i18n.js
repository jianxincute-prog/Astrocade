// Localisation: 12 languages, picked from the device language, English by default.

const STR = {
  en: {
    'tool.hand': 'Hand', 'tool.mower': 'Sea-grass trimmer', 'tool.sponge': 'Sponge', 'tool.scraper': 'Scraper', 'tool.roller': 'Paint Roller', 'tool.crowbar': 'Crowbar', 'tool.hammer': 'Hammer',
    'part.fence': 'Pier railing', 'part.post': 'Mooring post', 'part.window': 'Porthole', 'part.door': 'Cabin hatch', 'part.decor': 'Buoy & fittings', 'part.floor': 'Deck boards', 'part.ceiling': 'Canopy', 'part.furniture': 'Boat fittings',
    'zone.depan': 'Main Pier', 'zone.belakang': 'Outer Pier', 'zone.dalam': 'Boat Cabin',
    'target.trash': 'Harbor litter', 'target.leaves': 'Dried sea grass', 'target.grass': 'Sea grass', 'target.stain': 'Salt & algae stain', 'target.wall': 'Boathouse wall', 'target.hull': 'Boat hull',
    'done.grass': '✓ Sea grass is tidy', 'done.wall': '✓ Wall is done', 'done.hull': '✓ Boat looks brand new', 'done.part': '✓ {x} installed', 'repaint': '🎨 Repaint?',
    'tip.markers': 'Floating icons = jobs to do', 'tip.sweep': '👆 Hold & drag to sweep', 'toast.zone': '✨ {x} done!', 'toast.milestone': '🏠 {x}% done!',
    'toast.fetch': '📦 Get a {x} from a supply crate', 'toast.next': 'Next: {x}',
    'ui.play': '▶ PLAY', 'ui.pause': 'Paused', 'ui.resume': '▶ Resume', 'ui.tasks': '📋 Task List', 'ui.sound': '🔊 Sound', 'ui.soundOff': '🔇 Sound',
    'ui.markersOn': '📍 Markers: On', 'ui.markersOff': '📍 Markers: Off', 'ui.reset': '↺ Restart', 'ui.resetSure': '⚠ Sure? All progress is lost', 'ui.back': '← Back',
    'ui.board': '🏆 Leaderboard', 'ui.boardTitle': 'Harbor Keepers', 'ui.loading': 'Loading…', 'ui.empty': 'No scores yet', 'ui.you': 'Your rank',
    'win.stamp': 'RESTORED!', 'win.title': 'Harbor restored!', 'win.sale': '⚓ Restoration reward', 'win.total': '💰 Total earnings', 'win.next': '⛵ Next harbor',
    'sign.house': 'HARBOR', 'sign.forSale': 'WELCOME', 'sign.sold': 'RESTORED', 'edit.drag': '📦 Drag the supply crates',
    'cut.before': 'BEFORE', 'cut.after': 'AFTER',
  },
  id: {
    'tool.hand': 'Tangan', 'tool.mower': 'Pemangkas Rumput Laut', 'tool.sponge': 'Spons', 'tool.scraper': 'Kerok', 'tool.roller': 'Rol Cat', 'tool.crowbar': 'Linggis', 'tool.hammer': 'Palu',
    'part.fence': 'Pagar dermaga', 'part.post': 'Tiang tambat', 'part.window': 'Jendela kapal', 'part.door': 'Pintu kabin', 'part.decor': 'Pelampung & perlengkapan', 'part.floor': 'Papan geladak', 'part.ceiling': 'Kanopi', 'part.furniture': 'Perlengkapan kapal',
    'zone.depan': 'Dermaga utama', 'zone.belakang': 'Dermaga luar', 'zone.dalam': 'Kabin kapal',
    'target.trash': 'Sampah pesisir', 'target.leaves': 'Rumput laut kering', 'target.grass': 'Rumput laut', 'target.stain': 'Noda garam & alga', 'target.wall': 'Dinding boathouse', 'target.hull': 'Lambung perahu',
    'done.grass': '✓ Rumput laut rapi', 'done.wall': '✓ Dinding beres', 'done.hull': '✓ Perahu seperti baru', 'done.part': '✓ {x} terpasang', 'repaint': '🎨 Cat ulang?',
    'tip.markers': 'Ikon melayang = perlu dikerjakan', 'tip.sweep': '👆 Tahan & geser untuk menyapu', 'toast.zone': '✨ {x} beres!', 'toast.milestone': '🏠 {x}% rumah selesai!',
    'toast.fetch': '📦 Ambil {x} di kotak suplai', 'toast.next': 'Lanjut: {x}',
    'ui.play': '▶ MAIN', 'ui.pause': 'Jeda', 'ui.resume': '▶ Lanjut', 'ui.tasks': '📋 Daftar Tugas', 'ui.sound': '🔊 Suara', 'ui.soundOff': '🔇 Suara',
    'ui.markersOn': '📍 Penanda: Nyala', 'ui.markersOff': '📍 Penanda: Mati', 'ui.reset': '↺ Mulai Ulang', 'ui.resetSure': '⚠ Yakin? Semua progres hilang', 'ui.back': '← Kembali',
    'ui.board': '🏆 Papan Skor', 'ui.boardTitle': 'Penjaga Dermaga', 'ui.loading': 'Memuat…', 'ui.empty': 'Belum ada skor', 'ui.you': 'Peringkatmu',
    'win.stamp': 'PULIH!', 'win.title': 'Dermaga kembali indah!', 'win.sale': '⚓ Hadiah restorasi', 'win.total': '💰 Total penghasilan', 'win.next': '⛵ Dermaga berikutnya',
    'sign.house': 'DERMAGA', 'sign.forSale': 'SELAMAT DATANG', 'sign.sold': 'DIPULIHKAN', 'edit.drag': '📦 Seret kotak suplai',
    'cut.before': 'SEBELUM', 'cut.after': 'SESUDAH',
  },
  es: {
    'tool.hand': 'Mano', 'tool.mower': 'Cortacésped', 'tool.sponge': 'Esponja', 'tool.scraper': 'Rasqueta', 'tool.roller': 'Rodillo', 'tool.crowbar': 'Palanca', 'tool.hammer': 'Martillo',
    'part.fence': 'Valla', 'part.post': 'Poste', 'part.window': 'Ventana', 'part.door': 'Puerta', 'part.decor': 'Decoración', 'part.floor': 'Suelo', 'part.ceiling': 'Techo', 'part.furniture': 'Mueble',
    'zone.depan': 'Jardín delantero', 'zone.belakang': 'Patio trasero', 'zone.dalam': 'Interior',
    'target.trash': 'Basura', 'target.leaves': 'Hojas secas', 'target.grass': 'Maleza', 'target.stain': 'Mancha', 'target.wall': 'Pared', 'target.hull': 'Casco del barco',
    'done.grass': '✓ Césped arreglado', 'done.wall': '✓ Pared terminada', 'done.hull': '✓ ¡El barco parece nuevo!', 'done.part': '✓ {x} instalado', 'repaint': '🎨 ¿Repintar?',
    'tip.markers': 'Iconos flotantes = tareas pendientes', 'tip.sweep': '👆 Mantén y arrastra para barrer', 'toast.zone': '✨ ¡{x} listo!', 'toast.milestone': '🏠 ¡{x}% hecho!',
    'toast.fetch': '📦 Coge {x} de una caja', 'toast.next': 'Siguiente: {x}',
    'ui.play': '▶ JUGAR', 'ui.pause': 'Pausa', 'ui.resume': '▶ Continuar', 'ui.tasks': '📋 Tareas', 'ui.sound': '🔊 Sonido', 'ui.soundOff': '🔇 Sonido',
    'ui.markersOn': '📍 Marcadores: Sí', 'ui.markersOff': '📍 Marcadores: No', 'ui.reset': '↺ Reiniciar', 'ui.resetSure': '⚠ ¿Seguro? Se pierde todo', 'ui.back': '← Volver',
    'ui.board': '🏆 Clasificación', 'ui.boardTitle': 'Mejores reformistas', 'ui.loading': 'Cargando…', 'ui.empty': 'Aún no hay puntuaciones', 'ui.you': 'Tu puesto',
    'win.stamp': '¡VENDIDA!', 'win.title': '¡Casa vendida!', 'win.sale': '🏡 Precio de venta', 'win.total': '💰 Ganancias totales', 'win.next': '🏡 Siguiente casa',
    'sign.house': 'CASA', 'sign.forSale': 'EN VENTA', 'sign.sold': 'VENDIDA', 'edit.drag': '📦 Arrastra las cajas',
    'cut.before': 'ANTES', 'cut.after': 'DESPUÉS',
  },
  pt: {
    'tool.hand': 'Mão', 'tool.mower': 'Cortador', 'tool.sponge': 'Esponja', 'tool.scraper': 'Espátula', 'tool.roller': 'Rolo', 'tool.crowbar': 'Pé de cabra', 'tool.hammer': 'Martelo',
    'part.fence': 'Cerca', 'part.post': 'Pilar', 'part.window': 'Janela', 'part.door': 'Porta', 'part.decor': 'Decoração', 'part.floor': 'Piso', 'part.ceiling': 'Forro', 'part.furniture': 'Móvel',
    'zone.depan': 'Quintal da frente', 'zone.belakang': 'Quintal dos fundos', 'zone.dalam': 'Interior',
    'target.trash': 'Lixo', 'target.leaves': 'Folhas secas', 'target.grass': 'Mato', 'target.stain': 'Mancha', 'target.wall': 'Parede', 'target.hull': 'Casco do barco',
    'done.grass': '✓ Grama aparada', 'done.wall': '✓ Parede pronta', 'done.hull': '✓ O barco parece novo!', 'done.part': '✓ {x} instalado', 'repaint': '🎨 Repintar?',
    'tip.markers': 'Ícones flutuantes = tarefas', 'tip.sweep': '👆 Segure e arraste para varrer', 'toast.zone': '✨ {x} pronto!', 'toast.milestone': '🏠 {x}% concluído!',
    'toast.fetch': '📦 Pegue {x} numa caixa', 'toast.next': 'Próximo: {x}',
    'ui.play': '▶ JOGAR', 'ui.pause': 'Pausado', 'ui.resume': '▶ Continuar', 'ui.tasks': '📋 Tarefas', 'ui.sound': '🔊 Som', 'ui.soundOff': '🔇 Som',
    'ui.markersOn': '📍 Marcadores: Sim', 'ui.markersOff': '📍 Marcadores: Não', 'ui.reset': '↺ Recomeçar', 'ui.resetSure': '⚠ Certeza? Tudo será perdido', 'ui.back': '← Voltar',
    'ui.board': '🏆 Ranking', 'ui.boardTitle': 'Melhores reformadores', 'ui.loading': 'Carregando…', 'ui.empty': 'Sem pontuações', 'ui.you': 'Sua posição',
    'win.stamp': 'VENDIDA!', 'win.title': 'Casa vendida!', 'win.sale': '🏡 Preço de venda', 'win.total': '💰 Ganhos totais', 'win.next': '🏡 Próxima casa',
    'sign.house': 'CASA', 'sign.forSale': 'À VENDA', 'sign.sold': 'VENDIDA', 'edit.drag': '📦 Arraste as caixas',
    'cut.before': 'ANTES', 'cut.after': 'DEPOIS',
  },
  fr: {
    'tool.hand': 'Main', 'tool.mower': 'Tondeuse', 'tool.sponge': 'Éponge', 'tool.scraper': 'Grattoir', 'tool.roller': 'Rouleau', 'tool.crowbar': 'Pied-de-biche', 'tool.hammer': 'Marteau',
    'part.fence': 'Clôture', 'part.post': 'Poteau', 'part.window': 'Fenêtre', 'part.door': 'Porte', 'part.decor': 'Déco', 'part.floor': 'Parquet', 'part.ceiling': 'Plafond', 'part.furniture': 'Meuble',
    'zone.depan': 'Jardin avant', 'zone.belakang': 'Jardin arrière', 'zone.dalam': 'Intérieur',
    'target.trash': 'Déchets', 'target.leaves': 'Feuilles mortes', 'target.grass': 'Mauvaises herbes', 'target.stain': 'Tache', 'target.wall': 'Mur', 'target.hull': 'Coque du bateau',
    'done.grass': '✓ Pelouse nette', 'done.wall': '✓ Mur terminé', 'done.hull': '✓ Le bateau est comme neuf !', 'done.part': '✓ {x} installé', 'repaint': '🎨 Repeindre ?',
    'tip.markers': 'Icônes flottantes = travaux à faire', 'tip.sweep': '👆 Maintiens et glisse pour balayer', 'toast.zone': '✨ {x} terminé !', 'toast.milestone': '🏠 {x}% fait !',
    'toast.fetch': '📦 Prends : {x} dans une caisse', 'toast.next': 'Ensuite : {x}',
    'ui.play': '▶ JOUER', 'ui.pause': 'Pause', 'ui.resume': '▶ Reprendre', 'ui.tasks': '📋 Tâches', 'ui.sound': '🔊 Son', 'ui.soundOff': '🔇 Son',
    'ui.markersOn': '📍 Repères : Oui', 'ui.markersOff': '📍 Repères : Non', 'ui.reset': '↺ Recommencer', 'ui.resetSure': '⚠ Sûr ? Tout sera perdu', 'ui.back': '← Retour',
    'ui.board': '🏆 Classement', 'ui.boardTitle': 'Meilleurs rénovateurs', 'ui.loading': 'Chargement…', 'ui.empty': 'Pas encore de scores', 'ui.you': 'Ton rang',
    'win.stamp': 'VENDUE !', 'win.title': 'Maison vendue !', 'win.sale': '🏡 Prix de vente', 'win.total': '💰 Gains totaux', 'win.next': '🏡 Maison suivante',
    'sign.house': 'MAISON', 'sign.forSale': 'À VENDRE', 'sign.sold': 'VENDUE', 'edit.drag': '📦 Déplace les caisses',
    'cut.before': 'AVANT', 'cut.after': 'APRÈS',
  },
  de: {
    'tool.hand': 'Hand', 'tool.mower': 'Rasenmäher', 'tool.sponge': 'Schwamm', 'tool.scraper': 'Spachtel', 'tool.roller': 'Farbroller', 'tool.crowbar': 'Brechstange', 'tool.hammer': 'Hammer',
    'part.fence': 'Zaun', 'part.post': 'Pfosten', 'part.window': 'Fenster', 'part.door': 'Tür', 'part.decor': 'Deko', 'part.floor': 'Boden', 'part.ceiling': 'Decke', 'part.furniture': 'Möbel',
    'zone.depan': 'Vorgarten', 'zone.belakang': 'Garten', 'zone.dalam': 'Innenraum',
    'target.trash': 'Müll', 'target.leaves': 'Laub', 'target.grass': 'Unkraut', 'target.stain': 'Fleck', 'target.wall': 'Wand', 'target.hull': 'Bootsrumpf',
    'done.grass': '✓ Rasen gepflegt', 'done.wall': '✓ Wand fertig', 'done.hull': '✓ Das Boot ist wie neu!', 'done.part': '✓ {x} eingebaut', 'repaint': '🎨 Neu streichen?',
    'tip.markers': 'Schwebende Symbole = Aufgaben', 'tip.sweep': '👆 Halten & ziehen zum Bearbeiten', 'toast.zone': '✨ {x} fertig!', 'toast.milestone': '🏠 {x}% geschafft!',
    'toast.fetch': '📦 Hol {x} aus einer Kiste', 'toast.next': 'Weiter: {x}',
    'ui.play': '▶ SPIELEN', 'ui.pause': 'Pause', 'ui.resume': '▶ Weiter', 'ui.tasks': '📋 Aufgaben', 'ui.sound': '🔊 Ton', 'ui.soundOff': '🔇 Ton',
    'ui.markersOn': '📍 Markierungen: An', 'ui.markersOff': '📍 Markierungen: Aus', 'ui.reset': '↺ Neu starten', 'ui.resetSure': '⚠ Sicher? Alles geht verloren', 'ui.back': '← Zurück',
    'ui.board': '🏆 Bestenliste', 'ui.boardTitle': 'Top-Renovierer', 'ui.loading': 'Lädt…', 'ui.empty': 'Noch keine Punkte', 'ui.you': 'Dein Rang',
    'win.stamp': 'VERKAUFT!', 'win.title': 'Haus verkauft!', 'win.sale': '🏡 Verkaufspreis', 'win.total': '💰 Gesamtverdienst', 'win.next': '🏡 Nächstes Haus',
    'sign.house': 'HAUS', 'sign.forSale': 'ZU VERKAUFEN', 'sign.sold': 'VERKAUFT', 'edit.drag': '📦 Kisten verschieben',
    'cut.before': 'VORHER', 'cut.after': 'NACHHER',
  },
  it: {
    'tool.hand': 'Mano', 'tool.mower': 'Tosaerba', 'tool.sponge': 'Spugna', 'tool.scraper': 'Raschietto', 'tool.roller': 'Rullo', 'tool.crowbar': 'Piede di porco', 'tool.hammer': 'Martello',
    'part.fence': 'Recinto', 'part.post': 'Pilastro', 'part.window': 'Finestra', 'part.door': 'Porta', 'part.decor': 'Decoro', 'part.floor': 'Pavimento', 'part.ceiling': 'Soffitto', 'part.furniture': 'Mobile',
    'zone.depan': 'Giardino davanti', 'zone.belakang': 'Cortile', 'zone.dalam': 'Interni',
    'target.trash': 'Rifiuti', 'target.leaves': 'Foglie secche', 'target.grass': 'Erbacce', 'target.stain': 'Macchia', 'target.wall': 'Muro', 'target.hull': 'Scafo della barca',
    'done.grass': '✓ Prato in ordine', 'done.wall': '✓ Muro finito', 'done.hull': '✓ La barca è come nuova!', 'done.part': '✓ {x} installato', 'repaint': '🎨 Ridipingere?',
    'tip.markers': 'Icone fluttuanti = lavori da fare', 'tip.sweep': '👆 Tieni premuto e trascina', 'toast.zone': '✨ {x} fatto!', 'toast.milestone': '🏠 {x}% completato!',
    'toast.fetch': '📦 Prendi {x} da una cassa', 'toast.next': 'Poi: {x}',
    'ui.play': '▶ GIOCA', 'ui.pause': 'Pausa', 'ui.resume': '▶ Riprendi', 'ui.tasks': '📋 Lavori', 'ui.sound': '🔊 Audio', 'ui.soundOff': '🔇 Audio',
    'ui.markersOn': '📍 Indicatori: Sì', 'ui.markersOff': '📍 Indicatori: No', 'ui.reset': '↺ Ricomincia', 'ui.resetSure': '⚠ Sicuro? Perderai tutto', 'ui.back': '← Indietro',
    'ui.board': '🏆 Classifica', 'ui.boardTitle': 'Migliori ristrutturatori', 'ui.loading': 'Caricamento…', 'ui.empty': 'Ancora nessun punteggio', 'ui.you': 'La tua posizione',
    'win.stamp': 'VENDUTA!', 'win.title': 'Casa venduta!', 'win.sale': '🏡 Prezzo di vendita', 'win.total': '💰 Guadagni totali', 'win.next': '🏡 Prossima casa',
    'sign.house': 'CASA', 'sign.forSale': 'VENDESI', 'sign.sold': 'VENDUTA', 'edit.drag': '📦 Trascina le casse',
    'cut.before': 'PRIMA', 'cut.after': 'DOPO',
  },
  ru: {
    'tool.hand': 'Рука', 'tool.mower': 'Газонокосилка', 'tool.sponge': 'Губка', 'tool.scraper': 'Скребок', 'tool.roller': 'Валик', 'tool.crowbar': 'Лом', 'tool.hammer': 'Молоток',
    'part.fence': 'Забор', 'part.post': 'Столб', 'part.window': 'Окно', 'part.door': 'Дверь', 'part.decor': 'Декор', 'part.floor': 'Пол', 'part.ceiling': 'Потолок', 'part.furniture': 'Мебель',
    'zone.depan': 'Передний двор', 'zone.belakang': 'Задний двор', 'zone.dalam': 'Дом',
    'target.trash': 'Мусор', 'target.leaves': 'Сухие листья', 'target.grass': 'Сорняки', 'target.stain': 'Пятно', 'target.wall': 'Стена', 'target.hull': 'Корпус лодки',
    'done.grass': '✓ Газон в порядке', 'done.wall': '✓ Стена готова', 'done.hull': '✓ Лодка как новая!', 'done.part': '✓ {x}: установлено', 'repaint': '🎨 Перекрасить?',
    'tip.markers': 'Значки в воздухе = работа', 'tip.sweep': '👆 Держи и веди, чтобы обработать', 'toast.zone': '✨ {x}: готово!', 'toast.milestone': '🏠 Готово на {x}%!',
    'toast.fetch': '📦 Возьми «{x}» из ящика', 'toast.next': 'Далее: {x}',
    'ui.play': '▶ ИГРАТЬ', 'ui.pause': 'Пауза', 'ui.resume': '▶ Продолжить', 'ui.tasks': '📋 Задачи', 'ui.sound': '🔊 Звук', 'ui.soundOff': '🔇 Звук',
    'ui.markersOn': '📍 Метки: Вкл', 'ui.markersOff': '📍 Метки: Выкл', 'ui.reset': '↺ Заново', 'ui.resetSure': '⚠ Точно? Прогресс пропадёт', 'ui.back': '← Назад',
    'ui.board': '🏆 Рейтинг', 'ui.boardTitle': 'Лучшие мастера', 'ui.loading': 'Загрузка…', 'ui.empty': 'Пока нет результатов', 'ui.you': 'Твоё место',
    'win.stamp': 'ПРОДАНО!', 'win.title': 'Дом продан!', 'win.sale': '🏡 Цена продажи', 'win.total': '💰 Всего заработано', 'win.next': '🏡 Следующий дом',
    'sign.house': 'ДОМ', 'sign.forSale': 'ПРОДАЁТСЯ', 'sign.sold': 'ПРОДАН', 'edit.drag': '📦 Перетащи ящики',
    'cut.before': 'ДО', 'cut.after': 'ПОСЛЕ',
  },
  ja: {
    'tool.hand': '手', 'tool.mower': '芝刈り機', 'tool.sponge': 'スポンジ', 'tool.scraper': 'スクレーパー', 'tool.roller': 'ローラー', 'tool.crowbar': 'バール', 'tool.hammer': 'ハンマー',
    'part.fence': 'フェンス', 'part.post': '柱', 'part.window': '窓', 'part.door': 'ドア', 'part.decor': '飾り', 'part.floor': '床', 'part.ceiling': '天井', 'part.furniture': '家具',
    'zone.depan': '前庭', 'zone.belakang': '裏庭', 'zone.dalam': '室内',
    'target.trash': 'ゴミ', 'target.leaves': '落ち葉', 'target.grass': '雑草', 'target.stain': 'シミ', 'target.wall': '壁', 'target.hull': '船体',
    'done.grass': '✓ 芝生きれい', 'done.wall': '✓ 壁完成', 'done.hull': '✓ 船が新品みたい！', 'done.part': '✓ {x} 設置済み', 'repaint': '🎨 塗り直す？',
    'tip.markers': '浮いているアイコン＝作業', 'tip.sweep': '👆 押したままなぞろう', 'toast.zone': '✨ {x} 完了！', 'toast.milestone': '🏠 {x}% 完了！',
    'toast.fetch': '📦 箱から{x}を取ろう', 'toast.next': '次：{x}',
    'ui.play': '▶ プレイ', 'ui.pause': '一時停止', 'ui.resume': '▶ 再開', 'ui.tasks': '📋 作業リスト', 'ui.sound': '🔊 サウンド', 'ui.soundOff': '🔇 サウンド',
    'ui.markersOn': '📍 マーカー：オン', 'ui.markersOff': '📍 マーカー：オフ', 'ui.reset': '↺ 最初から', 'ui.resetSure': '⚠ 本当に？進行が消えます', 'ui.back': '← 戻る',
    'ui.board': '🏆 ランキング', 'ui.boardTitle': 'トップリフォーマー', 'ui.loading': '読み込み中…', 'ui.empty': 'まだスコアがありません', 'ui.you': 'あなたの順位',
    'win.stamp': '売約済み！', 'win.title': '家が売れた！', 'win.sale': '🏡 売却価格', 'win.total': '💰 総収入', 'win.next': '🏡 次の家へ',
    'sign.house': '住宅', 'sign.forSale': '売出中', 'sign.sold': '売約済', 'edit.drag': '📦 箱をドラッグ',
    'cut.before': 'ビフォー', 'cut.after': 'アフター',
  },
  ko: {
    'tool.hand': '손', 'tool.mower': '잔디깎이', 'tool.sponge': '스펀지', 'tool.scraper': '스크레이퍼', 'tool.roller': '페인트 롤러', 'tool.crowbar': '쇠지렛대', 'tool.hammer': '망치',
    'part.fence': '울타리', 'part.post': '기둥', 'part.window': '창문', 'part.door': '문', 'part.decor': '장식', 'part.floor': '바닥', 'part.ceiling': '천장', 'part.furniture': '가구',
    'zone.depan': '앞마당', 'zone.belakang': '뒷마당', 'zone.dalam': '실내',
    'target.trash': '쓰레기', 'target.leaves': '낙엽', 'target.grass': '잡초', 'target.stain': '얼룩', 'target.wall': '벽', 'target.hull': '보트 선체',
    'done.grass': '✓ 잔디 정리 완료', 'done.wall': '✓ 벽 완료', 'done.hull': '✓ 보트가 새것 같아요!', 'done.part': '✓ {x} 설치 완료', 'repaint': '🎨 다시 칠할까요?',
    'tip.markers': '떠 있는 아이콘 = 할 일', 'tip.sweep': '👆 누른 채로 문질러요', 'toast.zone': '✨ {x} 완료!', 'toast.milestone': '🏠 {x}% 완료!',
    'toast.fetch': '📦 상자에서 {x} 가져오기', 'toast.next': '다음: {x}',
    'ui.play': '▶ 플레이', 'ui.pause': '일시정지', 'ui.resume': '▶ 계속', 'ui.tasks': '📋 작업 목록', 'ui.sound': '🔊 소리', 'ui.soundOff': '🔇 소리',
    'ui.markersOn': '📍 표시: 켬', 'ui.markersOff': '📍 표시: 끔', 'ui.reset': '↺ 처음부터', 'ui.resetSure': '⚠ 정말요? 진행이 사라져요', 'ui.back': '← 뒤로',
    'ui.board': '🏆 순위표', 'ui.boardTitle': '최고의 리모델러', 'ui.loading': '불러오는 중…', 'ui.empty': '아직 점수가 없어요', 'ui.you': '내 순위',
    'win.stamp': '판매 완료!', 'win.title': '집이 팔렸어요!', 'win.sale': '🏡 판매가', 'win.total': '💰 총 수입', 'win.next': '🏡 다음 집',
    'sign.house': '주택', 'sign.forSale': '매매', 'sign.sold': '판매완료', 'edit.drag': '📦 상자를 끌어 옮기기',
    'cut.before': '전', 'cut.after': '후',
  },
  zh: {
    'tool.hand': '手', 'tool.mower': '割草机', 'tool.sponge': '海绵', 'tool.scraper': '刮刀', 'tool.roller': '滚筒刷', 'tool.crowbar': '撬棍', 'tool.hammer': '锤子',
    'part.fence': '围栏', 'part.post': '立柱', 'part.window': '窗户', 'part.door': '门', 'part.decor': '装饰', 'part.floor': '地板', 'part.ceiling': '天花板', 'part.furniture': '家具',
    'zone.depan': '前院', 'zone.belakang': '后院', 'zone.dalam': '室内',
    'target.trash': '垃圾', 'target.leaves': '落叶', 'target.grass': '杂草', 'target.stain': '污渍', 'target.wall': '墙壁', 'target.hull': '船体',
    'done.grass': '✓ 草坪已整理', 'done.wall': '✓ 墙壁完成', 'done.hull': '✓ 小船焕然一新！', 'done.part': '✓ {x}已安装', 'repaint': '🎨 重新粉刷？',
    'tip.markers': '漂浮图标 = 待完成的活', 'tip.sweep': '👆 按住并拖动来处理', 'toast.zone': '✨ {x}完成！', 'toast.milestone': '🏠 已完成{x}%！',
    'toast.fetch': '📦 去材料箱拿{x}', 'toast.next': '下一步：{x}',
    'ui.play': '▶ 开始', 'ui.pause': '暂停', 'ui.resume': '▶ 继续', 'ui.tasks': '📋 任务列表', 'ui.sound': '🔊 声音', 'ui.soundOff': '🔇 声音',
    'ui.markersOn': '📍 标记：开', 'ui.markersOff': '📍 标记：关', 'ui.reset': '↺ 重新开始', 'ui.resetSure': '⚠ 确定吗？进度将丢失', 'ui.back': '← 返回',
    'ui.board': '🏆 排行榜', 'ui.boardTitle': '顶级翻新师', 'ui.loading': '加载中…', 'ui.empty': '暂无分数', 'ui.you': '你的排名',
    'win.stamp': '已售出！', 'win.title': '房子卖掉了！', 'win.sale': '🏡 售价', 'win.total': '💰 总收入', 'win.next': '🏡 下一栋房子',
    'sign.house': '房屋', 'sign.forSale': '出售', 'sign.sold': '已售', 'edit.drag': '📦 拖动材料箱',
    'cut.before': '之前', 'cut.after': '之后',
  },
  tr: {
    'tool.hand': 'El', 'tool.mower': 'Çim Biçici', 'tool.sponge': 'Sünger', 'tool.scraper': 'Spatula', 'tool.roller': 'Boya Rulosu', 'tool.crowbar': 'Levye', 'tool.hammer': 'Çekiç',
    'part.fence': 'Çit', 'part.post': 'Direk', 'part.window': 'Pencere', 'part.door': 'Kapı', 'part.decor': 'Dekor', 'part.floor': 'Zemin', 'part.ceiling': 'Tavan', 'part.furniture': 'Mobilya',
    'zone.depan': 'Ön Bahçe', 'zone.belakang': 'Arka Bahçe', 'zone.dalam': 'İç Mekân',
    'target.trash': 'Çöp', 'target.leaves': 'Kuru Yapraklar', 'target.grass': 'Yabani Ot', 'target.stain': 'Leke', 'target.wall': 'Duvar', 'target.hull': 'Tekne gövdesi',
    'done.grass': '✓ Çimler düzgün', 'done.wall': '✓ Duvar bitti', 'done.hull': '✓ Tekne yepyeni gibi!', 'done.part': '✓ {x} takıldı', 'repaint': '🎨 Yeniden boya?',
    'tip.markers': 'Havadaki simgeler = yapılacak işler', 'tip.sweep': '👆 Basılı tut ve sürükle', 'toast.zone': '✨ {x} tamam!', 'toast.milestone': '🏠 %{x} bitti!',
    'toast.fetch': '📦 Kutudan {x} al', 'toast.next': 'Sıradaki: {x}',
    'ui.play': '▶ OYNA', 'ui.pause': 'Duraklatıldı', 'ui.resume': '▶ Devam', 'ui.tasks': '📋 Görevler', 'ui.sound': '🔊 Ses', 'ui.soundOff': '🔇 Ses',
    'ui.markersOn': '📍 İşaretler: Açık', 'ui.markersOff': '📍 İşaretler: Kapalı', 'ui.reset': '↺ Baştan Başla', 'ui.resetSure': '⚠ Emin misin? İlerleme silinir', 'ui.back': '← Geri',
    'ui.board': '🏆 Sıralama', 'ui.boardTitle': 'En İyi Ustalar', 'ui.loading': 'Yükleniyor…', 'ui.empty': 'Henüz skor yok', 'ui.you': 'Sıran',
    'win.stamp': 'SATILDI!', 'win.title': 'Ev satıldı!', 'win.sale': '🏡 Satış fiyatı', 'win.total': '💰 Toplam kazanç', 'win.next': '🏡 Sonraki ev',
    'sign.house': 'EV', 'sign.forSale': 'SATILIK', 'sign.sold': 'SATILDI', 'edit.drag': '📦 Kutuları sürükle',
    'cut.before': 'ÖNCE', 'cut.after': 'SONRA',
  },
};

export const LANGS = Object.keys(STR);

/** Pick the first supported device language; English otherwise. */
export function detectLang(list = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || []) {
  for (const l of list) {
    const code = String(l || '').toLowerCase().split(/[-_]/)[0];
    if (code === 'in') return 'id'; // legacy Indonesian code
    if (STR[code]) return code;
  }
  return 'en';
}

let lang = 'en';
export const setLang = (l) => { lang = STR[l] ? l : 'en'; };
export const getLang = () => lang;

/** Translate `key`, filling {x}; falls back to English, then to the key itself. */
export function t(key, x) {
  const s = (STR[lang] && STR[lang][key]) || STR.en[key] || key;
  return x === undefined ? s : s.replace('{x}', x);
}

export const money = (n) => `$${Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : lang)}`;

export { STR };
