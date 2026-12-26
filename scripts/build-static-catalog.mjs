import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (err) {
    console.error(`Failed reading ${filePath}:`, err);
    return fallback;
  }
}

const base = readJson(path.join(DATA_DIR, 'activities.json'), []);
const camps = readJson(path.join(DATA_DIR, 'day-camps.json'), []);
const communityActs = readJson(path.join(DATA_DIR, 'community-activities.json'), []);

const merged = [...base, ...camps, ...communityActs];

if (!fs.existsSync(PUBLIC_DIR)) {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
}

const outPath = path.join(PUBLIC_DIR, 'catalog.json');
fs.writeFileSync(outPath, JSON.stringify(merged), 'utf-8');
console.log(
  `Wrote ${merged.length} items (${base.length} after-school, ${camps.length} day camps, ${communityActs.length} community) to public/catalog.json`
);
