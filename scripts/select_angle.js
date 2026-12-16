// scripts/select_angle.js — Selects Daily Angle From 31-Angle Matrix With 7-Day Cadence & Weekend Weekly/Monthly Rollups
const fs = require("fs");
const path = require("path");
const { resolveContractPath } = require("./validate_inputs");

function loadJson(filePath, fallback) {
  if (!filePath || !fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function parseUtcDate(dateStr) {
  const clean = String(dateStr || "").slice(0, 10);
  const d = new Date(`${clean}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatUtcDate(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

function shiftUtcDays(dateStr, deltaDays) {
  const d = parseUtcDate(dateStr);
  if (!d) return String(dateStr || "").slice(0, 10);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatUtcDate(d);
}

function getIsoWeekLabel(dateStr) {
  const d = parseUtcDate(dateStr);
  if (!d) return null;
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function getUtcDayOfWeek(dateStr) {
  const d = parseUtcDate(dateStr);
  return d ? d.getUTCDay() : 1; // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
}

function isWeekdayUtc(dateStr) {
  const dow = getUtcDayOfWeek(dateStr);
  return dow >= 1 && dow <= 5;
}

function getMostRecentSundayUtc(dateStr) {
  const dow = getUtcDayOfWeek(dateStr);
  return shiftUtcDays(dateStr, -dow);
}

function resolveCadenceContext(vertical, runDateUtc, metrics) {
  const dow = getUtcDayOfWeek(runDateUtc);
  const isFriday = dow === 5;
  const isSaturday = dow === 6;
  const isSunday = dow === 0;
  const isWeekend = isSaturday || isSunday;

  if (vertical === "footballtally") {
    const hasNewMatchOutcomes = Boolean(
      metrics.hasNewMatchOutcomes ||
      metrics.has_new_matches ||
      metrics.matchDay ||
      Number(metrics.newMatchesCount || metrics.matchesToday || 0) > 0
    );

    const isQuietWeekday = isWeekdayUtc(runDateUtc) && !hasNewMatchOutcomes;
    const latestMatchdayDate =
      metrics.latest_matchday_date ||
      metrics.last_match_date ||
      metrics.latestMatchdayDate ||
      (isQuietWeekday ? getMostRecentSundayUtc(runDateUtc) : runDateUtc);

    return {
      mode: isQuietWeekday ? "football_quiet_weekday_rotation" : "football_matchday_outcome",
      effective_data_date: isQuietWeekday ? latestMatchdayDate : runDateUtc,
      iso_week: getIsoWeekLabel(isQuietWeekday ? latestMatchdayDate : runDateUtc),
      month_key: String(isQuietWeekday ? latestMatchdayDate : runDateUtc).slice(0, 7),
      is_friday_rollover: false,
      weekend_carryover_from_friday: false,
      is_weekend: isWeekend,
      is_saturday: isSaturday,
      is_sunday: isSunday,
      has_new_match_outcomes: hasNewMatchOutcomes,
      is_quiet_weekday_rotation: isQuietWeekday
    };
  }

  // Governance Score & Policing Intel:
  // Mon-Fri: fresh daily data
  // Saturday: Weekly summary for the ISO week ending Friday
  // Sunday: Monthly cumulative summary through Friday
  const fridayDate = isSaturday
    ? shiftUtcDays(runDateUtc, -1)
    : isSunday
      ? shiftUtcDays(runDateUtc, -2)
      : runDateUtc;

  const rollups = (metrics && metrics.weekend_rollups) || {};
  const effectiveDate = isWeekend ? (metrics.effective_data_date || fridayDate) : runDateUtc;
  const isoWeek = metrics.iso_week || rollups.iso_week || getIsoWeekLabel(effectiveDate);
  const monthKey = metrics.month_key || rollups.month_key || String(effectiveDate).slice(0, 7);

  const mode = isSaturday
    ? "weekend_weekly_summary"
    : isSunday
      ? "weekend_monthly_cumulative"
      : isFriday
        ? "friday_rollover_anchor"
        : "weekday_active";

  return {
    mode,
    effective_data_date: effectiveDate,
    iso_week: isoWeek,
    month_key: monthKey,
    days_tracked_in_week: Number(rollups.days_tracked_in_week || 5),
    days_tracked_in_month: Number(rollups.days_tracked_in_month || 1),
    is_friday_rollover: isFriday,
    weekend_carryover_from_friday: isWeekend,
    is_weekend: isWeekend,
    is_saturday: isSaturday,
    is_sunday: isSunday,
    has_new_match_outcomes: false,
    is_quiet_weekday_rotation: false
  };
}

function evaluateCondition(cond, m) {
  if (!cond || typeof cond !== "object") return true;

  for (const [key, expected] of Object.entries(cond)) {
    if (key === "maxPositiveDelta_gte") {
      if (Number(m.maxPositiveDelta || 0) < Number(expected)) return false;
    } else if (key === "maxNegativeDelta_lte") {
      if (Number(m.maxNegativeDelta || 0) > Number(expected)) return false;
    } else if (key === "flatTopWatchCount_gte") {
      if (Number(m.flatTopWatchCount || 0) < Number(expected)) return false;
    } else if (key === "creepStreakDays_gte") {
      if (Number(m.creepStreakDays || 0) < Number(expected)) return false;
    } else if (key === "maxZoneClusterCount_gte") {
      if (Number(m.maxZoneClusterCount || 0) < Number(expected)) return false;
    } else if (key === "leaderStreakRuns_gte") {
      if (Number(m.leaderStreakRuns || 0) < Number(expected)) return false;
    } else if (key === "maxWeakPoints_gte") {
      if (Number(m.maxWeakPoints || 0) < Number(expected)) return false;
    } else if (key === "minWeakPoints_lte") {
      if (Number(m.minWeakPoints || 0) > Number(expected)) return false;
    } else {
      if (Boolean(m[key]) !== Boolean(expected)) return false;
    }
  }
  return true;
}

function getAngleRole(angle) {
  const numId = parseInt(String(angle.id || ""), 10);
  if (angle.role) return String(angle.role);
  if (numId === 23) return "friday_anchor";
  if (numId >= 26 && numId <= 28) return "saturday_weekly_summary";
  if (numId >= 29 && numId <= 31) return "sunday_monthly_cumulative";
  return "standard";
}

function isWeekendOnlyAngle(angle) {
  const numId = parseInt(String(angle.id || ""), 10);
  const role = getAngleRole(angle);
  const family = String(angle.family || "").toLowerCase();
  const hasWeekendDays = Array.isArray(angle.weekend_days) && angle.weekend_days.length > 0;
  return (
    (numId >= 26 && numId <= 31) ||
    role === "saturday_weekly_summary" ||
    role === "sunday_monthly_cumulative" ||
    role === "saturday_deep_dive" ||
    role === "sunday_synthesis" ||
    family === "weekend_and_quiet_cycle_synthesis" ||
    Boolean(angle.weekend_slot) ||
    hasWeekendDays
  );
}

function isAngleEligibleForContext(angle, vertical, cadence) {
  const numId = parseInt(String(angle.id || ""), 10);
  const role = getAngleRole(angle);

  if (vertical === "footballtally") {
    if (cadence.is_quiet_weekday_rotation) {
      if (angle.matchday_only === true || role === "matchday_only") return false;
      return true;
    }
    return true;
  }

  // Governance Score & Policing Intel
  if (numId === 23 || role === "friday_anchor") {
    return cadence.is_friday_rollover;
  }
  if (cadence.is_saturday) {
    return (numId >= 26 && numId <= 28) || angle.weekend_slot === "saturday";
  }
  if (cadence.is_sunday) {
    return (numId >= 29 && numId <= 31) || angle.weekend_slot === "sunday";
  }
  // Keep weekend-only angles (26-31 and weekend_and_quiet_cycle_synthesis) reserved for Saturday & Sunday
  if (isWeekendOnlyAngle(angle)) {
    return false;
  }
  return true;
}

function selectDailyAngle({ vertical, runDateUtc, anglesPath, metricsPath, historyPath, contractPath }) {
  const contract = loadJson(contractPath, { domain: "https://www.diplomantimes.com/" });
  const anglesDoc = loadJson(anglesPath, { angles: [] });
  const allAngles = Array.isArray(anglesDoc.angles) ? anglesDoc.angles : [];
  const metrics = loadJson(metricsPath, {});
  const historyDoc = loadJson(historyPath, { entries: [] });
  const historyEntries = Array.isArray(historyDoc.entries) ? historyDoc.entries : [];

  const cadence = resolveCadenceContext(vertical, runDateUtc, metrics);
  const priorEntries = historyEntries.filter(
    (e) => !(e.run_date_utc === runDateUtc && e.vertical === vertical)
  );

  // Cooldowns: 25-run ID cooldown for weekday pool; 2-weekend cooldown for dedicated Sat/Sun 3-angle pools
  const isDedicatedWeekendBucket = vertical !== "footballtally" && cadence.is_weekend;
  const recentIds = new Set(
    (isDedicatedWeekendBucket ? priorEntries.slice(-14) : priorEntries.slice(-25)).map((e) =>
      String(e.angle_id)
    )
  );
  const recentFamilies = new Set(priorEntries.slice(-2).map((e) => e.family).filter(Boolean));
  const lastEntry = priorEntries.length ? priorEntries[priorEntries.length - 1] : null;
  const lastOpeningClass = lastEntry ? lastEntry.opening_class : null;

  const blockedFamilies = new Set(recentFamilies);
  if (vertical === "footballtally" && cadence.is_quiet_weekday_rotation) {
    priorEntries.slice(-3).forEach((e) => {
      if (e.family) blockedFamilies.add(e.family);
    });
  }

  const baseVerticalAngles = allAngles.filter((a) => {
    const hasSyntax = a.syntax && typeof a.syntax === "object" && Boolean(a.syntax[vertical]);
    const hasVerticalArray = Array.isArray(a.verticals) && a.verticals.includes(vertical);
    return hasSyntax || hasVerticalArray;
  });

  if (baseVerticalAngles.length === 0) {
    throw new Error(`No angles configured for vertical "${vertical}" in ${anglesPath}`);
  }

  let eligibleForVertical = baseVerticalAngles.filter((a) =>
    isAngleEligibleForContext(a, vertical, cadence)
  );
  if (eligibleForVertical.length === 0) {
    eligibleForVertical = baseVerticalAngles.filter((a) => {
      const numId = parseInt(String(a.id || ""), 10);
      if (numId === 23 && !cadence.is_friday_rollover) return false;
      if (vertical !== "footballtally" && !cadence.is_weekend && isWeekendOnlyAngle(a)) return false;
      return true;
    });
  }
  if (eligibleForVertical.length === 0) {
    eligibleForVertical = baseVerticalAngles;
  }

  let chosen = null;

  // On Fridays for Governance/Policing, anchor on angle 23 if present
  if (vertical !== "footballtally" && cadence.is_friday_rollover) {
    chosen = eligibleForVertical.find((a) => String(a.id) === "23") || null;
  }

  if (!chosen) {
    const tiers = isDedicatedWeekendBucket
      ? [
          // For Saturday (26-28) and Sunday (29-31), ignore strict weekday boolean conditions so weekly/monthly rollups always select cleanly
          (a) => !recentIds.has(String(a.id)) && (!lastOpeningClass || a.opening_class !== lastOpeningClass),
          (a) => !recentIds.has(String(a.id)),
          (a) => {
            const lastSameDow = priorEntries
              .filter((e) => String(e.cadence_mode || "") === cadence.mode)
              .slice(-2)
              .map((e) => String(e.angle_id));
            return !lastSameDow.includes(String(a.id));
          },
          () => true
        ]
      : [
          (a) =>
            !recentIds.has(String(a.id)) &&
            (!a.family || !blockedFamilies.has(a.family)) &&
            (!lastOpeningClass || a.opening_class !== lastOpeningClass) &&
            evaluateCondition(a.condition, metrics),
          (a) =>
            !recentIds.has(String(a.id)) &&
            (!a.family || !blockedFamilies.has(a.family)) &&
            evaluateCondition(a.condition, metrics),
          (a) =>
            !recentIds.has(String(a.id)) &&
            evaluateCondition(a.condition, metrics),
          (a) => !recentIds.has(String(a.id)),
          (a) => {
            const last7 = new Set(priorEntries.slice(-7).map((e) => String(e.angle_id)));
            return !last7.has(String(a.id));
          },
          () => true
        ];

    let candidates = [];
    for (const pred of tiers) {
      candidates = eligibleForVertical.filter(pred);
      if (candidates.length > 0) break;
    }

    const seedStr = `${runDateUtc}:${cadence.effective_data_date}:${vertical}:${priorEntries.length}`;
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    chosen = candidates[hash % candidates.length];
  }

  const resolvedSkeleton =
    (chosen.syntax && chosen.syntax[vertical]) || chosen.headline_skeleton || "";

  const selection = {
    schema_version: "2.1.0",
    angle_bank_size: 31,
    run_date_utc: runDateUtc,
    effective_data_date: cadence.effective_data_date,
    iso_week: cadence.iso_week || null,
    month_key: cadence.month_key || null,
    cadence_mode: cadence.mode,
    vertical,
    domain: contract.domain || "https://www.diplomantimes.com/",
    is_friday_rollover: cadence.is_friday_rollover,
    weekend_carryover_from_friday: cadence.weekend_carryover_from_friday,
    is_weekend: cadence.is_weekend,
    is_saturday: cadence.is_saturday,
    is_sunday: cadence.is_sunday,
    has_new_match_outcomes: cadence.has_new_match_outcomes,
    is_quiet_weekday_rotation: cadence.is_quiet_weekday_rotation,
    weekend_summary_context: {
      summary_type: cadence.is_saturday
        ? "weekly_ending_friday"
        : cadence.is_sunday
          ? "monthly_cumulative_mtd"
          : "none",
      iso_week: cadence.iso_week || null,
      week_ending_friday: cadence.is_weekend ? cadence.effective_data_date : null,
      days_tracked_in_week: cadence.days_tracked_in_week || null,
      month_key: cadence.month_key || null,
      days_tracked_in_month: cadence.days_tracked_in_month || null
    },
    selected_angle_id: String(chosen.id),
    angle_name: chosen.name || "",
    family: chosen.family || "general",
    role: getAngleRole(chosen),
    opening_class: chosen.opening_class || "entity_first",
    headline_skeleton: resolvedSkeleton,
    lede_rule: chosen.lede_rule || "",
    weak_points_context: {
      has_divergence: Boolean(metrics.hasWeakPointsDivergence),
      top_club: metrics.top_weak_points_club || null,
      max_weak_points: Number(metrics.maxWeakPoints || 0),
      lowest_club: metrics.lowest_weak_points_club || null,
      min_weak_points: Number(metrics.minWeakPoints || 0)
    },
    excluded_recent_ids: Array.from(recentIds),
    excluded_recent_families: Array.from(blockedFamilies)
  };

  const nextEntries = priorEntries
    .concat({
      run_date_utc: runDateUtc,
      effective_data_date: cadence.effective_data_date,
      cadence_mode: cadence.mode,
      iso_week: cadence.iso_week || null,
      vertical,
      angle_id: String(chosen.id),
      angle_name: chosen.name || "",
      family: chosen.family || "general",
      opening_class: chosen.opening_class || "entity_first"
    })
    .slice(-45);

  return {
    selection,
    updatedHistory: {
      schema_version: "2.1.0",
      vertical,
      entries: nextEntries
    }
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (flag, def = "") => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
  };

  try {
    const vertical = getArg("--vertical", "governancescore");
    const runDateUtc = getArg("--date", new Date().toISOString().slice(0, 10));
    const defaultAnglesFile = fs.existsSync(path.join("config", "angles-31-master.json"))
      ? path.join("config", "angles-31-master.json")
      : path.join("config", "angles-25-master.json");
    const anglesPath = getArg("--angles", defaultAnglesFile);
    const metricsPath = getArg("--metrics", path.join("state", vertical, "daily_metrics_summary.json"));
    const historyPath = getArg("--history", path.join("state", vertical, "angle_history.json"));
    const outPath = getArg("--out", path.join("state", vertical, "latest_selection.json"));
    const contractPath = resolveContractPath(vertical, getArg("--contract", ""));

    const { selection, updatedHistory } = selectDailyAngle({
      vertical,
      runDateUtc,
      anglesPath,
      metricsPath,
      historyPath,
      contractPath
    });

    saveJson(outPath, selection);
    saveJson(historyPath, updatedHistory);

    console.log(JSON.stringify(selection, null, 2));
  } catch (err) {
    console.error(JSON.stringify({ status: "ERROR", message: err.message }, null, 2));
    process.exit(1);
  }
}

module.exports = { selectDailyAngle, resolveCadenceContext };
