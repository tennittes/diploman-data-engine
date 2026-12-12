// scripts/backfill_iso_week.js — One-time backfill of isoWeek onto globalCodeData_B1, B2, and B3
const fs = require("fs");
const path = require("path");

function getIsoWeekLabel(dateInput) {
  const raw = String(dateInput || "").trim();
  let d;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    d = new Date(`${raw}T00:00:00.000Z`);
  } else {
    const parsed = new Date(`${raw} UTC`);
    if (Number.isNaN(parsed.getTime())) return null;
    d = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function backfillFile(resolved) {
  const rawText = fs.readFileSync(resolved, "utf8");
  let data;
  try {
    data = JSON.parse(rawText);
  } catch (_) {
    return null;
  }

  if (!data || (!data.globalCodeData_B1 && !data.globalCodeData_B2 && !data.globalCodeData_B3)) {
    return null;
  }

  const dayToIsoWeek = {};
  let b2Count = 0;
  let b1Count = 0;
  let b3Count = 0;

  // 1. Backfill globalCodeData_B2 (top of each day entry) & build dayNumber -> isoWeek map
  if (data.globalCodeData_B2 && typeof data.globalCodeData_B2 === "object") {
    const updatedB2 = {};
    for (const [dayKey, dayObj] of Object.entries(data.globalCodeData_B2)) {
      if (!dayObj || typeof dayObj !== "object") {
        updatedB2[dayKey] = dayObj;
        continue;
      }
      const isoWeek = getIsoWeekLabel(dayObj.date || dayObj.formattedDate);
      if (isoWeek) {
        dayToIsoWeek[String(dayKey)] = isoWeek;
        b2Count += 1;
      }
      const { date, isoWeek: _old, ...rest } = dayObj;
      updatedB2[dayKey] = {
        ...(date !== undefined ? { date } : {}),
        ...(isoWeek ? { isoWeek } : {}),
        ...rest
      };
    }
    data.globalCodeData_B2 = updatedB2;
  }

  // 2. Backfill globalCodeData_B1 (per-jurisdiction object)
  if (Array.isArray(data.globalCodeData_B1)) {
    data.globalCodeData_B1 = data.globalCodeData_B1.map((item) => {
      if (!item || typeof item !== "object") return item;
      const isoWeek = dayToIsoWeek[String(item.dayNumber)] || getIsoWeekLabel(item.displayDate);
      if (!isoWeek) return item;
      b1Count += 1;
      const { dayNumber, isoWeek: _old, ...rest } = item;
      return {
        ...(dayNumber !== undefined ? { dayNumber } : {}),
        isoWeek,
        ...rest
      };
    });
  }

  // 3. Backfill globalCodeData_B3 (per-jurisdiction object)
  if (Array.isArray(data.globalCodeData_B3)) {
    data.globalCodeData_B3 = data.globalCodeData_B3.map((item) => {
      if (!item || typeof item !== "object") return item;
      const isoWeek = dayToIsoWeek[String(item.dayNumber)];
      if (!isoWeek) return item;
      b3Count += 1;
      const { dayNumber, isoWeek: _old, ...rest } = item;
      return {
        ...(dayNumber !== undefined ? { dayNumber } : {}),
        isoWeek,
        ...rest
      };
    });
  }

  fs.writeFileSync(resolved, JSON.stringify(data, null, 2) + "\n", "utf8");
  return { file: path.relative(process.cwd(), resolved), updated: { B1: b1Count, B2: b2Count, B3: b3Count } };
}

function findJsonFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      results.push(full);
    }
  }
  return results;
}

const arg = process.argv[2];
const candidates = arg
  ? [path.resolve(arg)]
  : ["aug2026", "sep2026", "oct2026", "nov2026", "dec2026"]
      .flatMap((folder) => findJsonFiles(path.resolve(folder)));

const summary = [];
for (const file of candidates) {
  const res = backfillFile(file);
  if (res) summary.push(res);
}

console.log(JSON.stringify({ status: "BACKFILL_COMPLETE", filesProcessed: summary.length, summary }, null, 2));
