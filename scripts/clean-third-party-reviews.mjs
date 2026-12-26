import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');

const THIRD_PARTY_RE =
  /yelp|reddit|google|greatnonprofits|activityhero|sawyer|hisawyer|niche|greatschools|classpass|care\.com|facebook|nextdoor|tripadvisor|510families|berkeleyparentsnetwork|trustpilot|kidspass|outdoorsy|indeed|commonsense|parenthood|mommy/i;

const SELF_NAME_RE = /official|website|testimonial|brochure|program page|mission|about us|home page/i;

function getHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function isThirdPartySource(name, url, ownHost) {
  const n = String(name || '');
  const u = String(url || '');
  if (!/^https?:\/\//i.test(u)) return false;
  if (SELF_NAME_RE.test(n)) return false;
  const host = getHost(u);
  if (!host) return false;
  if (ownHost && (host === ownHost || host.endsWith('.' + ownHost) || ownHost.endsWith('.' + host))) {
    // Allow third-party platforms even if provider links to activityhero/sawyer
    if (!THIRD_PARTY_RE.test(host)) return false;
  }
  return THIRD_PARTY_RE.test(n) || THIRD_PARTY_RE.test(host);
}

function stripStarLanguage(text) {
  if (!text) return '';
  let s = String(text).trim();
  // Remove leading "Rated 4.6/5 on Yelp across ~66 reviews; " or "4.8 stars on Google — "
  s = s.replace(
    /^(?:rated\s+)?(?:~?\d(?:\.\d)?\s*(?:\/\s*5|out of 5|stars?)[^;.—–\n]{0,60}[;.—–]\s*)+/i,
    ''
  );
  // Remove parenthetical star ratings like "(4.8 stars)" or "(4.9/5)"
  s = s.replace(/\(\s*~?\d(?:\.\d)?\s*(?:\/\s*5|out of 5|stars?)(?:[^)]{0,30})\)/gi, '');
  // Remove inline "4.8/5" or "4.8-star" phrasing cleanly
  s = s.replace(/\b~?\d(?:\.\d)?\s*\/\s*5\b/gi, '').replace(/\b\d(?:\.\d)?-star\b/gi, '');
  s = s.replace(/\s{2,}/g, ' ').replace(/^[;.,:\s—–-]+/, '').trim();
  if (/no public parent reviews/i.test(s)) return '';
  if (s.length > 0 && s[0] === s[0].toLowerCase()) {
    s = s[0].toUpperCase() + s.slice(1);
  }
  return s;
}

function cleanFile(filename) {
  const filePath = path.join(dataDir, filename);
  if (!fs.existsSync(filePath)) return;
  const items = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

  let keptExternal = 0;
  let cleared = 0;
  let totalSnippets = 0;

  const cleaned = items.map((item) => {
    const ownHost = getHost(item?.registration?.url || item?.contact?.website || '');
    const rs = item.reviewsSummary || {};

    const cleanSources = (rs.sources || []).filter((s) =>
      isThirdPartySource(s?.name, s?.url, ownHost)
    );
    const cleanReviews = (item.scrapedReviews || [])
      .filter((r) => isThirdPartySource(r?.source, r?.sourceUrl, ownHost))
      .map((r) => ({
        id: r.id,
        author: r.author || 'External reviewer',
        source: r.source,
        sourceUrl: r.sourceUrl,
        sentiment: ['positive', 'mixed', 'caution'].includes(r.sentiment) ? r.sentiment : 'positive',
        rating: null,
        text: stripStarLanguage(r.text || ''),
      }))
      .filter((r) => r.text.length > 10);

    const hasExternal = cleanSources.length > 0 || cleanReviews.length > 0;

    if (hasExternal) {
      keptExternal += 1;
      totalSnippets += cleanReviews.length;
      const vibe = stripStarLanguage(rs.vibeSummary || '');
      const lovedFor = (rs.lovedFor || []).map((x) => stripStarLanguage(x)).filter(Boolean);
      const watchOuts = (rs.watchOuts || []).map((x) => stripStarLanguage(x)).filter(Boolean);
      return {
        ...item,
        reviewsSummary: {
          publicRating: null,
          publicReviewCount: 0,
          vibeSummary: vibe,
          lovedFor,
          watchOuts,
          sources: cleanSources,
        },
        scrapedReviews: cleanReviews,
      };
    }

    cleared += 1;
    return {
      ...item,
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
  });

  fs.writeFileSync(filePath, JSON.stringify(cleaned, null, 2), 'utf-8');
  console.log(`${filename}: total=${cleaned.length} | thirdPartyKept=${keptExternal} (${totalSnippets} snippets) | clearedSelfOrEmpty=${cleared}`);
}

cleanFile('activities.json');
cleanFile('day-camps.json');
