import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, '..', 'data', 'activities.json');

const ALL_GRADES = ['K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const CHECK_URLS = process.argv.includes('--check-urls');

function gradeIndex(token) {
  const t = String(token).toLowerCase().replace(/(st|nd|rd|th)$/, '').trim();
  if (t === 'k' || t === 'tk' || t === 'kindergarten' || t === 'pre-k' || t === 'prek') return 0;
  const n = Number(t);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  return null;
}

function parseGradesFromLabel(label) {
  if (!label) return null;
  const str = String(label);

  // Match "Grades K–5", "Grades 6-12", "Grade 1–8", "TK–5th Grade", "K–12", "Pre-K–12"
  const m = str.match(
    /(?:grades?|pre-?k|tk)?\s*\b(pre-?k|tk|k|[1-9]|1[0-2])(?:st|nd|rd|th)?\s*(?:–|—|-|to|through)\s*(?:grade\s*)?(k|[1-9]|1[0-2])(?:st|nd|rd|th)?\b/i
  );
  if (m && (/grade|tk|pre-?k|\bk\b/i.test(str))) {
    const start = gradeIndex(m[1]);
    const end = gradeIndex(m[2]);
    if (start !== null && end !== null && start <= end) {
      return ALL_GRADES.slice(start, end + 1);
    }
  }
  return null;
}

function inferGradesFromAges(minAge, maxAge) {
  const start = Math.max(0, Math.min(12, Math.round(Number(minAge ?? 5)) - 5));
  const end = Math.max(start, Math.min(12, Math.round(Number(maxAge ?? 17)) - 5));
  return ALL_GRADES.slice(start, end + 1);
}

function inferBands(grades) {
  const bands = [];
  if (grades.some((g) => ['K', '1', '2', '3', '4', '5'].includes(g))) bands.push('K-5');
  if (grades.some((g) => ['6', '7', '8'].includes(g))) bands.push('6-8');
  if (grades.some((g) => ['9', '10', '11', '12'].includes(g))) bands.push('9-12');
  return bands.length > 0 ? bands : ['K-5'];
}

async function checkOneUrl(url) {
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  };
  for (const method of ['HEAD', 'GET']) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { method, redirect: 'follow', headers, signal: controller.signal });
      clearTimeout(timer);
      if (method === 'HEAD' && (res.status === 405 || res.status === 403 || res.status === 400)) {
        continue;
      }
      return { ok: res.ok, status: res.status, finalUrl: res.url };
    } catch (err) {
      if (method === 'HEAD') continue;
      return { ok: false, status: 0, error: err?.name === 'AbortError' ? 'timeout' : String(err?.cause?.code || err?.message || err) };
    }
  }
  return { ok: false, status: 0, error: 'unknown' };
}

async function main() {
  const activities = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

  // 1. Normalize grades & gradeBands on every record
  let updated = 0;
  for (const a of activities) {
    let grades = Array.isArray(a.grades)
      ? a.grades.filter((g) => ALL_GRADES.includes(g))
      : [];
    if (grades.length === 0) {
      grades = parseGradesFromLabel(a.ages?.label) || inferGradesFromAges(a.ages?.min, a.ages?.max);
    }
    const ordered = ALL_GRADES.filter((g) => grades.includes(g));
    a.grades = ordered.length > 0 ? ordered : ['K', '1', '2', '3', '4', '5'];
    a.gradeBands = inferBands(a.grades);
    updated += 1;
  }

  fs.writeFileSync(dataPath, JSON.stringify(activities, null, 2), 'utf-8');
  console.log(`Normalized individual grades (K–12) on ${updated} programs.`);

  const gradeCounts = Object.fromEntries(ALL_GRADES.map((g) => [g, 0]));
  activities.forEach((a) => a.grades.forEach((g) => { gradeCounts[g] += 1; }));
  console.log('Individual grade coverage:', gradeCounts);

  if (!CHECK_URLS) return;

  console.log(`\nChecking live HTTP status of ${activities.length} registration URLs...`);
  const results = [];
  const concurrency = 10;
  for (let i = 0; i < activities.length; i += concurrency) {
    const slice = activities.slice(i, i + concurrency);
    const checked = await Promise.all(
      slice.map(async (a) => {
        const url = a.registration?.url || '';
        const res = await checkOneUrl(url);
        return { id: a.id, name: a.name, url, ...res };
      })
    );
    results.push(...checked);
  }

  const active = results.filter((r) => r.status >= 200 && r.status < 400);
  const botBlocked = results.filter((r) => r.status === 403 || r.status === 429);
  const broken = results.filter((r) => !active.includes(r) && !botBlocked.includes(r));

  console.log(`Active (2xx/3xx): ${active.length}`);
  console.log(`Bot-protected (403/429, likely active): ${botBlocked.length}`);
  console.log(`Broken / Unreachable: ${broken.length}`);

  if (botBlocked.length) {
    console.log('\nBot-protected (403/429):');
    botBlocked.forEach((r) => console.log(`  [${r.status}] ${r.id} -> ${r.url}`));
  }
  if (broken.length) {
    console.log('\nBROKEN / DEAD URLS:');
    broken.forEach((r) => console.log(`  [${r.status || r.error}] ${r.id} -> ${r.url}`));
  }
}

main();
