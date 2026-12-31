// Enfrentamientos de línea conocidos por la comunidad (no son estadísticas oficiales de Riot:
// son matchups clásicos que se repiten parche tras parche). Formato: campeón → quiénes le suelen ganar.
// Se usan para sugerir bans ("le suele ganar a tu campeón") y picks ("le suele ganar a tu rival").
const COUNTERS = {
  // Top
  Aatrox: 'Fiora Irelia Riven', Ambessa: 'Poppy Malphite Vayne', Camille: 'Renekton Jax Poppy', Darius: 'Vayne Quinn Kennen Gnar',
  Fiora: 'Malphite Poppy Pantheon', Garen: 'Vayne Kayle Quinn', Gnar: 'Irelia Jax Olaf', Gwen: 'Irelia Kennen Pantheon',
  Irelia: 'Volibear Warwick Malphite', Jax: 'Malphite Pantheon Kennen', Jayce: 'Irelia Malphite Pantheon', KSante: 'Vayne Fiora Gwen',
  Kayle: 'Renekton Pantheon Darius', Kennen: 'Irelia Malphite Rumble', Malphite: 'Sylas Mordekaiser Kayle', Mordekaiser: 'Vayne Olaf Fiora',
  Nasus: 'Vayne Teemo Darius', Ornn: 'Vayne Fiora Gwen', Riven: 'Renekton Malphite Poppy', Renekton: 'Malphite Quinn Vayne',
  Sett: 'Vayne Teemo Kennen', Shen: 'Mordekaiser Gwen Vayne', Sion: 'Fiora Vayne Gwen', Teemo: 'Pantheon Kennen Jayce',
  Tryndamere: 'Malphite Jax Poppy', Volibear: 'Vayne Kennen Teemo', Yorick: 'Irelia Fiora Jax', Urgot: 'Fiora Vayne Gwen',
  Chogath: 'Vayne Fiora Gwen', DrMundo: 'Vayne Fiora Gwen', Olaf: 'Malphite Teemo Quinn', Illaoi: 'Vayne Fiora Gnar',
  Pantheon: 'Malphite Poppy Sion', Gangplank: 'Irelia Renekton Pantheon', Kled: 'Vayne Quinn Kennen',
  // Mid
  Ahri: 'Kassadin Galio Fizz', Akali: 'Galio Malzahar Lissandra', Annie: 'Xerath Kassadin Lux', AurelionSol: 'Fizz Kassadin Zed',
  Azir: 'Fizz Zed Kassadin', Cassiopeia: 'Xerath Lux Ziggs', Ekko: 'Malzahar Lissandra Galio', Fizz: 'Lissandra Galio Malzahar',
  Kassadin: 'Talon Zed Leblanc', Katarina: 'Galio Lissandra Malzahar', Leblanc: 'Galio Malzahar Lissandra', 
  Orianna: 'Fizz Zed Kassadin', Sylas: 'Cassiopeia Pantheon Talon', Syndra: 'Fizz Kassadin Yasuo', Talon: 'Galio Malzahar Lissandra',
  TwistedFate: 'Fizz Zed Talon', Veigar: 'Xerath Lux Ziggs', Viktor: 'Fizz Zed Kassadin', 
  Yasuo: 'Malphite Renekton Pantheon Annie', Yone: 'Lissandra Malzahar Renekton', Zed: 'Malzahar Lissandra Galio', Zoe: 'Fizz Yasuo Kassadin',
  Hwei: 'Zed Fizz Katarina', Vladimir: 'Xerath Lux Cassiopeia', Anivia: 'Fizz Kassadin Zed', Qiyana: 'Galio Lissandra Malzahar',
  Naafiri: 'Galio Lissandra Malzahar', Ryze: 'Malzahar Zed Cassiopeia', Ziggs: 'Fizz Zed Kassadin',
  Locke: 'Yasuo TwistedFate Zoe Akali Malzahar Lissandra', Akshan: 'Malphite Vex Yasuo', Aurora: 'Fizz Kassadin Yasuo', Corki: 'Fizz Zed Yasuo',
  Diana: 'Pantheon Malzahar Kassadin', Galio: 'Cassiopeia Azir Orianna', Heimerdinger: 'Xerath Ziggs Olaf', Lissandra: 'Orianna Cassiopeia Syndra',
  Malzahar: 'Xerath Orianna Zoe', Mel: 'Yasuo Fizz Kassadin', Neeko: 'Fizz Kassadin Yasuo', Taliyah: 'Fizz Kassadin Yasuo', Velkoz: 'Fizz Zed Yasuo',
  Vex: 'Xerath Ziggs Cassiopeia', Zaahen: 'Vayne Poppy Quinn', Gragas: 'Mordekaiser Sylas Gwen', Rumble: 'Olaf Mordekaiser Malphite',
  Quinn: 'Malphite Yone Irelia', Kalista: 'Caitlyn Ashe Draven', MissFortune: 'Caitlyn Draven Lucian', Nilah: 'Caitlyn Ashe Draven', Tristana: 'Caitlyn Draven Ashe',
  Varus: 'Draven Samira Sivir', Lucian: 'Caitlyn Ashe Vayne', Xayah: 'Caitlyn Draven Ashe', Zeri: 'Caitlyn Draven Lucian', Yunara: 'Draven Caitlyn Lucian',
  Samira: 'Poppy Ashe Caitlyn', Draven: 'Ashe Caitlyn Varus', Swain: 'Cassiopeia Vayne Olaf', Seraphine: 'Blitzcrank Pyke Leona',
  Singed: 'Teemo Vayne Kennen', Poppy: 'Mordekaiser Darius Gwen',
  // Jungla
  Shyvana: 'Trundle Udyr Olaf', Amumu: 'Olaf LeeSin Trundle', Fiddlesticks: 'LeeSin Shaco Nocturne', Hecarim: 'Poppy Trundle Olaf', Ivern: 'Shaco LeeSin Nocturne', Karthus: 'Nocturne LeeSin Khazix',
  Lillia: 'LeeSin Khazix Nocturne', Nidalee: 'Rammus Warwick Udyr', Nocturne: 'Poppy JarvanIV Udyr', Nunu: 'Olaf Trundle MasterYi', Sejuani: 'Trundle Olaf Lillia',
  Zac: 'Trundle Poppy Olaf', Vi: 'Poppy Trundle Rammus', XinZhao: 'Rammus Poppy Trundle', JarvanIV: 'Trundle Poppy Olaf', LeeSin: 'Rammus Poppy Udyr',
  Elise: 'Rammus Udyr Warwick', RekSai: 'Rammus Poppy Trundle', Rammus: 'Lillia Gwen Morgana', Skarner: 'Olaf Trundle Lillia', Udyr: 'Lillia Trundle Kindred',
  Warwick: 'Trundle Udyr Poppy', Trundle: 'Lillia Vayne Kindred', MonkeyKing: 'Poppy Trundle Rammus',
  MasterYi: 'Rammus Poppy JarvanIV', Graves: 'Rammus Poppy JarvanIV', Kindred: 'Rammus Poppy Elise', Shaco: 'Rammus Warwick JarvanIV',
  Evelynn: 'Rammus Warwick LeeSin', Khazix: 'Rammus Warwick JarvanIV', Rengar: 'Rammus Warwick JarvanIV', Belveth: 'Rammus Poppy JarvanIV',
  Viego: 'Rammus Poppy Elise', Kayn: 'Rammus Elise LeeSin', Briar: 'Rammus Poppy Elise',
  // ADC
  Caitlyn: 'Draven Samira Lucian', Ezreal: 'Draven Caitlyn Samira', Jinx: 'Draven Caitlyn Lucian', Kaisa: 'Caitlyn Draven Varus',
  Vayne: 'Caitlyn Draven Ashe', Jhin: 'Draven Samira Lucian', Twitch: 'Draven Caitlyn Lucian', KogMaw: 'Draven Caitlyn Samira',
  Aphelios: 'Draven Caitlyn Lucian', Smolder: 'Draven Caitlyn Samira', Sivir: 'Draven Caitlyn Lucian', Ashe: 'Draven Samira Lucian',
  // Support
  Blitzcrank: 'Morgana Alistar Braum', Thresh: 'Morgana Leona Braum', Pyke: 'Morgana Braum Leona', Nautilus: 'Morgana Braum Alistar',
  Leona: 'Morgana Braum Zyra', Yuumi: 'Pyke Blitzcrank Leona', Soraka: 'Blitzcrank Pyke Leona', Lux: 'Fizz Zed Kassadin Pyke Blitzcrank',
  Senna: 'Blitzcrank Leona Pyke', Sona: 'Blitzcrank Leona Pyke', Nami: 'Blitzcrank Leona Pyke', Lulu: 'Blitzcrank Leona Pyke',
  Bard: 'Morgana Blitzcrank Leona', Brand: 'Pyke Blitzcrank Leona', Maokai: 'Morgana Janna Zyra', Morgana: 'Zyra Brand Xerath', Zyra: 'Pyke Blitzcrank Leona',
  Xerath: 'Fizz Zed Katarina Pyke Blitzcrank', Alistar: 'Morgana Janna Zyra', Braum: 'Zyra Brand Karma', Rell: 'Morgana Janna Braum', Renata: 'Blitzcrank Pyke Zyra',
  TahmKench: 'Zyra Brand Morgana', Taric: 'Zyra Brand Karma', Zilean: 'Blitzcrank Pyke Leona',
  Janna: 'Blitzcrank Leona Pyke', Karma: 'Leona Nautilus Pyke', Milio: 'Blitzcrank Leona Pyke', Rakan: 'Morgana Braum Leona'
};

// Bans populares: campeones que la comunidad banea mucho por lo frustrantes que son.
const POPULAR = {
  TOP: { Darius: 'Si te gana los primeros niveles, la línea se acaba', Teemo: 'Te desgasta a distancia y llena el mapa de setas', Mordekaiser: 'Su definitiva te encierra 1 contra 1', Fiora: 'Gana casi cualquier duelo largo', Yone: 'Muy fuerte y fácil de que escale', Aatrox: 'Se cura muchísimo en peleas largas' },
  JUNGLE: { MasterYi: 'Si se adelanta, gana la partida él solo', Shaco: 'Invade y embosca todo el tiempo', Khazix: 'Asesino que caza a quien esté solo', Evelynn: 'Invisible: emboscadas difíciles de ver', Rengar: 'Te mata desde los arbustos en un salto', Briar: 'Muy agresiva desde el inicio' },
  MIDDLE: { Zed: 'Te mata en un combo si se adelanta', Yasuo: 'Muy popular y difícil de castigar', Yone: 'Muy fuerte y fácil de que escale', Katarina: 'Limpia peleas enteras si se adelanta', Akali: 'Escurridiza y con mucho daño', Sylas: 'Te roba la definitiva', Leblanc: 'Mucho daño y escapes' },
  BOTTOM: { Draven: 'Línea muy agresiva; si gana la línea, gana la partida', Samira: 'Entra sola y borra al equipo', Vayne: 'Destruye tanques al final de la partida', Kaisa: 'Escala y entra a matar a la línea de atrás' },
  UTILITY: { Blitzcrank: 'Un gancho y estás muerto', Pyke: 'Gancho, ejecuciones y mucho oro', Thresh: 'Ganchos y salva a su tirador', Morgana: 'Su escudo anula tu control', Yuumi: 'Casi imposible de atacar' }
};

const toList = (s) => (s || '').split(/\s+/).filter(Boolean);
function countersOf(id) { return toList(COUNTERS[id]); }
function beats(a, b) { return countersOf(b).includes(a); } // ¿"a" le suele ganar a "b"?

module.exports = { COUNTERS, POPULAR, countersOf, beats };
