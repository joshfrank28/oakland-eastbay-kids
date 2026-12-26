import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const activitiesPath = path.join(dataDir, 'activities.json');
const campsPath = path.join(dataDir, 'day-camps.json');

const VALID_GRADE_BANDS = new Set(['K-5', '6-8', '9-12']);
const VALID_GRADES = new Set(['K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
const VALID_SEASONS = new Set(['school_break']);
const VALID_BREAK_TYPES = new Set(['single_day', 'thanksgiving', 'winter', 'spring']);

const globalIds = new Set();

function validateDataset({ label, filePath, bounds, requireSeason, minTarget, maxTarget }) {
  if (!fs.existsSync(filePath)) {
    console.error(`ERROR: Missing dataset at ${filePath}`);
    return { errors: [`Missing ${filePath}`], count: 0 };
  }
  const items = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  if (!Array.isArray(items)) {
    return { errors: [`${label} must be an array`], count: 0 };
  }

  const names = new Set();
  const errors = [];
  const warnings = [];
  const byCategory = {};
  const byNeighborhood = {};
  const byGradeBand = { 'K-5': 0, '6-8': 0, '9-12': 0 };
  const byGrade = { K: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 };
  const bySeason = {};
  const byBreakType = { single_day: 0, thanksgiving: 0, winter: 0, spring: 0 };

  let freeCount = 0;
  let aidCount = 0;
  let pickupCount = 0;
  let withRatingsCount = 0;
  let withSnippetsCount = 0;
  let totalSnippets = 0;
  let withPhone = 0;
  let withEmail = 0;
  let withEither = 0;

  items.forEach((a, i) => {
    const tag = `[${label} #${i} ${a?.id || a?.name || 'unknown'}]`;

    if (!a.id || typeof a.id !== 'string') errors.push(`${tag} missing valid id`);
    else if (globalIds.has(a.id)) errors.push(`${tag} duplicate/colliding id: ${a.id}`);
    else globalIds.add(a.id);

    const normName = (a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normName) errors.push(`${tag} missing name`);
    else if (names.has(normName)) errors.push(`${tag} duplicate name: ${a.name}`);
    else names.add(normName);

    if (typeof a.lat !== 'number' || typeof a.lng !== 'number' || Number.isNaN(a.lat) || Number.isNaN(a.lng)) {
      errors.push(`${tag} missing numeric lat/lng`);
    } else if (a.lat < bounds.minLat || a.lat > bounds.maxLat || a.lng < bounds.minLng || a.lng > bounds.maxLng) {
      errors.push(`${tag} coordinates out of bounds: (${a.lat}, ${a.lng})`);
    }

    const url = a?.registration?.url || '';
    if (!/^https?:\/\/.+/.test(url)) {
      errors.push(`${tag} invalid registration.url: "${url}"`);
    }

    if (requireSeason) {
      if (!VALID_SEASONS.has(a.campSeason)) {
        errors.push(`${tag} invalid campSeason (expected school_break): "${a.campSeason}"`);
      } else {
        bySeason[a.campSeason] = (bySeason[a.campSeason] || 0) + 1;
      }
      if (!Array.isArray(a.breakTypes) || a.breakTypes.length === 0) {
        errors.push(`${tag} missing non-empty breakTypes`);
      } else {
        a.breakTypes.forEach((b) => {
          if (VALID_BREAK_TYPES.has(b)) byBreakType[b] += 1;
          else errors.push(`${tag} invalid breakType: ${b}`);
        });
      }
    }

    if (!Array.isArray(a.gradeBands) || a.gradeBands.length === 0) {
      errors.push(`${tag} missing gradeBands`);
    } else {
      a.gradeBands.forEach((g) => {
        if (VALID_GRADE_BANDS.has(g)) byGradeBand[g] += 1;
        else errors.push(`${tag} invalid gradeBand: ${g}`);
      });
    }

    if (!Array.isArray(a.grades) || a.grades.length === 0) {
      errors.push(`${tag} missing grades`);
    } else {
      a.grades.forEach((g) => {
        if (VALID_GRADES.has(g)) byGrade[g] += 1;
        else errors.push(`${tag} invalid grade: ${g}`);
      });
    }

    if (!a.schedule || !Array.isArray(a.schedule.days) || (a.schedule.days.length === 0 && !/contact|call|inquire/i.test(a.schedule.hours || ''))) {
      errors.push(`${tag} invalid schedule.days`);
    }

    if (!a.cost || typeof a.cost.display !== 'string' || typeof a.cost.isFree !== 'boolean') {
      errors.push(`${tag} invalid cost object`);
    }

    if (!a.reviewsSummary || typeof a.reviewsSummary.vibeSummary !== 'string') {
      errors.push(`${tag} invalid reviewsSummary object`);
    } else if (a.reviewsSummary.publicRating !== null) {
      errors.push(`${tag} expected publicRating to be null (star ratings removed)`);
    }

    if (a.contact && typeof a.contact === 'object') {
      if (a.contact.phone) withPhone += 1;
      if (a.contact.email) withEmail += 1;
      if (a.contact.phone || a.contact.email) withEither += 1;
    }

    byCategory[a.primaryCategory] = (byCategory[a.primaryCategory] || 0) + 1;
    byNeighborhood[a.neighborhood] = (byNeighborhood[a.neighborhood] || 0) + 1;
    if (a?.cost?.isFree) freeCount += 1;
    if (a?.cost?.financialAid) aidCount += 1;
    if (a?.schedule?.schoolPickup) pickupCount += 1;

    const snips = Array.isArray(a.scrapedReviews) ? a.scrapedReviews.length : 0;
    totalSnippets += snips;
    if ((a?.reviewsSummary?.vibeSummary || '').trim() || snips > 0) withRatingsCount += 1;
    if (snips > 0) withSnippetsCount += 1;
  });

  if (items.length < minTarget || items.length > maxTarget) {
    warnings.push(`Count (${items.length}) outside target range (${minTarget}–${maxTarget}).`);
  }

  console.log(`\n=== ${label} Validation ===`);
  console.log(`Total: ${items.length} | Free: ${freeCount} | Financial aid: ${aidCount} | Bus/Pickup: ${pickupCount}`);
  console.log(`External Reviews: ${withRatingsCount} summarized | ${withSnippetsCount} with snippets (${totalSnippets} total)`);
  console.log(`Contact: ${withPhone} phone | ${withEmail} email | ${withEither} phone or email`);
  if (requireSeason) {
    console.log('By OUSD Break Type:', byBreakType);
  }
  console.log('By Grade Band:', byGradeBand);
  console.log('By Category:');
  Object.entries(byCategory).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  - ${k}: ${v}`));
  console.log('By Neighborhood:');
  Object.entries(byNeighborhood).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  - ${k}: ${v}`));

  if (warnings.length) {
    console.log('Warnings:');
    warnings.forEach((w) => console.log(`  ! ${w}`));
  }

  return { errors, count: items.length };
}

const afterRes = validateDataset({
  label: 'Oakland & Inner East Bay K–12 After-School',
  filePath: activitiesPath,
  bounds: { minLat: 37.68, maxLat: 37.93, minLng: -122.34, maxLng: -122.08 },
  requireSeason: false,
  minTarget: 60,
  maxTarget: 175,
});

let campRes = { errors: [], count: 0 };
if (fs.existsSync(campsPath)) {
  campRes = validateDataset({
    label: 'Oakland & East Bay OUSD School-Year Break Day Camps',
    filePath: campsPath,
    bounds: { minLat: 37.68, maxLat: 37.93, minLng: -122.34, maxLng: -122.08 },
    requireSeason: true,
    minTarget: 18,
    maxTarget: 60,
  });
}

const allErrors = [...afterRes.errors, ...campRes.errors];
if (allErrors.length > 0) {
  console.error(`\nFAILED with ${allErrors.length} error(s):`);
  allErrors.forEach((e) => console.error(`  x ${e}`));
  process.exit(1);
}

console.log(`\nPASSED: All checks succeeded (${afterRes.count} after-school, ${campRes.count} day camps, 0 ID collisions).`);
