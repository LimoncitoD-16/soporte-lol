// Conocimiento base de campeones (roles habituales y rasgos). Los campeones nuevos que
// no estén aquí se clasifican solos usando las etiquetas oficiales de Data Dragon,
// así que la app sigue funcionando con parches nuevos sin cambios.
// Puedes editar/ampliar este archivo o crear "meta.json" en la carpeta de datos (ver README).

const ROLES = {
  TOP: 'Aatrox Ambessa Camille Chogath Darius DrMundo Fiora Gangplank Garen Gnar Gragas Gwen Heimerdinger Illaoi Irelia Jax Jayce KSante Kayle Kennen Kled Malphite Mordekaiser Nasus Olaf Ornn Pantheon Poppy Quinn Renekton Riven Rumble Sett Shen Singed Sion Skarner Teemo Trundle Tryndamere Urgot Vayne Vladimir Volibear Warwick MonkeyKing Yasuo Yone Yorick Akali Aurora Cassiopeia Zac Sylas Smolder Kayle Zaahen',
  JUNGLE: 'Locke Amumu Belveth Briar Diana Ekko Elise Evelynn Fiddlesticks Gragas Graves Hecarim Ivern JarvanIV Karthus Kayn Khazix Kindred LeeSin Lillia MasterYi Nidalee Nocturne Nunu Poppy Rammus RekSai Rengar Sejuani Shaco Shyvana Skarner Talon Taliyah Trundle Udyr Vi Viego Volibear Warwick MonkeyKing XinZhao Zac Zyra Naafiri Qiyana',
  MIDDLE: 'Ahri Akali Akshan Anivia Annie AurelionSol Aurora Azir Cassiopeia Corki Diana Ekko Fizz Galio Hwei Irelia Kassadin Katarina Leblanc Lissandra Locke Lux Malzahar Mel Naafiri Neeko Orianna Qiyana Ryze Sylas Syndra Taliyah Talon TwistedFate Veigar Vex Viktor Vladimir Xerath Yasuo Yone Zed Zoe Ziggs Smolder Tristana Swain',
  BOTTOM: 'Aphelios Ashe Caitlyn Corki Draven Ezreal Jhin Jinx Kaisa Kalista KogMaw Lucian MissFortune Nilah Samira Senna Sivir Smolder Tristana Twitch Varus Vayne Xayah Yunara Zeri Ziggs Swain Seraphine Hwei Mel',
  UTILITY: 'Alistar Bard Blitzcrank Brand Braum Janna Karma Leona Lulu Lux Maokai Milio Morgana Nami Nautilus Neeko Pantheon Poppy Pyke Rakan Rell Renata Senna Seraphine Sona Soraka Swain TahmKench Taric Thresh Velkoz Xerath Yuumi Zilean Zyra Hwei Mel Elise Camille Shaco'
};

// Rasgos que Data Dragon no trae: se usan para dar razones en el draft.
const TRAITS = {
  engage: 'Alistar Amumu Leona Nautilus Rell Rakan Malphite Sejuani Zac JarvanIV Vi Hecarim Ornn Sion Gragas Maokai Blitzcrank Thresh Pyke Rammus Nunu Diana Kennen Wukong MonkeyKing Galio Skarner Lillia Poppy Taric Braum Lissandra Annie Ambessa KSante',
  scaling: 'Kayle Kassadin Vayne Jinx Veigar Nasus Smolder KogMaw Aphelios Twitch AurelionSol Azir Cassiopeia Viktor Ryze Senna Kindred MasterYi Karthus Vladimir Sion Ornn Gangplank Zeri Kaisa Yunara Belveth Gwen Jax Fiora Anivia Hwei',
  early: 'Draven Renekton Pantheon LeeSin Elise Lucian Darius Kled Nidalee Shaco Rengar XinZhao Taliyah Leblanc Kalista Samira Caitlyn Olaf Briar Udyr Talon Qiyana Pyke Blitzcrank Zed Sett Akshan Graves',
  heal: 'Locke Soraka Yuumi Aatrox Vladimir Swain Sylas DrMundo Warwick Fiddlesticks Briar Nami Sona Seraphine Illaoi Olaf Volibear Renata Milio Senna Taric Sett Belveth Gwen Ivern Kayn Nasus Zac Mordekaiser Udyr',
  poke: 'Xerath Velkoz Ziggs Jayce Lux Zoe Varus Ezreal Nidalee Corki Hwei Karma Brand Caitlyn Jhin Kennen Teemo',
  peel: 'Janna Lulu Braum Milio Yuumi Taric Karma Renata Soraka Nami Thresh TahmKench Zilean Bard',
  splitpush: 'Fiora Jax Tryndamere Yorick Camille Nasus Shen Gwen Trundle Riven Yone Irelia Kayle Quinn Udyr Sion',
  hardcc: 'Leona Nautilus Morgana Lux Ashe Amumu Malphite Sejuani Lissandra Orianna Annie Galio Rell Alistar Thresh Blitzcrank Maokai Zac Ornn Sion Vi Cassiopeia Neeko Seraphine Zyra Taric Rakan Ahri Veigar Anivia Varus Jhin Twisted TwistedFate Vex Ambessa KSante'
};

function toSet(str) { return new Set(str.split(/\s+/).filter(Boolean)); }
const ROLE_SETS = Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, toSet(v)]));
const TRAIT_SETS = Object.fromEntries(Object.entries(TRAITS).map(([k, v]) => [k, toSet(v)]));

const ROLE_NAMES = { TOP: 'Top', JUNGLE: 'Jungla', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Support' };

// Roles de un campeón: lista conocida o, si es nuevo, deducido de sus etiquetas oficiales.
function rolesOf(champ) {
  const known = Object.keys(ROLE_SETS).filter(r => ROLE_SETS[r].has(champ.id));
  if (known.length) return known;
  const t = champ.tags || [];
  const out = [];
  if (t.includes('Marksman')) out.push('BOTTOM');
  if (t.includes('Support')) out.push('UTILITY');
  if (t.includes('Mage')) out.push('MIDDLE');
  if (t.includes('Assassin')) out.push('MIDDLE', 'JUNGLE');
  if (t.includes('Fighter')) out.push('TOP', 'JUNGLE');
  if (t.includes('Tank')) out.push('TOP', 'UTILITY');
  return [...new Set(out)].slice(0, 2);
}

function has(trait, champ) { return TRAIT_SETS[trait] ? TRAIT_SETS[trait].has(champ.id) : false; }

// Campeones cuyo daño es mágico aunque sus valores oficiales digan lo contrario
const AP_CHAMPS = new Set('Gwen Teemo Mordekaiser Sylas Diana Ekko Lillia Rumble Kennen Akali Katarina Evelynn Fizz Elise Nidalee Gragas Kassadin Vladimir Swain Aurora Singed Fiddlesticks Karthus Brand Zac Amumu Nunu Kayle Chogath Sejuani Maokai Galio Shyvana Leblanc Ahri Malphite Mel Hwei Seraphine Lux Morgana Zyra Neeko Vex Taliyah'.split(' '));
const AD_CHAMPS = new Set('Kaisa Varus Corki Ezreal Jax Belveth Xayah Yunara Smolder'.split(' '));
// Tipo de daño principal según los valores oficiales de ataque/magia
function damageType(champ) {
  if (AP_CHAMPS.has(champ.id)) return 'AP';
  if (AD_CHAMPS.has(champ.id)) return 'AD';
  const a = (champ.info && champ.info.attack) || 0;
  const m = (champ.info && champ.info.magic) || 0;
  if (m >= a + 2) return 'AP';
  if (a >= m + 2) return 'AD';
  return a >= m ? 'AD' : 'AP';
}

function isFrontline(champ) { return (champ.tags || []).includes('Tank') || ((champ.info && champ.info.defense) || 0) >= 7; }
function isRanged(champ) { return ((champ.stats && champ.stats.attackrange) || 0) >= 300; }

module.exports = { ROLES, ROLE_SETS, TRAIT_SETS, ROLE_NAMES, rolesOf, has, damageType, isFrontline, isRanged };
