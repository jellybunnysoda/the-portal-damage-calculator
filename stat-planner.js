import { STAT_NAMES, RACES, MAX_STAT, MAX_LEVEL, createStats, pointSummary, skillBook, setStat, restoreStats, changeBaseStats } from './stat-planner-core.js?v=20261212-level-points';

const STORAGE_KEY = 'the-portal-stat-planner-v3';
const PREVIOUS_STORAGE_KEY = 'the-portal-stat-planner-v2';
const OLD_STORAGE_KEY = 'the-portal-stat-planner-v1';
const LEGACY_BASE_STATS = Object.freeze({ STR: 1, VIT: 1, AGI: 1, DEX: 1, INT: 1, WIS: 1 });
const BOOK_IMAGES = Object.freeze({
  STR: './assets/skill-book-str.webp',
  VIT: './assets/skill-book-vit.webp',
  AGI: './assets/skill-book-agi.webp',
  INT: './assets/skill-book-int.webp',
  WIS: './assets/skill-book-wis.webp'
});
const entries = new Map();
const books = new Map();
const statEntries = document.getElementById('statEntries');
const bookGallery = document.getElementById('bookGallery');
const raceSelect = document.getElementById('raceSelect');
const levelInput = document.getElementById('levelInput');
for (const [id, { label }] of Object.entries(RACES)) raceSelect.add(new Option(label, id));
let raceId = 'human';
let characterLevel = MAX_LEVEL;
let baseStats = RACES[raceId].baseStats;
let stats = createStats(baseStats);
let hasRendered = false;

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && RACES[saved.raceId]) {
    raceId = saved.raceId;
    baseStats = RACES[raceId].baseStats;
    characterLevel = Number.isSafeInteger(saved.level) ? Math.min(MAX_LEVEL, Math.max(1, saved.level)) : MAX_LEVEL;
    stats = restoreStats(saved.stats, baseStats, characterLevel);
  } else {
    const previous = JSON.parse(localStorage.getItem(PREVIOUS_STORAGE_KEY));
    if (previous?.raceId === 'default') {
      const oldStats = restoreStats(previous.stats, LEGACY_BASE_STATS);
      stats = changeBaseStats(oldStats, LEGACY_BASE_STATS, baseStats);
    } else if (previous && RACES[previous.raceId]) {
      raceId = previous.raceId;
      baseStats = RACES[raceId].baseStats;
      stats = restoreStats(previous.stats, baseStats);
    } else {
      const oldStats = restoreStats(JSON.parse(localStorage.getItem(OLD_STORAGE_KEY)), LEGACY_BASE_STATS);
      stats = changeBaseStats(oldStats, LEGACY_BASE_STATS, baseStats);
    }
  }
}
catch { /* Storage may be unavailable or contain older data. */ }
raceSelect.value = raceId;
levelInput.value = String(characterLevel);

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ raceId, level: characterLevel, stats })); }
  catch { /* The planner still works when storage is blocked. */ }
}

function render() {
  const { remaining } = pointSummary(stats, baseStats, characterLevel);
  document.getElementById('remainingPoints').textContent = remaining;
  let unlocked = 0;
  for (const name of STAT_NAMES) {
    const input = entries.get(name);
    if (document.activeElement !== input || input.value !== '') input.value = stats[name];
    input.min = baseStats[name];
    input.max = Math.min(MAX_STAT, baseStats[name] + remaining + (stats[name] - baseStats[name]));
    const { card, level } = books.get(name);
    const result = skillBook(stats[name]);
    const wasHidden = card.hidden;
    card.hidden = !result;
    if (result) {
      level.textContent = `${result.tier} / ${result.level}`;
      if (wasHidden && hasRendered && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        card.classList.remove('isEntering');
        void card.offsetWidth;
        card.classList.add('isEntering');
      }
      unlocked++;
    } else {
      card.classList.remove('isEntering');
    }
  }
  bookGallery.hidden = unlocked === 0;
  bookGallery.dataset.count = unlocked;
  document.getElementById('bookEmpty').hidden = unlocked !== 0;
  hasRendered = true;
}

function update(name, value) {
  const next = setStat(stats, name, value, baseStats, characterLevel);
  if (next === stats) return;
  stats = next;
  save();
  render();
}

for (const name of STAT_NAMES) {
  const label = document.createElement('label');
  label.className = 'plannerStatEntry';
  label.innerHTML = `<input type="number" inputmode="numeric" min="1" max="99" step="1" aria-label="${name} Point"><span>${name}</span>`;
  statEntries.append(label);
  const input = label.querySelector('input');
  entries.set(name, input);
  input.addEventListener('input', () => {
    if (input.value === '') return;
    const value = Number(input.value);
    if (Number.isSafeInteger(value)) update(name, value);
  });
  input.addEventListener('change', () => { input.value = stats[name]; });
  input.addEventListener('blur', () => { input.value = stats[name]; });

  const card = document.createElement('div');
  card.className = 'plannerBookCard';
  card.hidden = true;
  card.addEventListener('animationend', () => card.classList.remove('isEntering'));
  card.innerHTML = `<img src="${BOOK_IMAGES[name]}" alt="${name} Skill Book" width="200" height="200"><strong class="plannerBookLevel"></strong><span class="plannerBookStat">${name}</span>`;
  bookGallery.append(card);
  books.set(name, { card, level: card.querySelector('.plannerBookLevel') });
}

document.getElementById('resetStats').addEventListener('click', () => {
  stats = createStats(baseStats);
  save();
  document.activeElement?.blur();
  render();
});

raceSelect.addEventListener('change', () => {
  if (!RACES[raceSelect.value]) return;
  const nextBaseStats = RACES[raceSelect.value].baseStats;
  stats = changeBaseStats(stats, baseStats, nextBaseStats);
  raceId = raceSelect.value;
  baseStats = nextBaseStats;
  save();
  render();
});

levelInput.addEventListener('change', () => {
  const requested = Number(levelInput.value);
  if (levelInput.value === '' || !Number.isSafeInteger(requested)) {
    levelInput.value = String(characterLevel);
    return;
  }
  characterLevel = Math.min(MAX_LEVEL, Math.max(1, requested));
  levelInput.value = String(characterLevel);
  stats = restoreStats(stats, baseStats, characterLevel);
  save();
  render();
});
levelInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') levelInput.blur();
});

render();
