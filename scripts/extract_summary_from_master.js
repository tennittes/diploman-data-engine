// scripts/extract_summary_from_master.js — Normalizes Live Diploman Schemas Into state/<vertical>/daily_metrics_summary.json
const fs = require("fs");
const path = require("path");
const { resolveContractPath } = require("./validate_inputs");

const CANONICAL_ENTITIES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue",
  "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu",
  "FCT", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi",
  "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun",
  "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"
];

const ALIAS_MAP = {
  "federal capital territory": "FCT",
  "abuja-fct": "FCT",
  "abuja fct": "FCT",
  "abuja": "FCT",
  "fct abuja": "FCT",
  "akwa-ibom": "Akwa Ibom",
  "cross-river": "Cross River"
};

const ZONE_MAP = {
  Abia: "SE", Adamawa: "NE", "Akwa Ibom": "SS", Anambra: "SE", Bauchi: "NE",
  Bayelsa: "SS", Benue: "NC", Borno: "NE", "Cross River": "SS", Delta: "SS",
  Ebonyi: "SE", Edo: "SS", Ekiti: "SW", Enugu: "SE", FCT: "NC",
  "Federal Capital Territory": "NC", Gombe: "NE", Imo: "SE", Jigawa: "NW",
  Kaduna: "NW", Kano: "NW", Katsina: "NW", Kebbi: "NW", Kogi: "NC",
  Kwara: "NC", Lagos: "SW", Nasarawa: "NC", Niger: "NC", Ogun: "SW",
  Ondo: "SW", Osun: "SW", Oyo: "SW", Plateau: "NC", Rivers: "SS",
  Sokoto: "NW", Taraba: "NE", Yobe: "NE", Zamfara: "NW"
};

const LEAGUE_FILE_MAP = [
  { code: "BL1", name: "Bundesliga", file: "bl1-matches.json" },
  { code: "BSA", name: "Campeonato Brasileiro Serie A", file: "bsa-matches.json" },
  { code: "DED", name: "Eredivisie", file: "ded-matches.json" },
  { code: "FL1", name: "Ligue 1", file: "fl1-matches.json" },
  { code: "PD", name: "La Liga", file: "pd-matches.json" },
  { code: "PL", name: "Premier League", file: "pl-matches.json" },
  { code: "PPL", name: "Primeira Liga", file: "ppl-matches.json" },
  { code: "SA", name: "Serie A", file: "sa-matches.json" }
];

const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function loadJson(filePath, fallback) {
  if (!filePath || !fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function toNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function round1(n) {
  return Math.round((Number(n) + Number.EPSILON) * 10) / 10;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function parseUtcDate(dateStr) {
  const clean = String(dateStr || "").slice(0, 10);
  const d = new Date(`${clean}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function shiftUtcDays(dateStr, deltaDays) {
  const d = parseUtcDate(dateStr);
  if (!d) return String(dateStr || "").slice(0, 10);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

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

function getFridayCutoffDate(dateStr) {
  const d = parseUtcDate(dateStr);
  if (!d) return String(dateStr || "").slice(0, 10);
  const dow = d.getUTCDay(); // 0=Sun, ..., 5=Fri, 6=Sat
  if (dow === 6) return shiftUtcDays(dateStr, -1);
  if (dow === 0) return shiftUtcDays(dateStr, -2);
  return dateStr;
}

function getCadenceModeForDate(dateStr) {
  const d = parseUtcDate(dateStr);
  if (!d) return "weekday_active";
  const dow = d.getUTCDay();
  if (dow === 6) return "weekend_weekly_summary";
  if (dow === 0) return "weekend_monthly_cumulative";
  return "weekday_active";
}

function isWeekdayDate(dateStr) {
  const d = parseUtcDate(dateStr);
  if (!d) return true;
  const dow = d.getUTCDay();
  return dow >= 1 && dow <= 5;
}

function resolveMasterPathForDate(explicitMasterPath, dateStr) {
  if (explicitMasterPath && fs.existsSync(explicitMasterPath)) {
    return explicitMasterPath;
  }
  const d = parseUtcDate(dateStr);
  if (d) {
    const folder = `${MONTH_NAMES[d.getUTCMonth()]}${d.getUTCFullYear()}`;
    const candidate = path.join(folder, "master-data.json");
    if (fs.existsSync(candidate)) return candidate;
  }
  if (fs.existsSync(path.join("dec2026", "master-data.json"))) {
    return path.join("dec2026", "master-data.json");
  }
  return path.join("nov2026", "master-data.json");
}

function cleanEntityName(raw) {
  if (!raw) return null;
  const cleaned = String(raw)
    .replace(/\s+State$/i, "")
    .replace(/\s+Command$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  const lower = cleaned.toLowerCase();
  if (ALIAS_MAP[lower]) return ALIAS_MAP[lower];

  const exact = CANONICAL_ENTITIES.find((e) => e.toLowerCase() === lower);
  if (exact) return exact;

  const prefixMatch = CANONICAL_ENTITIES.find(
    (e) => e.length >= 4 && lower.startsWith(e.toLowerCase() + " ")
  );
  return prefixMatch || null;
}

function parseDisplayDateToIso(displayDate, fallbackIso) {
  if (!displayDate || typeof displayDate !== "string") return fallbackIso;
  const clean = displayDate.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.slice(0, 10);
  const parsed = new Date(`${clean} UTC`);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return fallbackIso;
}

function extractRecordsArray(master, vertical) {
  if (Array.isArray(master)) return master;
  if (vertical === "governancescore") {
    // Support unified monthly schema: globalCodeData_B1_B2_B3
    if (Array.isArray(master.globalCodeData_B1_B2_B3)) {
      const unpacked = [];
      for (const dayObj of master.globalCodeData_B1_B2_B3) {
        if (!dayObj || typeof dayObj !== "object") continue;
        const rows = Array.isArray(dayObj.jurisdictions) ? dayObj.jurisdictions : [];
        for (const r of rows) {
          unpacked.push({
            ...r,
            dayNumber: dayObj.dayNumber,
            date: dayObj.date,
            displayDate: dayObj.displayDate,
            formattedDate: dayObj.formattedDate,
            isoWeek: dayObj.isoWeek,
            _sourceBlock: r.isActive ? "B1" : "B3"
          });
        }
      }
      return unpacked;
    }

    const b1 = Array.isArray(master.globalCodeData_B1)
      ? master.globalCodeData_B1
      : (master.governance && (master.governance.jurisdictions || master.governance.states)) ||
        master.jurisdictions ||
        master.states ||
        [];
    const b3 = Array.isArray(master.globalCodeData_B3) ? master.globalCodeData_B3 : [];

    // Tag B1 (active overrides) vs B3 (37-jurisdiction baseline telemetry)
    const taggedB3 = b3.map((row) => ({ ...row, _sourceBlock: "B3" }));
    const taggedB1 = b1.map((row) => ({ ...row, _sourceBlock: "B1" }));
    return [...taggedB3, ...taggedB1];
  }
  if (vertical === "policingintel") {
    return (
      master.globalCodeData_B4 ||
      (master.policing && (master.policing.jurisdictions || master.policing.commands)) ||
      master.jurisdictions ||
      master.commands ||
      []
    );
  }
  return master.leagues || master.standings || [];
}

function buildDayMetadataMap(master, rawList, fridayCutoffDate) {
  const dayMeta = new Map();
  const cutoffIso = String(fridayCutoffDate || "").slice(0, 10);
  const cutoffDateObj = parseUtcDate(cutoffIso);
  const fallbackDayNum = cutoffDateObj ? cutoffDateObj.getUTCDate() : 0;

  // Read globalCodeData_B2 (Governance) or globalCodeData_B5 / day metadata if present
  const b2 = master && typeof master.globalCodeData_B2 === "object" ? master.globalCodeData_B2 : null;
  if (b2) {
    for (const [dayKey, obj] of Object.entries(b2)) {
      const dn = toNum(dayKey, 0);
      if (dn <= 0 || !obj || typeof obj !== "object") continue;
      const dateIso = obj.date
        ? String(obj.date).slice(0, 10)
        : parseDisplayDateToIso(obj.formattedDate, null);
      const isoWeek = obj.isoWeek || obj.iso_week || (dateIso ? getIsoWeekLabel(dateIso) : null);
      dayMeta.set(dn, { dayNumber: dn, date: dateIso, isoWeek });
    }
  }

  // Supplement from rawList items (works for Governance B1/B3 and Policing B4)
  for (const item of rawList) {
    const dn = toNum(item.dayNumber, 0);
    if (dn <= 0) continue;
    const existing = dayMeta.get(dn) || { dayNumber: dn, date: null, isoWeek: null };
    const dateIso =
      existing.date ||
      (item.run_date_utc ? String(item.run_date_utc).slice(0, 10) : null) ||
      (item.date ? String(item.date).slice(0, 10) : parseDisplayDateToIso(item.displayDate, null));
    const isoWeek =
      existing.isoWeek ||
      item.isoWeek ||
      item.iso_week ||
      (dateIso ? getIsoWeekLabel(dateIso) : null);
    dayMeta.set(dn, { dayNumber: dn, date: dateIso, isoWeek });
  }

  // Determine the cutoff dayNumber on or before fridayCutoffDate
  const allDays = Array.from(dayMeta.keys()).sort((a, b) => a - b);
  let cutoffDayNum = allDays.length ? allDays[allDays.length - 1] : 0;

  const datedDays = Array.from(dayMeta.values())
    .filter((d) => d.date && d.date <= cutoffIso)
    .sort((a, b) => a.dayNumber - b.dayNumber);

  if (datedDays.length > 0) {
    cutoffDayNum = datedDays[datedDays.length - 1].dayNumber;
  } else if (fallbackDayNum > 0 && allDays.length > 0) {
    // Fallback to dayNumber <= UTC day-of-month (e.g., "2026-12-14" -> dayNumber 14)
    const bounded = allDays.filter((d) => d <= fallbackDayNum);
    if (bounded.length > 0) {
      cutoffDayNum = bounded[bounded.length - 1];
    }
  }

  return { dayMeta, cutoffDayNum };
}

function buildDailyGridForDay(dayRows, priorDayMap, isPolicing, expectedEntities, keepRaw = false) {
  // True baselines: 4.0 SPS for Policing Intel (B4), 3.0 PSI for Governance Score (B3)
  const defaultPrimary = isPolicing ? 4.0 : 3.0;
  const defaultSecondary = isPolicing ? 3.2 : 1.5;
  const primaryKey = isPolicing ? "SPS" : "PSI";
  const secondaryKey = isPolicing ? "JTI" : "SIS";
  const fmt = keepRaw ? (n) => n : round1;

  const dedupMap = new Map();

  // Ensure B3 baseline rows are processed first, followed by B1 active overrides
  const orderedRows = dayRows.slice().sort((a, b) => {
    const rankA = a && a._sourceBlock === "B1" ? 1 : 0;
    const rankB = b && b._sourceBlock === "B1" ? 1 : 0;
    return rankA - rankB;
  });

  for (const item of orderedRows) {
    const rawCandidate = item.stateName || item.state || item.stateKey || item.command;
    const entity = cleanEntityName(rawCandidate);
    if (!entity) continue;

    const isB1Override = item._sourceBlock === "B1";
    const existing = dedupMap.get(entity);

    const zone = item.zone || (existing && existing.zone) || ZONE_MAP[entity] || ZONE_MAP[item.stateName] || "NC";
    const m = item.metrics || {};

    const PRI = toNum(m.pri ?? item.PRI, defaultPrimary);
    const CDI = toNum(m.cdi ?? item.CDI, defaultPrimary);
    const RPI = toNum(m.rpiScore ?? m.rpi ?? item.RPI, defaultPrimary);
    const CCI = toNum(m.cciScore ?? m.cci ?? item.CCI, defaultPrimary);

    const computedSps = PRI * 0.35 + CDI * 0.40 + RPI * 0.25;
    const primaryScore = fmt(
      isPolicing
        ? toNum(m.sps ?? m.spsScore ?? item.SPS ?? item.sps, computedSps)
        : toNum(item.psi ?? item.PSI ?? item.score, existing ? existing.PSI : defaultPrimary)
    );

    const prior = priorDayMap ? priorDayMap.get(entity) : null;
    const primaryDelta =
      item[`${primaryKey}_delta`] !== undefined
        ? round1(toNum(item[`${primaryKey}_delta`], 0))
        : prior
        ? round1(primaryScore - prior.primary)
        : 0;

    const secondaryScore = fmt(
      isPolicing
        ? toNum(m.jti ?? m.jtiScore ?? item.JTI ?? item.jti, defaultSecondary)
        : toNum(item.sis ?? item.SIS, existing ? existing.SIS : defaultSecondary)
    );

    const secondaryDelta =
      item[`${secondaryKey}_delta`] !== undefined
        ? round1(toNum(item[`${secondaryKey}_delta`], 0))
        : prior
        ? round1(secondaryScore - prior.secondary)
        : 0;

    const resolvedHeadline =
      item.headline ||
      (isB1Override ? item.dailyBrief : "") ||
      (existing && existing.headline) ||
      item.dailyBrief ||
      item.focus ||
      "";

    const row = isPolicing
      ? {
          entity,
          zone,
          command: item.command || `${entity} State Police Command`,
          headline: resolvedHeadline,
          PRI,
          CDI,
          RPI,
          CCI,
          SPS: primaryScore,
          SPS_delta: primaryDelta,
          JTI: secondaryScore,
          JTI_delta: secondaryDelta
        }
      : {
          entity,
          zone,
          headline: resolvedHeadline,
          focus: item.focus || (existing && existing.focus) || "",
          psiSignalLevel: item.psiSignalLevel || (existing && existing.psiSignalLevel) || "",
          PSI: primaryScore,
          PSI_delta: primaryDelta,
          SIS: secondaryScore,
          SIS_delta: secondaryDelta
        };

    // B1 active rows always override B3 baseline rows; within the same source block keep higher score
    if (!existing || isB1Override || row[primaryKey] > existing[primaryKey]) {
      dedupMap.set(entity, row);
    }
  }

  for (const rawEnt of expectedEntities) {
    const ent = cleanEntityName(rawEnt) || rawEnt;
    if (!dedupMap.has(ent)) {
      const prior = priorDayMap ? priorDayMap.get(ent) : null;
      dedupMap.set(
        ent,
        isPolicing
          ? {
              entity: ent,
              zone: ZONE_MAP[ent] || "NC",
              command: `${ent} State Police Command`,
              headline: "",
              PRI: defaultPrimary,
              CDI: defaultPrimary,
              RPI: defaultPrimary,
              CCI: defaultPrimary,
              SPS: defaultPrimary,
              SPS_delta: prior ? round1(defaultPrimary - prior.primary) : 0,
              JTI: defaultSecondary,
              JTI_delta: prior ? round1(defaultSecondary - prior.secondary) : 0
            }
          : {
              entity: ent,
              zone: ZONE_MAP[ent] || "NC",
              headline: "",
              focus: "",
              psiSignalLevel: "BASELINE SIGNAL",
              PSI: defaultPrimary,
              PSI_delta: prior ? round1(defaultPrimary - prior.primary) : 0,
              SIS: defaultSecondary,
              SIS_delta: prior ? round1(defaultSecondary - prior.secondary) : 0
            }
      );
    }
  }

  const canonicalSet = new Set(expectedEntities.map((e) => cleanEntityName(e) || e));
  return Array.from(dedupMap.values()).filter((r) => canonicalSet.has(r.entity));
}

function getRowsForDayWithB3Fallback(rawList, targetDayNum, isPolicing) {
  const exactRows = rawList.filter((item) => toNum(item.dayNumber, 0) === targetDayNum);
  if (isPolicing) return exactRows;

  // For Governance Score, ensure all 37 B3 baseline rows are present for targetDayNum;
  // if B3 only holds the latest dayNumber or an earlier dayNumber <= targetDayNum, inherit that B3 snapshot.
  const exactB3 = exactRows.filter((r) => r._sourceBlock === "B3");
  if (exactB3.length >= 37) return exactRows;

  const allB3Days = Array.from(
    new Set(
      rawList
        .filter((r) => r._sourceBlock === "B3")
        .map((r) => toNum(r.dayNumber, 0))
        .filter((dn) => dn > 0)
    )
  ).sort((a, b) => a - b);

  if (allB3Days.length === 0) return exactRows;

  const boundedB3Days = allB3Days.filter((dn) => dn <= targetDayNum);
  const fallbackB3Day =
    boundedB3Days.length > 0 ? boundedB3Days[boundedB3Days.length - 1] : allB3Days[0];

  if (fallbackB3Day === targetDayNum) return exactRows;

  const fallbackB3Rows = rawList.filter(
    (r) => r._sourceBlock === "B3" && toNum(r.dayNumber, 0) === fallbackB3Day
  );
  const exactB1Rows = exactRows.filter((r) => r._sourceBlock !== "B3");
  return [...fallbackB3Rows, ...exactB1Rows];
}

function buildWeekendRollups({
  rawList,
  dayMeta,
  cutoffDayNum,
  targetIsoWeek,
  fridayCutoffDate,
  isPolicing,
  expectedEntities
}) {
  const primaryKey = isPolicing ? "SPS" : "PSI";
  const secondaryKey = isPolicing ? "JTI" : "SIS";

  // Collect all distinct dayNumbers up to cutoffDayNum
  const dayNumSet = new Set();
  for (const item of rawList) {
    const dn = toNum(item.dayNumber, 0);
    if (dn > 0 && dn <= cutoffDayNum) dayNumSet.add(dn);
  }

  const sortedDays = Array.from(dayNumSet).sort((a, b) => a - b);
  const dailyGrids = new Map();
  let priorScoreMap = null;

  for (const dn of sortedDays) {
    const dayRows = getRowsForDayWithB3Fallback(rawList, dn, isPolicing);
    // Keep raw unrounded daily floats for rollup averaging, matching dtWeeklyComputeAverages
    const grid = buildDailyGridForDay(dayRows, priorScoreMap, isPolicing, expectedEntities, true);
    dailyGrids.set(dn, grid);
    priorScoreMap = new Map(
      grid.map((r) => [r.entity, { primary: r[primaryKey], secondary: r[secondaryKey] }])
    );
  }

  // --- 1. Weekly Rollup (ISO Week ending Friday) ---
  const weekDays = sortedDays.filter((dn) => {
    const meta = dayMeta.get(dn);
    if (meta && meta.isoWeek && targetIsoWeek) {
      return meta.isoWeek === targetIsoWeek;
    }
    return false;
  });

  // Fallback to last 5 tracked days if isoWeek tags were absent
  const activeWeekDays = weekDays.length > 0 ? weekDays : sortedDays.slice(-5);
  const weekStartDay = activeWeekDays[0];
  const weekEndDay = activeWeekDays[activeWeekDays.length - 1];
  const preWeekDay = sortedDays.filter((d) => d < weekStartDay).pop();

  const preWeekGridMap = preWeekDay
    ? new Map(dailyGrids.get(preWeekDay).map((r) => [r.entity, r]))
    : null;

  const weeklyAcc = new Map();
  for (const dn of activeWeekDays) {
    const grid = dailyGrids.get(dn) || [];
    for (const r of grid) {
      if (!weeklyAcc.has(r.entity)) {
        weeklyAcc.set(r.entity, {
          entity: r.entity,
          zone: r.zone,
          days_count: 0,
          sum_primary: 0,
          sum_secondary: 0,
          first_primary: r[primaryKey],
          last_primary: r[primaryKey],
          last_secondary: r[secondaryKey],
          latest_headline: r.headline || ""
        });
      }
      const acc = weeklyAcc.get(r.entity);
      acc.days_count += 1;
      acc.sum_primary += r[primaryKey];
      acc.sum_secondary += r[secondaryKey];
      acc.last_primary = r[primaryKey];
      acc.last_secondary = r[secondaryKey];
      if (r.headline) acc.latest_headline = r.headline;
    }
  }

  const weeklyRanked = Array.from(weeklyAcc.values())
    .map((acc) => {
      const baseline = preWeekGridMap && preWeekGridMap.get(acc.entity)
        ? preWeekGridMap.get(acc.entity)[primaryKey]
        : acc.first_primary;
      const weeklyMean = round1(acc.sum_primary / Math.max(1, acc.days_count));
      const weeklyCum = round1(acc.sum_primary);
      const weeklyNetDelta = round1(acc.last_primary - baseline);
      const secondaryMean = round1(acc.sum_secondary / Math.max(1, acc.days_count));
      return {
        entity: acc.entity,
        zone: acc.zone,
        days_tracked: acc.days_count,
        weekly_mean: weeklyMean,
        weekly_cumulative: weeklyCum,
        weekly_net_delta: weeklyNetDelta,
        friday_score: round1(acc.last_primary),
        secondary_mean: secondaryMean,
        headline: acc.latest_headline
      };
    })
    .sort((a, b) => b.weekly_mean - a.weekly_mean || b.weekly_net_delta - a.weekly_net_delta);

  const weeklyByMover = weeklyRanked
    .slice()
    .sort((a, b) => b.weekly_net_delta - a.weekly_net_delta || b.weekly_mean - a.weekly_mean);

  const weeklyZoneAcc = {};
  for (const r of weeklyRanked) {
    if (!weeklyZoneAcc[r.zone]) weeklyZoneAcc[r.zone] = { zone: r.zone, sum: 0, count: 0 };
    weeklyZoneAcc[r.zone].sum += r.weekly_mean;
    weeklyZoneAcc[r.zone].count += 1;
  }
  const weeklyZoneRankings = Object.values(weeklyZoneAcc)
    .map((z) => ({ zone: z.zone, mean_score: round1(z.sum / Math.max(1, z.count)), entity_count: z.count }))
    .sort((a, b) => b.mean_score - a.mean_score);

  // --- 2. Monthly Cumulative Rollup (All tracked days in active month up to Friday) ---
  const targetMonthKey = String(fridayCutoffDate || "").slice(0, 7);
  const monthDays = sortedDays.filter((dn) => {
    const meta = dayMeta.get(dn);
    if (meta && meta.date && targetMonthKey) {
      return meta.date.startsWith(targetMonthKey);
    }
    return true;
  });
  const activeMonthDays = monthDays.length > 0 ? monthDays : sortedDays;

  const monthlyAcc = new Map();
  for (const dn of activeMonthDays) {
    const grid = dailyGrids.get(dn) || [];
    for (const r of grid) {
      if (!monthlyAcc.has(r.entity)) {
        monthlyAcc.set(r.entity, {
          entity: r.entity,
          zone: r.zone,
          days_count: 0,
          sum_primary: 0,
          sum_secondary: 0,
          first_primary: r[primaryKey],
          last_primary: r[primaryKey],
          last_secondary: r[secondaryKey],
          latest_headline: r.headline || ""
        });
      }
      const acc = monthlyAcc.get(r.entity);
      acc.days_count += 1;
      acc.sum_primary += r[primaryKey];
      acc.sum_secondary += r[secondaryKey];
      acc.last_primary = r[primaryKey];
      acc.last_secondary = r[secondaryKey];
      if (r.headline) acc.latest_headline = r.headline;
    }
  }

  const monthlyRanked = Array.from(monthlyAcc.values())
    .map((acc) => {
      const mtdCumulative = round1(acc.sum_primary);
      const mtdMean = round1(acc.sum_primary / Math.max(1, acc.days_count));
      const mtdNetDelta = round1(acc.last_primary - acc.first_primary);
      const mtdSecondaryCumulative = round1(acc.sum_secondary);
      const mtdSecondaryMean = round1(acc.sum_secondary / Math.max(1, acc.days_count));
      return {
        entity: acc.entity,
        zone: acc.zone,
        days_tracked: acc.days_count,
        mtd_cumulative: mtdCumulative,
        mtd_mean: mtdMean,
        mtd_net_delta: mtdNetDelta,
        friday_score: round1(acc.last_primary),
        mtd_secondary_cumulative: mtdSecondaryCumulative,
        mtd_secondary_mean: mtdSecondaryMean,
        headline: acc.latest_headline
      };
    })
    .sort((a, b) => b.mtd_cumulative - a.mtd_cumulative || b.mtd_net_delta - a.mtd_net_delta);

  const monthlyByMover = monthlyRanked
    .slice()
    .sort((a, b) => b.mtd_net_delta - a.mtd_net_delta || b.mtd_cumulative - a.mtd_cumulative);

  const monthlyZoneAcc = {};
  for (const r of monthlyRanked) {
    if (!monthlyZoneAcc[r.zone]) monthlyZoneAcc[r.zone] = { zone: r.zone, sumCum: 0, sumMean: 0, count: 0 };
    monthlyZoneAcc[r.zone].sumCum += r.mtd_cumulative;
    monthlyZoneAcc[r.zone].sumMean += r.mtd_mean;
    monthlyZoneAcc[r.zone].count += 1;
  }
  const monthlyZoneRankings = Object.values(monthlyZoneAcc)
    .map((z) => ({
      zone: z.zone,
      mean_cumulative: round1(z.sumCum / Math.max(1, z.count)),
      mean_score: round1(z.sumMean / Math.max(1, z.count)),
      entity_count: z.count
    }))
    .sort((a, b) => b.mean_cumulative - a.mean_cumulative);

  const weekStartMeta = dayMeta.get(weekStartDay) || {};
  const weekEndMeta = dayMeta.get(weekEndDay) || {};

  return {
    iso_week: targetIsoWeek,
    week_ending_friday: fridayCutoffDate,
    week_start_date: weekStartMeta.date || null,
    week_end_date: weekEndMeta.date || fridayCutoffDate,
    days_tracked_in_week: activeWeekDays.length,
    weekly_top3: weeklyRanked.slice(0, 3),
    weekly_bottom3: weeklyRanked.slice(-3).reverse(),
    weekly_top_mover: weeklyByMover[0] || null,
    weekly_zone_rankings: weeklyZoneRankings,
    weekly_rankings: weeklyRanked,
    month_key: targetMonthKey,
    days_tracked_in_month: activeMonthDays.length,
    monthly_top3: monthlyRanked.slice(0, 3),
    monthly_bottom3: monthlyRanked.slice(-3).reverse(),
    monthly_top_mover: monthlyByMover[0] || null,
    monthly_zone_rankings: monthlyZoneRankings,
    monthly_rankings: monthlyRanked
  };
}

function buildJurisdictionSummary(vertical, runDateUtc, master, contract, prevMaster = null) {
  const rawList = extractRecordsArray(master, vertical);
  const isPolicing = vertical === "policingintel";
  const primaryKey = isPolicing ? "SPS" : "PSI";
  const secondaryKey = isPolicing ? "JTI" : "SIS";
  const defaultFallbackPrimary = isPolicing ? 4.0 : 3.0;
  const breakoutThresh =
    (contract.metrics && contract.metrics.primary && contract.metrics.primary.breakout_delta_threshold) || 1.5;
  const deficitThresh =
    (contract.metrics && contract.metrics.primary && contract.metrics.primary.deficit_delta_threshold) || -1.0;

  const fridayCutoffDate = getFridayCutoffDate(runDateUtc);
  const cadenceMode = getCadenceModeForDate(runDateUtc);
  const isWeekendCarryover = fridayCutoffDate !== runDateUtc;

  const { dayMeta, cutoffDayNum } = buildDayMetadataMap(master, rawList, fridayCutoffDate);
  const maxDayNum = cutoffDayNum > 0
    ? cutoffDayNum
    : rawList.reduce((acc, item) => Math.max(acc, toNum(item.dayNumber, 0)), 0);

  const latestRows = maxDayNum > 0 ? getRowsForDayWithB3Fallback(rawList, maxDayNum, isPolicing) : rawList;

  let priorRows = [];
  if (maxDayNum > 1) {
    priorRows = getRowsForDayWithB3Fallback(rawList, maxDayNum - 1, isPolicing);
  } else if (prevMaster) {
    const prevRawList = extractRecordsArray(prevMaster, vertical);
    const prevMaxDayNum = prevRawList.reduce((acc, item) => Math.max(acc, toNum(item.dayNumber, 0)), 0);
    if (prevMaxDayNum > 0) {
      priorRows = getRowsForDayWithB3Fallback(prevRawList, prevMaxDayNum, isPolicing);
    }
  }

  const expectedEntities =
    (contract.coverage && Array.isArray(contract.coverage.entities) && contract.coverage.entities.length === 37)
      ? contract.coverage.entities
      : CANONICAL_ENTITIES;

  const priorGrid = priorRows.length
    ? buildDailyGridForDay(priorRows, null, isPolicing, expectedEntities)
    : [];
  const priorByEntity = new Map(
    priorGrid.map((r) => [r.entity, { primary: r[primaryKey], secondary: r[secondaryKey] }])
  );

  const normalized = buildDailyGridForDay(latestRows, priorByEntity, isPolicing, expectedEntities);

  const byPrimary = normalized.slice().sort((a, b) => b[primaryKey] - a[primaryKey]);
  const bySecondary = normalized.slice().sort((a, b) =>
    isPolicing ? b[secondaryKey] - a[secondaryKey] : a[secondaryKey] - b[secondaryKey]
  );

  const deltas = normalized.map((r) => r[`${primaryKey}_delta`]);
  const maxPositiveDelta = deltas.length ? Math.max(...deltas) : 0;
  const maxNegativeDelta = deltas.length ? Math.min(...deltas) : 0;

  const topPrimary = byPrimary[0] || { entity: "Lagos", [primaryKey]: defaultFallbackPrimary };
  const thirdPrimary = byPrimary[2] || topPrimary;
  const topMargin = round1(topPrimary[primaryKey] - thirdPrimary[primaryKey]);

  const zoneCounts = {};
  for (const r of normalized) {
    if (r[`${primaryKey}_delta`] >= 0.3) {
      zoneCounts[r.zone] = (zoneCounts[r.zone] || 0) + 1;
    }
  }
  const maxZoneClusterCount = Object.values(zoneCounts).length
    ? Math.max(...Object.values(zoneCounts))
    : 0;

  const topWatchSlice = bySecondary.slice(0, 3);
  const flatTopWatchCount = topWatchSlice.filter((r) => r[`${secondaryKey}_delta`] === 0).length;

  const top3PrimaryNames = new Set(byPrimary.slice(0, 3).map((r) => r.entity));
  const top3SecondaryNames = new Set(topWatchSlice.map((r) => r.entity));
  const hasDualTopTier = !isPolicing && Array.from(top3PrimaryNames).some((e) => top3SecondaryNames.has(e));

  const latestDayMeta = dayMeta.get(maxDayNum) || {};
  const latestDisplayDate = latestRows[0] && latestRows[0].displayDate;
  const effectiveDataDate =
    latestDayMeta.date ||
    parseDisplayDateToIso(latestDisplayDate, fridayCutoffDate);
  const targetIsoWeek =
    latestDayMeta.isoWeek ||
    (latestRows[0] && (latestRows[0].isoWeek || latestRows[0].iso_week)) ||
    getIsoWeekLabel(effectiveDataDate);

  const weekendRollups = buildWeekendRollups({
    rawList,
    dayMeta,
    cutoffDayNum: maxDayNum,
    targetIsoWeek,
    fridayCutoffDate: effectiveDataDate,
    isPolicing,
    expectedEntities
  });

  return {
    schema_version: "2.1.0",
    run_date_utc: runDateUtc,
    effective_data_date: effectiveDataDate,
    iso_week: targetIsoWeek,
    month_key: String(effectiveDataDate || "").slice(0, 7),
    cadence_mode: cadenceMode,
    weekend_carryover_from_friday: isWeekendCarryover,
    vertical,
    jurisdiction_count: normalized.length,
    top_primary_entity: topPrimary.entity,
    top_primary_score: topPrimary[primaryKey],
    maxPositiveDelta,
    maxNegativeDelta,
    flatTopWatchCount,
    hasPostSpikeReversion: false,
    creepStreakDays: maxDayNum > 0 ? Math.min(maxDayNum, 5) : 1,
    hasPrimarySecondarySplit: isPolicing
      ? topWatchSlice.some((w) => w[secondaryKey] >= 4.5) && maxPositiveDelta >= breakoutThresh
      : byPrimary.slice(0, 3).some((p) => p[secondaryKey] >= 2.8),
    hasInverseDivergence: false,
    hasThroughputGap: isPolicing,
    hasStabilityLead: !isPolicing && topWatchSlice.length > 0 && topWatchSlice[0][secondaryKey] <= 1.5,
    hasDualTopTier,
    maxZoneClusterCount,
    hasCorridorOrDerbyDriver: isPolicing,
    isTopMarginTight: byPrimary.length >= 3 && topMargin <= 0.3,
    hasBottomTierDrag:
      byPrimary.length >= 3 &&
      byPrimary[byPrimary.length - 1][primaryKey] <= (isPolicing ? 4.0 : 3.0),
    hasTierCrossover: maxPositiveDelta >= breakoutThresh,
    hasFiscalOrFundingTrigger: !isPolicing,
    hasLeadershipOrTacticalShift: false,
    hasAccountabilityOrDisciplineEvent: isPolicing,
    hasExecutionOrSweepMilestone: maxPositiveDelta >= breakoutThresh,
    hasFrictionOrLateShock: maxNegativeDelta <= deficitThresh,
    hasFiveDayCrossover: maxDayNum >= 5,
    hasMidweekShift: false,
    leaderStreakRuns: 1,
    leaders: {
      primary_top3: byPrimary.slice(0, 3).map((r) => ({
        entity: r.entity,
        zone: r.zone,
        score: r[primaryKey],
        delta: r[`${primaryKey}_delta`]
      })),
      [isPolicing ? "secondary_top_watch" : "secondary_top3"]: topWatchSlice.map((r) => ({
        entity: r.entity,
        zone: r.zone,
        score: r[secondaryKey],
        delta: r[`${secondaryKey}_delta`]
      }))
    },
    weekend_rollups: weekendRollups,
    jurisdictions: byPrimary
  };
}

function computeLeagueStandingsFromMatches(matches, cutoffDateUtc = "") {
  const clubStats = new Map();

  const ensureClub = (club) => {
    if (!clubStats.has(club)) {
      clubStats.set(club, {
        club,
        code: club.slice(0, 3).toUpperCase(),
        dft_pts: 0,
        std_pts: 0,
        weak_points: 0
      });
    }
    return clubStats.get(club);
  };

  for (const m of matches) {
    if (cutoffDateUtc && m && m.utcDate) {
      const mDate = String(m.utcDate).slice(0, 10);
      if (mDate > cutoffDateUtc) continue;
    }

    const home = m.home || "Home";
    const away = m.away || "Away";
    const hStat = ensureClub(home);
    const aStat = ensureClub(away);

    const hs = toNum(m.home_score, 0);
    const as = toNum(m.away_score, 0);
    const h1h = toNum(m.h1_home, 0);
    const h1a = toNum(m.h1_away, 0);
    const h2h = toNum(m.h2_home, 0);
    const h2a = toNum(m.h2_away, 0);

    if (hs > as) hStat.std_pts += 3;
    else if (as > hs) aStat.std_pts += 3;
    else {
      hStat.std_pts += 1;
      aStat.std_pts += 1;
    }

    let hWins = 0;
    let aWins = 0;
    if (h1h > h1a) { hStat.dft_pts += 1; hWins += 1; }
    else if (h1a > h1h) { aStat.dft_pts += 1; aWins += 1; }

    if (h2h > h2a) { hStat.dft_pts += 1; hWins += 1; }
    else if (h2a > h2h) { aStat.dft_pts += 1; aWins += 1; }

    if (hWins === 2) hStat.dft_pts += 1;
    if (aWins === 2) aStat.dft_pts += 1;
  }

  return Array.from(clubStats.values()).map((c) => ({
    ...c,
    weak_points: c.std_pts - c.dft_pts
  }));
}

function buildFootballSummary(runDateUtc, dataDir) {
  const leagueSummaries = [];
  let latestMatchIso = null;
  let newMatchesCountOnDate = 0;

  for (const lg of LEAGUE_FILE_MAP) {
    const matchFile = path.join(dataDir, lg.file);
    const matches = loadJson(matchFile, []);
    const validMatches = (Array.isArray(matches) ? matches : []).filter((m) => {
      const mDate = m && m.utcDate ? String(m.utcDate).slice(0, 10) : "";
      return !mDate || !runDateUtc || mDate <= runDateUtc;
    });

    for (const m of validMatches) {
      const mDate = m && m.utcDate ? String(m.utcDate).slice(0, 10) : "";
      if (mDate) {
        if (!latestMatchIso || mDate > latestMatchIso) {
          latestMatchIso = mDate;
        }
        if (mDate === runDateUtc) {
          newMatchesCountOnDate += 1;
        }
      }
    }

    const clubs = computeLeagueStandingsFromMatches(validMatches, runDateUtc);
    const byDft = clubs.slice().sort((a, b) => b.dft_pts - a.dft_pts || b.std_pts - a.std_pts);
    const byStd = clubs.slice().sort((a, b) => b.std_pts - a.std_pts || b.dft_pts - a.dft_pts);
    const byWpDesc = clubs.slice().sort((a, b) => b.weak_points - a.weak_points || b.std_pts - a.std_pts);
    const byWpAsc = clubs.slice().sort((a, b) => a.weak_points - b.weak_points || a.dft_pts - b.dft_pts);

    const topDft = byDft[0] || { club: "Leader", dft_pts: 0 };
    const topStd = byStd[0] || { club: "Leader", std_pts: 0 };
    const topWp = byWpDesc[0] || { club: topStd.club, weak_points: 0 };
    const lowWp = byWpAsc[0] || { club: topDft.club, weak_points: 0 };

    leagueSummaries.push({
      code: lg.code,
      name: lg.name,
      dft_leader: topDft.club,
      dft_leader_pts: topDft.dft_pts,
      std_leader: topStd.club,
      std_leader_pts: topStd.std_pts,
      top_weak_points_club: topWp.club,
      top_weak_points: topWp.weak_points,
      lowest_weak_points_club: lowWp.club,
      lowest_weak_points: lowWp.weak_points,
      dft_top3: byDft.slice(0, 3),
      dft_bottom3: byDft.slice(-3).reverse(),
      std_top3: byStd.slice(0, 3),
      std_bottom3: byStd.slice(-3).reverse(),
      weak_points_top3: byWpDesc.slice(0, 3),
      weak_points_bottom3: byWpAsc.slice(0, 3)
    });
  }

  const active = leagueSummaries.find((l) => l.code === "PL") || leagueSummaries[0] || {
    code: "PL",
    name: "Premier League",
    dft_leader: "Leader",
    dft_leader_pts: 0,
    std_leader: "Leader",
    std_leader_pts: 0,
    top_weak_points_club: null,
    top_weak_points: 0,
    lowest_weak_points_club: null,
    lowest_weak_points: 0,
    dft_top3: [],
    dft_bottom3: [],
    std_top3: [],
    std_bottom3: [],
    weak_points_top3: [],
    weak_points_bottom3: []
  };

  const hasNewMatchOutcomes = newMatchesCountOnDate > 0;
  const isQuietWeekdayRotation = isWeekdayDate(runDateUtc) && !hasNewMatchOutcomes;
  const resolvedMatchdayDate = latestMatchIso || runDateUtc;
  const effectiveDataDate = hasNewMatchOutcomes ? runDateUtc : resolvedMatchdayDate;

  return {
    schema_version: "2.0.0",
    run_date_utc: runDateUtc,
    effective_data_date: effectiveDataDate,
    latest_match_date_utc: resolvedMatchdayDate,
    latest_matchday_date: resolvedMatchdayDate,
    hasNewMatchOutcomes,
    has_new_matches: hasNewMatchOutcomes,
    newMatchesCountOnDate,
    isQuietWeekdayRotation,
    is_quiet_weekday_rotation: isQuietWeekdayRotation,
    vertical: "footballtally",
    tracked_league_count: leagueSummaries.length,
    active_league_code: active.code,
    active_league_name: active.name,
    top_primary_entity: active.dft_leader,
    top_primary_score: active.dft_leader_pts,
    top_weak_points_club: active.top_weak_points_club,
    maxWeakPoints: active.top_weak_points,
    lowest_weak_points_club: active.lowest_weak_points_club,
    minWeakPoints: active.lowest_weak_points,
    hasWeakPointsDivergence: active.top_weak_points !== active.lowest_weak_points,
    maxPositiveDelta: 3,
    maxNegativeDelta: 0,
    flatTopWatchCount: 0,
    hasPostSpikeReversion: false,
    creepStreakDays: 2,
    hasPrimarySecondarySplit: active.dft_leader !== active.std_leader,
    hasInverseDivergence: active.dft_leader !== active.std_leader,
    hasThroughputGap: false,
    hasStabilityLead: false,
    hasDualTopTier: active.dft_leader === active.std_leader,
    maxZoneClusterCount: 3,
    hasCorridorOrDerbyDriver: false,
    isTopMarginTight:
      active.dft_top3.length >= 3 && active.dft_top3[0].dft_pts - active.dft_top3[2].dft_pts <= 2,
    hasBottomTierDrag: active.dft_bottom3.length > 0 && active.dft_bottom3[0].dft_pts <= 3,
    hasTierCrossover: true,
    hasFiscalOrFundingTrigger: false,
    hasLeadershipOrTacticalShift: false,
    hasAccountabilityOrDisciplineEvent: false,
    hasExecutionOrSweepMilestone: true,
    hasFrictionOrLateShock: false,
    hasFiveDayCrossover: false,
    hasMidweekShift: false,
    leaderStreakRuns: 1,
    active_league_standings: {
      dft_top3: active.dft_top3,
      dft_bottom3: active.dft_bottom3,
      std_top3: active.std_top3,
      std_bottom3: active.std_bottom3,
      weak_points_top3: active.weak_points_top3,
      weak_points_bottom3: active.weak_points_bottom3
    },
    leagues: leagueSummaries.map((l) => ({
      code: l.code,
      name: l.name,
      dft_leader: l.dft_leader,
      dft_leader_pts: l.dft_leader_pts,
      std_leader: l.std_leader,
      std_leader_pts: l.std_leader_pts,
      top_weak_points_club: l.top_weak_points_club,
      top_weak_points: l.top_weak_points
    }))
  };
}

function extractSummaryFromMaster({ vertical, runDateUtc, masterPath, dataDir, contractPath, outputPath }) {
  const contract = loadJson(contractPath, {});
  let summary;

  if (vertical === "footballtally") {
    summary = buildFootballSummary(runDateUtc, dataDir || "data");
  } else {
    const cutoffDate = getFridayCutoffDate(runDateUtc);
    const resolvedMasterPath = resolveMasterPathForDate(masterPath, cutoffDate);
    const master = loadJson(resolvedMasterPath, null);
    if (!master) {
      throw new Error(`Missing master data file at: ${resolvedMasterPath}`);
    }

    // Load previous month's master-data.json for Day 1 cross-month deltas
    const prevDateStr = shiftUtcDays(cutoffDate, -1);
    const prevMasterPath = resolveMasterPathForDate("", prevDateStr);
    const prevMaster =
      path.resolve(prevMasterPath) !== path.resolve(resolvedMasterPath) &&
      fs.existsSync(prevMasterPath)
        ? loadJson(prevMasterPath, null)
        : null;

    summary = buildJurisdictionSummary(vertical, runDateUtc, master, contract, prevMaster);
  }

  saveJson(outputPath, summary);
  return summary;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (flag, def) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
  };

  try {
    const vertical = getArg("--vertical", "governancescore");
    const runDateUtc = getArg("--date", new Date().toISOString().slice(0, 10));
    const defaultMaster = resolveMasterPathForDate("", getFridayCutoffDate(runDateUtc));
    const masterPath = getArg("--master", defaultMaster);
    const dataDir = getArg("--data-dir", "data");
    const contractPath = resolveContractPath(vertical, getArg("--contract", ""));
    const outputPath = getArg("--out", path.join("state", vertical, "daily_metrics_summary.json"));

    const summary = extractSummaryFromMaster({
      vertical,
      runDateUtc,
      masterPath,
      dataDir,
      contractPath,
      outputPath
    });

    console.log(
      JSON.stringify(
        {
          status: "EXTRACTED",
          vertical: summary.vertical,
          run_date_utc: summary.run_date_utc,
          effective_data_date: summary.effective_data_date,
          iso_week: summary.iso_week || null,
          cadence_mode: summary.cadence_mode || null,
          top_primary_entity: summary.top_primary_entity,
          top_primary_score: summary.top_primary_score
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error(JSON.stringify({ status: "ERROR", message: err.message }, null, 2));
    process.exit(1);
  }
}

module.exports = {
  extractSummaryFromMaster,
  getFridayCutoffDate,
  getIsoWeekLabel,
  getCadenceModeForDate,
  resolveMasterPathForDate
};
