import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, '..', 'data', 'activities.json');
const backupPath = path.join(__dirname, '..', 'data', 'activities-pass1-backup.json');

const raw = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

// Save backup once before curation
if (!fs.existsSync(backupPath)) {
  fs.writeFileSync(backupPath, JSON.stringify(raw, null, 2), 'utf-8');
}

const byId = new Map(raw.map((a) => [a.id, a]));

// Ids to remove (exact duplicates + redundant/low-signal/non-after-school entries)
const REMOVE_IDS = new Set([
  // Exact duplicates (merged into kept IDs below)
  'studio-one-art-center',
  'chapter-510-youth-writing',
  'kinetic-arts-center-oakland',

  // Redundant OPRYD boilerplate clones (keeping 6 geographically diverse hubs + Studio One + Malonga)
  'opryd-redwood-heights-rec-center',
  'opryd-fm-smith-rec-center',
  'opryd-carmen-flores-rec-center',

  // Redundant identical OPL branch entries (keeping Main Library TeenZone + Cesar Chavez bilingual hub)
  'opl-rockridge-branch-clubs',
  'opl-temescal-branch-clubs',
  'opl-dimond-branch-clubs',
  'opl-montclair-branch-clubs',
  'opl-81st-avenue-branch-clubs',

  // Duplicate franchise tutoring locations (keeping Rockridge flagship + noting other Oakland sites)
  'mathnasium-redwood-heights',
  'kumon-oakland-montclair',

  // Duplicate BGCO branch (keeping East Oakland + West Oakland clubhouses)
  'bgco-ossian-e-carr',

  // Single-school, tot-focused, summer-only, volunteer-only, open-hours, or redundant catch-all entries
  'francophone-charter-basc-french-club',
  'rotary-nature-center-lake-merritt',
  'opryd-lake-merritt-boating-center',
  'avid4-adventure-oakland',
  'ebrpd-roberts-redwood-youth-programs',
  'friends-of-sausal-creek-youth-stewardship',
  'lake-merritt-institute-youth-stewardship',
  'town-park-skatepark-oakland',
  'opryd-aquatics-swim-lessons',
  'youth-uprising',
  'bacr-oakland-expanded-learning',
  'higher-ground-ndc',
]);

// Helper to infer accurate K-12 grade bands from ages
function inferGradeBands(minAge, maxAge) {
  const bands = [];
  if (minAge <= 10 && maxAge >= 5) bands.push('K-5');
  if (minAge <= 13 && maxAge >= 11) bands.push('6-8');
  if (maxAge >= 14 && minAge <= 18) bands.push('9-12');
  if (bands.length === 0) bands.push('K-5');
  return bands;
}

// Merge duplicates carefully into kept records
const studioOneDup = byId.get('studio-one-art-center');
const studioOne = byId.get('opryd-studio-one-art-center');
if (studioOne && studioOneDup) {
  studioOne.primaryCategory = 'Arts & Crafts';
  studioOne.schedule.schoolPickup = true;
  if (!studioOne.schedule.pickupNotes) {
    studioOne.schedule.pickupNotes = 'Walking/van pickup from nearby North Oakland elementary schools — verify current OUSD routes.';
  }
  studioOne.ages = { min: 5, max: 17, label: 'Grades K–12 (Ages 5–17)' };
}

const kineticDup = byId.get('kinetic-arts-center-oakland');
const kinetic = byId.get('kinetic-arts-center');
if (kinetic) {
  kinetic.primaryCategory = 'Music & Performing Arts';
  if (!kinetic.categories.includes('Music & Performing Arts')) {
    kinetic.categories = ['Music & Performing Arts', ...kinetic.categories];
  }
  if (kinetic.ages.min < 5) {
    kinetic.ages.min = 6;
    kinetic.ages.label = 'Grades K–12 (Ages 6–18)';
  }
  if (kineticDup && !kinetic.description.includes('circus')) {
    kinetic.description = kineticDup.description;
  }
}

const chapter = byId.get('chapter-510-dept-of-make-believe');
if (chapter && !chapter.categories.includes('Academic, Chess & Language')) {
  chapter.categories = [...chapter.categories, 'Academic, Chess & Language'];
}

// Add multi-location notes to kept franchise/BGCO hubs
const bgcoWhalen = byId.get('bgco-anna-marie-whalen');
if (bgcoWhalen) {
  bgcoWhalen.registration.notes =
    `${bgcoWhalen.registration.notes || ''} (Also operates Ossian E. Carr Branch in East Oakland and Leonard J. Meltzer Branch in West Oakland.)`.trim();
}
const mathnasium = byId.get('mathnasium-rockridge');
if (mathnasium) {
  mathnasium.registration.notes =
    `${mathnasium.registration.notes || ''} (Additional Oakland location in Redwood Heights.)`.trim();
}
const kumon = byId.get('kumon-oakland-rockridge');
if (kumon) {
  kumon.registration.notes =
    `${kumon.registration.notes || ''} (Additional Oakland location in Montclair.)`.trim();
}

// Filter & normalize K-12 metadata
const curated = raw
  .filter((a) => !REMOVE_IDS.has(a.id))
  .map((a) => {
    const gradeBands = Array.isArray(a.gradeBands) && a.gradeBands.length > 0
      ? a.gradeBands.filter((g) => ['K-5', '6-8', '9-12'].includes(g))
      : inferGradeBands(a.ages?.min ?? 5, a.ages?.max ?? 18);

    const schedule = {
      ...a.schedule,
      pickupNotes:
        typeof a.schedule?.pickupNotes === 'string'
          ? a.schedule.pickupNotes
          : a.schedule?.schoolPickup
            ? 'School pickup offered for select nearby Oakland schools — confirm route availability.'
            : '',
    };

    return {
      ...a,
      gradeBands: gradeBands.length > 0 ? gradeBands : inferGradeBands(a.ages?.min ?? 5, a.ages?.max ?? 18),
      schedule,
    };
  });

fs.writeFileSync(dataPath, JSON.stringify(curated, null, 2), 'utf-8');

const counts = { 'K-5': 0, '6-8': 0, '9-12': 0 };
const cats = {};
curated.forEach((a) => {
  a.gradeBands.forEach((g) => {
    counts[g] += 1;
  });
  cats[a.primaryCategory] = (cats[a.primaryCategory] || 0) + 1;
});

console.log(`Curated ${raw.length} -> ${curated.length} high-signal Oakland K–12 programs.`);
console.log('Removed:', raw.length - curated.length);
console.log('Grade bands:', counts);
console.log('Categories:', cats);
