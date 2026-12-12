#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const OUTPUT_JSON_DIR = path.join(__dirname, 'dist/json');
const OUTPUT_HTML_DIR = path.join(__dirname, 'dist/html');

[OUTPUT_JSON_DIR, OUTPUT_HTML_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

/**
 * Parse a date input safely into a pure UTC midnight Date object
 */
function parseUtcDate(dateInput) {
  if (!dateInput) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const str = String(dateInput).trim();
  const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    return new Date(Date.UTC(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3])));
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

/**
 * Compute strict UTC ISO-8601 week metadata (YYYY-Www, isoWeekNumber, isoYear, dayOfWeek)
 */
function getUtcIsoWeekMeta(dateInput) {
  const baseDate = parseUtcDate(dateInput);
  const utcDate = new Date(baseDate.getTime());

  // ISO week date: Thursday determines the ISO year; Monday = 1, Sunday = 7
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);

  const isoYear = utcDate.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeekNumber = Math.ceil(((utcDate - yearStart) / 86400000 + 1) / 7);
  const isoWeekStr = `${isoYear}-W${String(isoWeekNumber).padStart(2, '0')}`;

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayOfWeek = dayNames[baseDate.getUTCDay()];

  return {
    isoWeek: isoWeekStr,
    isoWeekNumber,
    isoYear,
    dayOfWeek,
    isSaturdaySummary: dayOfWeek === 'Saturday',
    isSundayCumulative: dayOfWeek === 'Sunday',
    utcDate: baseDate.toISOString().split('T')[0],
    utcTimestamp: new Date().toISOString()
  };
}

/**
 * Convert folder names like "dec2026" or "2026-12" into sortable YYYY-MM keys
 */
function parseMonthFolderScore(folderName) {
  const months = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
  };
  const lower = folderName.toLowerCase();
  const m1 = lower.match(/^([a-z]{3})(\d{4})$/);
  if (m1 && months[m1[1]]) {
    return Number(m1[2]) * 100 + months[m1[1]];
  }
  const m2 = lower.match(/^(\d{4})[-_]?(\d{2})$/);
  if (m2) {
    return Number(m2[1]) * 100 + Number(m2[2]);
  }
  return -1;
}

/**
 * Escape HTML special characters safely without single-quote collisions
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  const amp = String.fromCharCode(38);
  const lt = String.fromCharCode(60);
  const gt = String.fromCharCode(62);
  const quot = String.fromCharCode(34);
  const apos = String.fromCharCode(39);
  return String(value)
    .split(amp).join(amp + 'amp;')
    .split(lt).join(amp + 'lt;')
    .split(gt).join(amp + 'gt;')
    .split(quot).join(amp + 'quot;')
    .split(apos).join(amp + 'apos;');
}

/**
 * Safely find the newest master-data.json file chronologically (GitHub Actions checkout safe)
 */
function findLatestMasterDataFile() {
  const entries = fs.readdirSync(__dirname, { withFileTypes: true });
  const candidates = [];

  for (const entry of entries) {
    if (
      entry.isDirectory() &&
      !entry.name.startsWith('.') &&
      entry.name !== 'node_modules' &&
      entry.name !== 'dist'
    ) {
      const candidatePath = path.join(__dirname, entry.name, 'master-data.json');
      if (fs.existsSync(candidatePath)) {
        const stats = fs.statSync(candidatePath);
        candidates.push({
          filePath: candidatePath,
          folderName: entry.name,
          monthScore: parseMonthFolderScore(entry.name),
          mtimeMs: stats.mtimeMs
        });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => {
      if (b.monthScore !== a.monthScore) return b.monthScore - a.monthScore;
      return b.mtimeMs - a.mtimeMs;
    });
    return candidates[0].filePath;
  }

  const rootCandidate = path.join(__dirname, 'master-data.json');
  if (fs.existsSync(rootCandidate)) return rootCandidate;
  throw new Error('Could not locate any master-data.json in month folders or root.');
}

function sanitizeRawString(rawText) {
  return rawText
    .replace(/^\uFEFF/, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/;\s*$/, '')
    .trim();
}

/**
 * Resolve the latest day key in b2 (handles numeric day keys like "1", "12" or date keys)
 */
function resolveLatestDayKey(b2) {
  if (!b2 || typeof b2 !== 'object') return 'latest';
  const keys = Object.keys(b2);
  if (keys.length === 0) return 'latest';

  const sorted = keys.sort((a, b) => {
    const numA = Number(a);
    const numB = Number(b);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
    return a.localeCompare(b);
  });

  return sorted[sorted.length - 1];
}

/**
 * Infer YYYY-MM-DD from folder name (e.g., "dec2026") and numeric day key (e.g., "12")
 */
function inferDateFromFolderAndDay(folderName, dayKey) {
  const score = parseMonthFolderScore(folderName);
  const dayNum = Number(dayKey);
  if (score > 0 && Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31) {
    const year = Math.floor(score / 100);
    const month = String(score % 100).padStart(2, '0');
    const day = String(dayNum).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return null;
}

function compileBloggerHTML(b1, b2, b3, dayKey, isoMeta) {
  const b2Data = b2 ? (b2[dayKey] || Object.values(b2).slice(-1)[0]) : null;
  const formattedDate = escapeHtml(b2Data?.formattedDate || b2Data?.date || isoMeta.utcDate || 'Daily Briefing');

  const b1List = Array.isArray(b1) ? b1 : b1 && typeof b1 === 'object' ? Object.values(b1) : [];
  const b3List = Array.isArray(b3) ? b3 : b3 && typeof b3 === 'object' ? Object.values(b3) : [];

  let html = `<!-- DIPLOMAN TIMES INTELLIGENCE BRIEF - ${formattedDate} | ISO_WEEK: ${isoMeta.isoWeek} | UTC: ${isoMeta.utcTimestamp} -->\n`;
  html += `<article data-iso-week="${isoMeta.isoWeek}" data-day-key="${escapeHtml(dayKey)}" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; line-height: 1.6;">\n`;

  if (b2Data?.reportTitles?.headlines) {
    const title = escapeHtml(b2Data.reportTitles.headlines.title);
    const subtitle = escapeHtml(b2Data.reportTitles.headlines.subtitle);
    html += `  <header style="background: #0f172a; color: #ffffff; padding: 24px; border-radius: 8px; margin-bottom: 24px;">\n`;
    html += `    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #38bdf8; margin-bottom: 6px;">${isoMeta.isoWeek} • ${formattedDate}</div>\n`;
    html += `    <h1 style="margin: 0 0 8px 0; font-size: 24px; color: #f8fafc;">${title}</h1>\n`;
    html += `    <p style="margin: 0; font-size: 14px; color: #94a3b8;">${subtitle}</p>\n`;
    html += `  </header>\n\n`;
  }

  if (b1List.length > 0) {
    html += `  <section style="margin-bottom: 32px;">\n`;
    html += `    <h2 style="font-size: 20px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 16px;">State Executive Policy Signals</h2>\n`;
    b1List.forEach((item) => {
      const stateLabel = escapeHtml(item.stateName || item.stateKey || 'Unknown State');
      const psi = escapeHtml(item.psi ?? 'N/A');
      const headline = escapeHtml(item.headline || '');
      const whatHappened = escapeHtml(item.impactMatrix?.whatHappened || '');

      html += `    <div style="border: 1px solid #e2e8f0; border-left: 5px solid #2563eb; padding: 16px; margin-bottom: 16px; border-radius: 4px; background: #f8fafc;">\n`;
      html += `      <strong style="font-size: 16px; color: #1e3a8a;">${stateLabel} (PSI ${psi})</strong>\n`;
      html += `      <h3 style="font-size: 16px; margin: 8px 0; color: #0f172a;">${headline}</h3>\n`;
      if (whatHappened) {
        html += `      <p style="margin: 0; font-size: 14px; color: #334155;">${whatHappened}</p>\n`;
      }
      html += `    </div>\n`;
    });
    html += `  </section>\n\n`;
  }

  if (b3List.length > 0) {
    html += `  <section style="margin-bottom: 32px;">\n`;
    html += `    <h2 style="font-size: 20px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 16px;">Subnational Risk & Advisory Matrix</h2>\n`;
    html += `    <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">\n`;
    html += `      <thead>\n`;
    html += `        <tr style="background: #0f172a; color: #ffffff;">\n`;
    html += `          <th style="padding: 8px;">State</th><th style="padding: 8px;">PSI</th><th style="padding: 8px;">SIS</th><th style="padding: 8px;">Focus Area</th>\n`;
    html += `        </tr>\n`;
    html += `      </thead>\n`;
    html += `      <tbody>\n`;
    b3List.forEach((row, i) => {
      const bg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
      html += `        <tr style="background: ${bg};">\n`;
      html += `          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(row.stateName ?? '')}</td>\n`;
      html += `          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(row.psi ?? '')}</td>\n`;
      html += `          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(row.sis ?? '')}</td>\n`;
      html += `          <td style="padding: 8px; border: 1px solid #e2e8f0;">${escapeHtml(row.focus ?? '')}</td>\n`;
      html += `        </tr>\n`;
    });
    html += `      </tbody>\n`;
    html += `    </table>\n`;
    html += `  </section>\n`;
  }

  html += `</article>`;
  return html;
}

function runPipeline() {
  const masterFile = findLatestMasterDataFile();
  const sourceFolder = path.basename(path.dirname(masterFile));
  console.log(`Processing file: ${masterFile}`);

  const rawMaster = sanitizeRawString(fs.readFileSync(masterFile, 'utf8'));
  let masterData;
  try {
    masterData = JSON.parse(rawMaster);
  } catch (err) {
    throw new Error(`Invalid JSON in ${masterFile}: ${err.message}`);
  }

  const b1 = masterData.b1 || masterData.B1 || null;
  const b2 = masterData.b2 || masterData.B2 || null;
  const b3 = masterData.b3 || masterData.B3 || null;
  const b4 = masterData.b4 || masterData.B4 || null;

  const dayKey = resolveLatestDayKey(b2);
  const safeDayKey = String(dayKey).replace(/[^a-zA-Z0-9_-]/g, '_');

  // Derive ISO week from b2 date, inferred folder+day date, or current UTC date
  const b2Entry = b2 ? (b2[dayKey] || Object.values(b2).slice(-1)[0]) : null;
  const rawDateCandidate =
    b2Entry?.isoDate ||
    b2Entry?.date ||
    masterData.date ||
    inferDateFromFolderAndDay(sourceFolder, dayKey);
  const isoMeta = getUtcIsoWeekMeta(rawDateCandidate);

  // Stamp isoWeek onto every day entry inside b2 so weekly aggregation queries never miss a day
  if (b2 && typeof b2 === 'object') {
    Object.keys(b2).forEach((k) => {
      if (b2[k] && typeof b2[k] === 'object') {
        const entryDate =
          b2[k].isoDate ||
          b2[k].date ||
          inferDateFromFolderAndDay(sourceFolder, k);
        const entryMeta = entryDate ? getUtcIsoWeekMeta(entryDate) : isoMeta;
        b2[k].isoWeek = b2[k].isoWeek || entryMeta.isoWeek;
        b2[k].isoWeekNumber = b2[k].isoWeekNumber || entryMeta.isoWeekNumber;
        b2[k].dayOfWeek = b2[k].dayOfWeek || entryMeta.dayOfWeek;
      }
    });
  }

  if (b1) fs.writeFileSync(path.join(OUTPUT_JSON_DIR, 'b1.json'), JSON.stringify(b1, null, 2));
  if (b2) fs.writeFileSync(path.join(OUTPUT_JSON_DIR, 'b2.json'), JSON.stringify(b2, null, 2));
  if (b3) fs.writeFileSync(path.join(OUTPUT_JSON_DIR, 'b3.json'), JSON.stringify(b3, null, 2));
  if (b4) fs.writeFileSync(path.join(OUTPUT_JSON_DIR, 'b4.json'), JSON.stringify(b4, null, 2));

  // Write build-meta.json so scripts/editorial/queue_scored_brief.js can read isoWeek, dayKey, and dispatch flags directly
  const buildMeta = {
    sourceFolder,
    dayKey,
    ...isoMeta
  };
  fs.writeFileSync(path.join(OUTPUT_JSON_DIR, 'build-meta.json'), JSON.stringify(buildMeta, null, 2));

  const bloggerHtml = compileBloggerHTML(b1, b2, b3, dayKey, isoMeta);
  const htmlOutputPath = path.join(OUTPUT_HTML_DIR, `blogger-report-day-${safeDayKey}.html`);
  fs.writeFileSync(htmlOutputPath, bloggerHtml, 'utf8');

  console.log(
    `✅ Pipeline compiled ${buildMeta.sourceFolder}/master-data.json | Day: ${dayKey} | ISO Week: ${isoMeta.isoWeek} (${isoMeta.dayOfWeek})`
  );
}

runPipeline();
