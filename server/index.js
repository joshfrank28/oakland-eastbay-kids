import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const ACTIVITIES_FILE = path.join(DATA_DIR, 'activities.json');
const DAY_CAMPS_FILE = path.join(DATA_DIR, 'day-camps.json');
const COMMUNITY_ACTIVITIES_FILE = path.join(DATA_DIR, 'community-activities.json');
const PENDING_SUBMISSIONS_FILE = path.join(DATA_DIR, 'pending-submissions.json');

const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || '';
const ALL_GRADES = ['K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const VALID_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const VALID_BREAKS = ['single_day', 'thanksgiving', 'winter', 'spring'];

const NEIGHBORHOOD_COORDS = {
  Temescal: [37.8342, -122.2633],
  Rockridge: [37.8445, -122.2516],
  'Lake Merritt / Grand Lake': [37.8075, -122.2512],
  Glenview: [37.8045, -122.2216],
  'Redwood Heights': [37.7985, -122.1928],
  Montclair: [37.8266, -122.2088],
  'Piedmont Ave': [37.8246, -122.2537],
  'Dimond / Laurel': [37.7988, -122.2121],
  'Uptown / Downtown': [37.8087, -122.2708],
  'West Oakland': [37.8124, -122.2952],
  Fruitvale: [37.7764, -122.2248],
  'East Oakland': [37.7565, -122.1763],
  'North Oakland / Bushrod': [37.8427, -122.2655],
  'Jack London': [37.7955, -122.2764],
  'Oakland Hills': [37.8185, -122.1835],
  'Multiple Oakland Sites': [37.8044, -122.2712],
  Berkeley: [37.8715, -122.273],
  Emeryville: [37.8313, -122.2852],
  Piedmont: [37.8244, -122.2316],
  Alameda: [37.7652, -122.2416],
  'San Leandro': [37.7249, -122.1561],
  'El Cerrito': [37.9161, -122.3108],
  'Lafayette (Oakland Bus)': [37.8858, -122.1181],
};

function ensureFile(filePath, defaultContent) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, defaultContent, 'utf-8');
  }
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Failed reading ${filePath}:`, err);
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  ensureFile(filePath, typeof data === 'object' && !Array.isArray(data) ? '{}' : '[]');
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function slugify(str) {
  return (
    String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `activity-${Date.now()}`
  );
}

function inferGrades(minA, maxA) {
  const start = Math.max(0, Math.min(12, Math.round(minA) - 5));
  const end = Math.max(start, Math.min(12, Math.round(maxA) - 5));
  return ALL_GRADES.slice(start, end + 1);
}

function inferGradeBands(gs) {
  const out = [];
  if (gs.some((g) => ['K', '1', '2', '3', '4', '5'].includes(g))) out.push('K-5');
  if (gs.some((g) => ['6', '7', '8'].includes(g))) out.push('6-8');
  if (gs.some((g) => ['9', '10', '11', '12'].includes(g))) out.push('9-12');
  return out.length > 0 ? out : ['K-5'];
}

function inferCityAndRegion(neighborhood) {
  const city = ['Berkeley', 'Emeryville', 'Piedmont', 'Alameda', 'San Leandro', 'El Cerrito'].includes(neighborhood)
    ? neighborhood
    : neighborhood === 'Lafayette (Oakland Bus)'
      ? 'Lafayette'
      : 'Oakland';
  const region = neighborhood === 'Lafayette (Oakland Bus)' ? 'Lamorinda' : 'Inner East Bay';
  return { city, region };
}

function computeCostTier(isFree, monthlyEstimate) {
  if (isFree) return 'free';
  if (monthlyEstimate === null || monthlyEstimate === undefined) return '$$';
  if (monthlyEstimate < 125) return '$';
  if (monthlyEstimate < 300) return '$$';
  if (monthlyEstimate < 650) return '$$$';
  return '$$$$';
}

function parseMonthlyEstimate(isFree, costDisplay) {
  if (isFree) return 0;
  const match = String(costDisplay || '').replace(/,/g, '').match(/\$(\d+)/);
  return match ? Number(match[1]) : null;
}

function parseLatestEndHour(hours) {
  const s = String(hours || '');
  if (/8:00/.test(s)) return 20;
  if (/7:30/.test(s)) return 19.5;
  if (/7:00/.test(s)) return 19;
  if (/6:30/.test(s)) return 18.5;
  if (/6:00/.test(s)) return 18;
  if (/5:30/.test(s)) return 17.5;
  if (/5:00/.test(s)) return 17;
  if (/4:30/.test(s)) return 16.5;
  if (/4:00/.test(s)) return 16;
  return 17;
}

function loadAllActivities() {
  const base = readJson(ACTIVITIES_FILE, []);
  const camps = readJson(DAY_CAMPS_FILE, []);
  const communityActs = readJson(COMMUNITY_ACTIVITIES_FILE, []);
  return [...base, ...camps, ...communityActs];
}

function requireAdmin(req, res, next) {
  if (!ADMIN_PASSCODE) {
    return res.status(503).json({ error: 'Admin passcode is not configured on this server. Set ADMIN_PASSCODE.' });
  }
  const provided = req.header('x-admin-passcode') || '';
  if (!provided || provided !== ADMIN_PASSCODE) {
    return res.status(401).json({ error: 'Invalid admin passcode.' });
  }
  return next();
}

function applyAdminPatch(existing, body) {
  const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : existing.name;
  const organization =
    body.organization !== undefined
      ? String(body.organization).trim().slice(0, 120) || name
      : existing.organization;
  const programType =
    body.programType !== undefined
      ? body.programType === 'day_camp'
        ? 'day_camp'
        : 'after_school'
      : existing.programType;

  const neighborhood =
    body.neighborhood !== undefined && NEIGHBORHOOD_COORDS[body.neighborhood]
      ? body.neighborhood
      : existing.neighborhood;
  const { city, region } = inferCityAndRegion(neighborhood);

  const primaryCategory =
    body.primaryCategory !== undefined
      ? String(body.primaryCategory).trim()
      : existing.primaryCategory;
  const address =
    body.address !== undefined ? String(body.address).trim().slice(0, 180) : existing.address;

  const lat =
    typeof body.lat === 'number' && Number.isFinite(body.lat) && body.lat >= 37.65 && body.lat <= 37.98
      ? body.lat
      : existing.lat;
  const lng =
    typeof body.lng === 'number' && Number.isFinite(body.lng) && body.lng >= -122.4 && body.lng <= -122.02
      ? body.lng
      : existing.lng;

  let grades = existing.grades || inferGrades(existing.ages?.min ?? 5, existing.ages?.max ?? 12);
  if (Array.isArray(body.grades)) {
    const valid = ALL_GRADES.filter((g) => body.grades.includes(g));
    if (valid.length > 0) grades = valid;
  }
  const gradeBands = inferGradeBands(grades);

  const ageMin =
    body.ageMin !== undefined
      ? Math.max(0, Math.min(18, Number(body.ageMin)))
      : existing.ages?.min ?? 5;
  const ageMax =
    body.ageMax !== undefined
      ? Math.max(ageMin, Math.min(19, Number(body.ageMax)))
      : Math.max(ageMin, existing.ages?.max ?? 14);
  const agesLabel =
    body.agesLabel !== undefined && String(body.agesLabel).trim()
      ? String(body.agesLabel).trim().slice(0, 80)
      : `Ages ${ageMin}–${ageMax}`;

  const days =
    Array.isArray(body.days) && body.days.some((d) => VALID_DAYS.includes(d))
      ? VALID_DAYS.filter((d) => body.days.includes(d))
      : existing.schedule?.days || ['Mon', 'Wed', 'Fri'];
  const hours =
    body.hours !== undefined
      ? String(body.hours).trim().slice(0, 120)
      : existing.schedule?.hours || '3:00 PM – 5:30 PM';
  const schoolPickup =
    body.schoolPickup !== undefined ? Boolean(body.schoolPickup) : Boolean(existing.schedule?.schoolPickup);
  const extendedCare =
    body.extendedCare !== undefined ? Boolean(body.extendedCare) : Boolean(existing.schedule?.extendedCare);
  const pickupNotes =
    body.pickupNotes !== undefined
      ? String(body.pickupNotes).trim().slice(0, 240)
      : existing.schedule?.pickupNotes || '';

  const isFree = body.isFree !== undefined ? Boolean(body.isFree) : Boolean(existing.cost?.isFree);
  const rawCostDisplay =
    body.costDisplay !== undefined ? String(body.costDisplay).trim().slice(0, 100) : existing.cost?.display || '';
  const costDisplay = isFree ? 'Free' : rawCostDisplay || 'Contact provider';
  const monthlyEstimate = parseMonthlyEstimate(isFree, costDisplay);
  const financialAid =
    body.financialAid !== undefined ? Boolean(body.financialAid) : Boolean(existing.cost?.financialAid);
  const aidNotes =
    body.aidNotes !== undefined
      ? String(body.aidNotes).trim().slice(0, 240)
      : existing.cost?.aidNotes || '';

  const url =
    body.url !== undefined && /^https?:\/\/.+/.test(String(body.url).trim())
      ? String(body.url).trim()
      : existing.registration?.url;
  const registrationNotes =
    body.registrationNotes !== undefined
      ? String(body.registrationNotes).trim().slice(0, 300)
      : existing.registration?.notes || '';

  const contactPhone =
    body.contactPhone !== undefined
      ? String(body.contactPhone).trim().slice(0, 40)
      : existing.contact?.phone || '';
  const contactEmail =
    body.contactEmail !== undefined
      ? String(body.contactEmail).trim().slice(0, 120)
      : existing.contact?.email || '';

  const description =
    body.description !== undefined
      ? String(body.description).trim().slice(0, 1000)
      : existing.description;

  const breakTypes =
    programType === 'day_camp'
      ? Array.isArray(body.breakTypes) && body.breakTypes.some((b) => VALID_BREAKS.includes(b))
        ? VALID_BREAKS.filter((b) => body.breakTypes.includes(b))
        : Array.isArray(existing.breakTypes) && existing.breakTypes.length > 0
          ? existing.breakTypes
          : ['spring']
      : undefined;

  const next = {
    ...existing,
    name,
    organization,
    city,
    region,
    programType,
    neighborhood,
    address,
    lat,
    lng,
    primaryCategory,
    categories: [primaryCategory],
    grades,
    gradeBands,
    ages: { min: ageMin, max: ageMax, label: agesLabel },
    schedule: {
      ...existing.schedule,
      days,
      hours,
      latestEndHour: parseLatestEndHour(hours),
      season: programType === 'day_camp' ? 'OUSD School-Year Breaks & Holidays' : 'School Year',
      schoolPickup,
      extendedCare,
      pickupNotes,
    },
    cost: {
      display: costDisplay,
      monthlyEstimate,
      tier: computeCostTier(isFree, monthlyEstimate),
      isFree,
      financialAid,
      aidNotes,
    },
    registration: {
      ...existing.registration,
      notes: registrationNotes,
      url,
    },
    contact: {
      phone: contactPhone,
      email: contactEmail,
      website: url,
    },
    description,
  };

  if (programType === 'day_camp') {
    next.campSeason = 'school_break';
    next.breakTypes = breakTypes;
  } else {
    delete next.campSeason;
    delete next.breakTypes;
  }

  return next;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const base = readJson(ACTIVITIES_FILE, []);
  const camps = readJson(DAY_CAMPS_FILE, []);
  const communityActs = readJson(COMMUNITY_ACTIVITIES_FILE, []);
  res.json({
    ok: true,
    activitiesCount: base.length + camps.length + communityActs.length,
    afterSchoolCount: base.length,
    dayCampsCount: camps.length,
    verifiedCount: base.length + camps.length,
    communitySubmittedCount: communityActs.length,
  });
});

app.get('/api/activities', (_req, res) => {
  const activities = loadAllActivities();
  res.json(activities);
});

// Public submission handler -> ALWAYS routes into pending moderation queue
function handlePublicSubmission(req, res) {
  const name = String(req.body?.name || '').trim().slice(0, 120);
  const organization = String(req.body?.organization || name).trim().slice(0, 120);
  const programType = req.body?.programType === 'day_camp' ? 'day_camp' : 'after_school';
  const breakTypes =
    programType === 'day_camp'
      ? Array.isArray(req.body?.breakTypes) && req.body.breakTypes.some((b) => VALID_BREAKS.includes(b))
        ? VALID_BREAKS.filter((b) => req.body.breakTypes.includes(b))
        : ['spring']
      : undefined;
  const campSeason = programType === 'day_camp' ? 'school_break' : undefined;
  const neighborhood = String(req.body?.neighborhood || 'Multiple Oakland Sites').trim();
  const safeNeighborhood = NEIGHBORHOOD_COORDS[neighborhood] ? neighborhood : 'Multiple Oakland Sites';
  const { city, region } = inferCityAndRegion(safeNeighborhood);
  const primaryCategory = String(req.body?.primaryCategory || 'Free Library & City Rec').trim();
  const address = String(req.body?.address || `${safeNeighborhood}, ${city}, CA`).trim().slice(0, 180);
  const ageMin = Math.max(0, Math.min(18, Number(req.body?.ageMin ?? 5)));
  const ageMax = Math.max(ageMin, Math.min(19, Number(req.body?.ageMax ?? 14)));
  const days =
    Array.isArray(req.body?.days) && req.body.days.length > 0
      ? VALID_DAYS.filter((d) => req.body.days.includes(d))
      : ['Mon', 'Wed', 'Fri'];
  const hours = String(req.body?.hours || '3:00 PM – 5:30 PM').trim().slice(0, 120);
  const costDisplay = String(req.body?.costDisplay || 'Contact provider').trim().slice(0, 100);
  const isFree = Boolean(req.body?.isFree) || /^free$/i.test(costDisplay);
  const financialAid = Boolean(req.body?.financialAid);
  const schoolPickup = Boolean(req.body?.schoolPickup);
  const extendedCare = Boolean(req.body?.extendedCare);
  const url = String(req.body?.url || '').trim();
  const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 40);
  const contactEmail = String(req.body?.contactEmail || '').trim().slice(0, 120);
  const submitterEmail = String(req.body?.submitterEmail || '').trim().slice(0, 120);
  const submitterNotes = String(req.body?.submitterNotes || '').trim().slice(0, 500);
  const description = String(req.body?.description || '').trim().slice(0, 1000);

  if (name.length < 3) {
    return res.status(400).json({ error: 'Program name must be at least 3 characters.' });
  }
  if (!/^https?:\/\/.+/.test(url)) {
    return res
      .status(400)
      .json({ error: 'Please provide a valid website URL starting with https:// or http://.' });
  }
  if (description.length < 15) {
    return res
      .status(400)
      .json({ error: 'Please provide a brief description (at least 15 characters).' });
  }

  const baseCoords = NEIGHBORHOOD_COORDS[safeNeighborhood];
  const lat =
    typeof req.body?.lat === 'number' && req.body.lat >= 37.65 && req.body.lat <= 37.98
      ? req.body.lat
      : Math.round((baseCoords[0] + (Math.random() - 0.5) * 0.004) * 10000) / 10000;
  const lng =
    typeof req.body?.lng === 'number' && req.body.lng >= -122.4 && req.body.lng <= -122.02
      ? req.body.lng
      : Math.round((baseCoords[1] + (Math.random() - 0.5) * 0.004) * 10000) / 10000;

  const safeGrades =
    Array.isArray(req.body?.grades) && req.body.grades.some((g) => ALL_GRADES.includes(g))
      ? ALL_GRADES.filter((g) => req.body.grades.includes(g))
      : inferGrades(ageMin, ageMax);
  const monthlyEstimate = parseMonthlyEstimate(isFree, costDisplay);

  const submission = {
    id: `sub-${crypto.randomBytes(6).toString('hex')}`,
    status: 'pending',
    submittedAt: new Date().toISOString(),
    submitterEmail,
    submitterNotes,
    name,
    organization,
    city,
    region,
    programType,
    ...(campSeason ? { campSeason } : {}),
    ...(breakTypes ? { breakTypes } : {}),
    neighborhood: safeNeighborhood,
    address,
    lat,
    lng,
    primaryCategory,
    categories: [primaryCategory],
    grades: safeGrades,
    gradeBands: inferGradeBands(safeGrades),
    ages: { min: ageMin, max: ageMax, label: `Ages ${ageMin}–${ageMax}` },
    schedule: {
      days: days.length > 0 ? days : ['Mon', 'Wed', 'Fri'],
      hours,
      latestEndHour: parseLatestEndHour(hours),
      season: programType === 'day_camp' ? 'OUSD School-Year Breaks & Holidays' : 'School Year',
      schoolPickup,
      extendedCare,
      pickupNotes: schoolPickup ? 'School pickup noted by submitter — verify route directly.' : '',
    },
    cost: {
      display: isFree ? 'Free' : costDisplay,
      monthlyEstimate,
      tier: computeCostTier(isFree, monthlyEstimate),
      isFree,
      financialAid,
      aidNotes: financialAid ? 'Financial aid noted by submitter — confirm directly.' : '',
    },
    registration: {
      status: 'Open',
      notes: '',
      url,
    },
    contact: {
      phone: contactPhone,
      email: contactEmail,
      website: url,
    },
    description,
    tags: [primaryCategory],
    verifiedAt: new Date().toISOString().slice(0, 10),
    verificationStatus: 'community_submitted',
    reviewsSummary: {
      publicRating: null,
      publicReviewCount: 0,
      vibeSummary: '',
      lovedFor: [],
      watchOuts: [],
      sources: [],
    },
    scrapedReviews: [],
  };

  const pending = readJson(PENDING_SUBMISSIONS_FILE, []);
  pending.unshift(submission);
  writeJsonAtomic(PENDING_SUBMISSIONS_FILE, pending);

  return res.status(201).json({
    status: 'pending',
    message: 'Submission received and sent to the admin approval queue.',
    submission,
  });
}

app.post('/api/submissions', handlePublicSubmission);
app.post('/api/activities', handlePublicSubmission);

// Admin moderation endpoints (passcode protected)
app.get('/api/admin/submissions', requireAdmin, (_req, res) => {
  const pending = readJson(PENDING_SUBMISSIONS_FILE, []);
  const approved = readJson(COMMUNITY_ACTIVITIES_FILE, []);
  res.json({ pending, approvedCount: approved.length });
});

app.patch('/api/admin/submissions/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const pending = readJson(PENDING_SUBMISSIONS_FILE, []);
  const idx = pending.findIndex((s) => s.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pending submission not found.' });
  }
  const updated = applyAdminPatch(pending[idx], req.body || {});
  pending[idx] = updated;
  writeJsonAtomic(PENDING_SUBMISSIONS_FILE, pending);
  return res.json({ submission: updated });
});

app.post('/api/admin/submissions/:id/approve', requireAdmin, (req, res) => {
  const { id } = req.params;
  const pending = readJson(PENDING_SUBMISSIONS_FILE, []);
  const idx = pending.findIndex((s) => s.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Pending submission not found.' });
  }

  const edited =
    req.body && Object.keys(req.body).length > 0 ? applyAdminPatch(pending[idx], req.body) : pending[idx];

  const base = readJson(ACTIVITIES_FILE, []);
  const camps = readJson(DAY_CAMPS_FILE, []);
  const communityActs = readJson(COMMUNITY_ACTIVITIES_FILE, []);
  const existingIds = new Set([...base, ...camps, ...communityActs].map((a) => a.id));

  const prefix = edited.programType === 'day_camp' ? 'camp-' : '';
  const rawSlug = slugify(edited.name);
  let finalId = prefix && !rawSlug.startsWith(prefix) ? `${prefix}${rawSlug}` : rawSlug;
  let suffix = 2;
  while (existingIds.has(finalId)) {
    finalId = `${prefix && !rawSlug.startsWith(prefix) ? `${prefix}${rawSlug}` : rawSlug}-${suffix}`;
    suffix += 1;
  }

  const {
    status: _status,
    submittedAt: _submittedAt,
    submitterEmail: _submitterEmail,
    submitterNotes: _submitterNotes,
    ...publicFields
  } = edited;

  const approved = {
    ...publicFields,
    id: finalId,
    verificationStatus: 'verified',
    verifiedAt: new Date().toISOString().slice(0, 10),
  };

  pending.splice(idx, 1);
  communityActs.unshift(approved);

  writeJsonAtomic(PENDING_SUBMISSIONS_FILE, pending);
  writeJsonAtomic(COMMUNITY_ACTIVITIES_FILE, communityActs);

  return res.json({ approved });
});

app.post('/api/admin/submissions/:id/reject', requireAdmin, (req, res) => {
  const { id } = req.params;
  const pending = readJson(PENDING_SUBMISSIONS_FILE, []);
  const next = pending.filter((s) => s.id !== id);
  if (next.length === pending.length) {
    return res.status(404).json({ error: 'Pending submission not found.' });
  }
  writeJsonAtomic(PENDING_SUBMISSIONS_FILE, next);
  return res.json({ ok: true, rejectedId: id });
});

app.delete('/api/admin/published/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const communityActs = readJson(COMMUNITY_ACTIVITIES_FILE, []);
  const next = communityActs.filter((a) => a.id !== id);
  if (next.length === communityActs.length) {
    return res.status(404).json({ error: 'Published community activity not found.' });
  }
  writeJsonAtomic(COMMUNITY_ACTIVITIES_FILE, next);
  return res.json({ ok: true, deletedId: id });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile('index.html', { root: DIST_DIR });
  });
}

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, () => {
  ensureFile(ACTIVITIES_FILE, '[]');
  ensureFile(DAY_CAMPS_FILE, '[]');
  ensureFile(COMMUNITY_ACTIVITIES_FILE, '[]');
  ensureFile(PENDING_SUBMISSIONS_FILE, '[]');
  console.log(`East Bay Kids Catalog server listening on http://localhost:${PORT}`);
});
