/**
 * governanceAdapters.js
 * Standalone non-breaking adapters for Diploman Times Governance Intelligence.
 * Converts any canonical `globalGovernanceIntel` daily object into legacy
 * Structure B1 (analytical), Structure B2 (editorial), and Structure B3 (advisory) formats.
 */

const DEFAULT_DORMANT_HEADLINE =
  "Routine Administrative Cycle: No Strategic Sub-National Executive Signals Recorded";

const DEFAULT_DORMANT_MATRIX = {
  headline: DEFAULT_DORMANT_HEADLINE,
  whatHappened:
    "No verified executive-government action meeting Diploman Times editorial criteria was recorded for the jurisdiction during the active reporting window.",
  whyItMatters:
    "Routine administrative continuity provides institutional stability even when no major executive policy intervention or strategic programme is announced."
};

const DEFAULT_DORMANT_INTENT =
  "Maintenance of routine civil service cycles and baseline executive bureaucracy.";

/**
 * Strips trailing " State" from a jurisdiction name for B2/B3 compatibility.
 * @param {string} name
 * @returns {string}
 */
const toShortStateName = (name = "") => name.replace(/ State$/, "");

/**
 * Validates that a harmonized governance intel object has the required structure.
 * @param {object} intel
 */
const assertValidIntel = (intel) => {
  if (!intel || !Array.isArray(intel.jurisdictions) || !intel.date) {
    throw new Error(
      "Invalid governance intel object: expected { date, jurisdictions[] }."
    );
  }
};

/**
 * Adapter B1 — Global Code Analytical Records Array (37 jurisdictions)
 * @param {object} intel - Canonical globalGovernanceIntel daily object
 * @returns {Array<object>}
 */
export const toStructureB1 = (intel) => {
  assertValidIntel(intel);

  return intel.jurisdictions.map((j) => ({
    dayNumber: intel.dayNumber,
    isoWeek: intel.isoWeek,
    stateKey: j.stateKey,
    stateName: j.stateName,
    displayDate: intel.displayDate,
    headline: j.headline || DEFAULT_DORMANT_HEADLINE,
    psi: j.psi,
    intensity: j.intensity,
    momentum: j.psiMomentum,
    impactMatrix: j.impactMatrix || DEFAULT_DORMANT_MATRIX,
    intent: j.intent || DEFAULT_DORMANT_INTENT
  }));
};

/**
 * Adapter B2 — Headlines Editorial Data Record (active jurisdictions only)
 * @param {object} intel - Canonical globalGovernanceIntel daily object
 * @returns {object}
 */
export const toStructureB2 = (intel) => {
  assertValidIntel(intel);

  const [, mm, dd] = intel.date.split("-");

  return {
    [mm]: {
      [dd]: {
        date: intel.date,
        isoWeek: intel.isoWeek,
        formattedDate: intel.formattedDate,
        metadata: intel.metadata,
        reportTitles: intel.reportTitles,
        macroAnalysis: intel.macroAnalysis,
        corridorGroups: intel.corridorGroups,
        jurisdictions: intel.jurisdictions
          .filter((j) => j.isActive)
          .map((j) => ({
            state: toShortStateName(j.stateName),
            governor: j.governor,
            metrics: {
              psiScore: j.psi,
              psiSignalLevel: j.psiSignalLevel,
              psiMomentum: j.psiMomentum,
              sisScore: j.sis,
              sisStatus: j.sisStatus,
              alphaProfile: j.alphaProfile,
              investmentDecision: j.investmentDecision
            },
            headline: j.headline,
            impactVector: j.impactVector,
            policyBreakdown: j.policyBreakdown,
            securityAnalysis: j.securityAnalysis
          }))
      }
    }
  };
};

/**
 * Adapter B3 — State Advisory Data Records Array (37 jurisdictions, normalized)
 * @param {object} intel - Canonical globalGovernanceIntel daily object
 * @returns {Array<object>}
 */
export const toStructureB3 = (intel) => {
  assertValidIntel(intel);

  return intel.jurisdictions.map((j) => ({
    dayNumber: intel.dayNumber,
    isoWeek: intel.isoWeek,
    stateName: toShortStateName(j.stateName),
    zone: j.zone,
    psi: j.psi,
    sis: j.sis,
    focus: j.focus,
    dailyBrief: j.dailyBrief,
    psiSignalLevel: j.psiSignalLevel,
    psiMomentum: j.psiMomentum,
    sisStatus: j.sisStatus,
    alphaProfile: j.alphaProfile,
    investmentDecision: j.investmentDecision
  }));
};

/**
 * Convenience helper to derive all three legacy structures in a single call.
 * @param {object} intel - Canonical globalGovernanceIntel daily object
 * @returns {{ b1: Array<object>, b2: object, b3: Array<object> }}
 */
export const toAllLegacyStructures = (intel) => ({
  b1: toStructureB1(intel),
  b2: toStructureB2(intel),
  b3: toStructureB3(intel)
});
