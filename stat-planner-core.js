export const STAT_NAMES = Object.freeze(['STR', 'VIT', 'AGI', 'INT', 'WIS']);
const BASE_ONE_STATS = Object.freeze({ STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 1, WIS: 1 });
export const DEFAULT_BASE_STATS = Object.freeze({ ...BASE_ONE_STATS, STR: 3, VIT: 3 });
const race = (label, bonuses) => Object.freeze({ label, baseStats: Object.freeze({ ...BASE_ONE_STATS, ...bonuses }) });
export const RACES = Object.freeze({
  human: Object.freeze({ label: 'Human', baseStats: DEFAULT_BASE_STATS }),
  corrupted_human: race('Corrupted Human', { STR: 4, VIT: 4 }),
  dwarf: race('Dwarf', { VIT: 4, WIS: 4 }),
  gnome: race('Gnome', { VIT: 3, WIS: 3 }),
  elf: race('Elf', { INT: 3, WIS: 3 }),
  high_elf: race('High Elf', { INT: 4, WIS: 4 }),
  dark_elf: race('Dark Elf', { INT: 3, DEX: 3 }),
  night_elf: race('Night Elf', { INT: 4, DEX: 4 }),
  beastmen_cat: race('Beastmen Cat', { AGI: 3, DEX: 3 }),
  beastmen_wolf: race('Beastmen Wolf', { STR: 3, DEX: 3 }),
  beastmen_fox: race('Beastmen Fox', { AGI: 4, DEX: 4 }),
  beastmen_red_panda: race('Beastmen Red Panda', { STR: 4, DEX: 4 })
});
export const MAX_POINTS = 150;
export const MAX_STAT = 99;
export const MAX_LEVEL = 50;
export const POINTS_PER_LEVEL = 3;
const TIERS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

export function pointsForLevel(level) {
  const validLevel = Number.isSafeInteger(level) ? Math.min(MAX_LEVEL, Math.max(1, level)) : MAX_LEVEL;
  return validLevel * POINTS_PER_LEVEL;
}

export function createStats(baseStats = DEFAULT_BASE_STATS) {
  return Object.fromEntries(STAT_NAMES.map(name => [name, baseStats[name]]));
}

export function pointSummary(stats, baseStats = DEFAULT_BASE_STATS, level = MAX_LEVEL) {
  const used = STAT_NAMES.reduce((sum, name) => sum + (stats[name] - baseStats[name]), 0);
  const total = pointsForLevel(level);
  return { total, used, remaining: total - used };
}

export function skillBook(stat) {
  const unlocked = Math.floor(stat / 3);
  if (unlocked < 1) return null;
  const tier = Math.floor((unlocked - 1) / 6);
  return { tier: TIERS[tier] ?? TIERS.at(-1), level: ((unlocked - 1) % 6) + 1 };
}

export function setStat(stats, name, requested, baseStats = DEFAULT_BASE_STATS, level = MAX_LEVEL) {
  if (!STAT_NAMES.includes(name) || !Number.isSafeInteger(requested)) return stats;
  const base = baseStats[name];
  const available = pointSummary(stats, baseStats, level).remaining + (stats[name] - base);
  return { ...stats, [name]: Math.min(MAX_STAT, base + available, Math.max(base, requested)) };
}

export function restoreStats(saved, baseStats = DEFAULT_BASE_STATS, level = MAX_LEVEL) {
  let stats = createStats(baseStats);
  if (!saved || typeof saved !== 'object') return stats;
  for (const name of STAT_NAMES) {
    if (Number.isSafeInteger(saved[name])) stats = setStat(stats, name, saved[name], baseStats, level);
  }
  return stats;
}

export function changeBaseStats(stats, previousBaseStats, nextBaseStats) {
  return Object.fromEntries(STAT_NAMES.map(name => [
    name,
    Math.min(MAX_STAT, nextBaseStats[name] + Math.max(0, stats[name] - previousBaseStats[name]))
  ]));
}
