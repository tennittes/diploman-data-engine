/**
 * Diploman Times Capital & Expenditure Engine V2.0 (COFOG Standardized)
 * 37-Jurisdiction Distinct Editorial Angle & Prose-Dominant Blogger Publisher
 * Includes responsive Governor featured image header and dynamic <!--more--> jump break
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const BUDGET_FILE = path.join(ROOT_DIR, 'budget-analysis.json');
const GOVERNORS_FILE = path.join(ROOT_DIR, 'governors-registry.json');
const QUEUE_FILE = path.join(ROOT_DIR, 'budget-news-queue.json');
const TERMINAL_BASE_URL = 'https://governancescore.diplomantimes.com/p/periodic-budget-analysis.html';

const ALL_COFOG_SECTORS = [
  'General Public Services',
  'Defense',
  'Public Order & Safety',
  'Economic Affairs',
  'Environmental Protection',
  'Housing & Community Amenities',
  'Health',
  'Recreation, Culture & Religion',
  'Education',
  'Social Protection'
];

const VALID_RELEASE_TYPES = ['Annual Budget', 'Supplementary Budget'];

const SECTOR_COLORS = {
  'General Public Services': '#193731',
  'Defense': '#475569',
  'Public Order & Safety': '#b91c1c',
  'Economic Affairs': '#0284c7',
  'Environmental Protection': '#059669',
  'Housing & Community Amenities': '#7c3aed',
  'Health': '#db2777',
  'Recreation, Culture & Religion': '#d97706',
  'Education': '#16a34a',
  'Social Protection': '#ea580c'
};

/**
 * 37 Distinct Editorial Angle Profiles (36 States + FCT Abuja)
 * Ensures every jurisdiction has a unique headline framing, analytical lens,
 * narrative section order, and subnational economic context.
 */
const JURISDICTION_ANGLES = {
  'abia': {
    lens: 'Industrial & Commercial Renewal Audit',
    context: 'anchoring Aba manufacturing clusters, urban road rehabilitation, and enterprise productivity across Abia State',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Industrial Infrastructure & Capital Weighting',
      projects: 'Priority Urban & Economic Works Execution',
      social: 'Human Capital & Social-Sector Balance',
      table: 'UN COFOG Statutory Division Breakdown'
    }
  },
  'adamawa': {
    lens: 'Upper Benue Agro-Infrastructure & Social Recovery Brief',
    context: 'balancing rural transport corridors, agricultural value chains, and public service restoration across Adamawa State',
    order: ['social', 'macro', 'projects', 'table'],
    headings: {
      macro: 'Capital Envelope & Sectoral Allocation Strategy',
      projects: 'Flagship Ministerial Approvals & Delivery Targets',
      social: 'Education, Healthcare & Social Protection Footprint',
      table: 'Standardized UN COFOG Expenditure Schedule'
    }
  },
  'akwa ibom': {
    lens: 'Maritime, Aviation & Coastal Capital Audit',
    context: 'sustaining coastal infrastructure, aviation logistics, and social welfare investments across Akwa Ibom State',
    order: ['macro', 'social', 'projects', 'table'],
    headings: {
      macro: 'Coastal Capital Architecture & Fiscal Priorities',
      projects: 'Approved Capital Projects & Execution Multipliers',
      social: 'Social Investment & Human Development Parity',
      table: 'UN COFOG Functional Classification Matrix'
    }
  },
  'anambra': {
    lens: 'Commerce, Urbanization & Enterprise Infrastructure Brief',
    context: 'reinforcing commercial transit hubs, industrial power reliability, and urban renewal across Anambra State',
    order: ['projects', 'macro', 'social', 'table'],
    headings: {
      macro: 'Macro Fiscal Distribution & Sectoral Concentration',
      projects: 'Key Capital Commitments & Output Benchmarks',
      social: 'Social Infrastructure & Workforce Development',
      table: 'Complete UN COFOG Sectoral Distribution'
    }
  },
  'bauchi': {
    lens: 'Northeast Trunk Corridor & Social Services Audit',
    context: 'expanding inter-local government road links, primary healthcare access, and basic education across Bauchi State',
    order: ['social', 'projects', 'macro', 'table'],
    headings: {
      macro: 'Statutory Capital Pool & Sectoral Weighting',
      projects: 'Priority Development Initiatives & Scope',
      social: 'Social Sector Allocations & Community Impact',
      table: 'UN COFOG Level-1 Fiscal Ledger'
    }
  },
  'bayelsa': {
    lens: 'Riverine Infrastructure & Delta Resilience Audit',
    context: 'addressing marine transport connectivity, flood-resilient civil works, and public institutions across Bayelsa State',
    order: ['macro', 'projects', 'table', 'social'],
    headings: {
      macro: 'Riverine Capital Allocation & Fiscal Structure',
      projects: 'Major Civil Works & Institutional Approvals',
      social: 'Healthcare, Education & Delta Welfare Metrics',
      table: 'Standardized COFOG Expenditure Table'
    }
  },
  'benue': {
    lens: 'Middle Belt Agro-Processing & Rural Access Brief',
    context: 'strengthening agricultural corridors, rural feeder roads, and social stabilization across Benue State',
    order: ['projects', 'social', 'macro', 'table'],
    headings: {
      macro: 'Aggregate Capital Pool & Functional Split',
      projects: 'Agrarian & Infrastructure Line-Item Audit',
      social: 'Human Capital & Social Protection Weighting',
      table: 'UN COFOG Functional Allocation Summary'
    }
  },
  'borno': {
    lens: 'Post-Conflict Reconstruction & Stabilization Audit',
    context: 'accelerating resettlement infrastructure, public order, and essential social services across Borno State',
    order: ['social', 'macro', 'table', 'projects'],
    headings: {
      macro: 'Reconstruction Fiscal Envelope & Priorities',
      projects: 'Approved Capital Line Items & Field Scope',
      social: 'Social Protection, Health & Education Recovery',
      table: 'COFOG Standardized Sectoral Schedule'
    }
  },
  'cross river': {
    lens: 'Coastal Corridor, Electrification & Agro-Enterprise Audit',
    context: 'connecting statewide trunk roads, power grid expansion, healthcare modernization, and agribusiness credit across Cross River State',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Capital Concentration & Infrastructure Orientation',
      projects: 'Flagship Ministerial Approvals & Execution Multipliers',
      social: 'Social-Sector Parity: Health, Education & Welfare',
      table: 'UN COFOG Functional Allocation Ledger'
    }
  },
  'delta': {
    lens: 'Delta Industrial Corridor & Urban Renewal Audit',
    context: 'coordinating riverine and upland road networks, technical education, and healthcare delivery across Delta State',
    order: ['projects', 'macro', 'table', 'social'],
    headings: {
      macro: 'Fiscal Architecture & Capital Allocation Mix',
      projects: 'Priority Ministerial Projects & Physical Benchmarks',
      social: 'Social Services & Community Amenities Footprint',
      table: 'UN COFOG Division Breakdown'
    }
  },
  'ebonyi': {
    lens: 'Agro-Industrial & Civil Infrastructure Expansion Brief',
    context: 'consolidating concrete road networks, industrial clusters, and human capital development across Ebonyi State',
    order: ['macro', 'social', 'table', 'projects'],
    headings: {
      macro: 'Statutory Capital Pool & Sectoral Focus',
      projects: 'Approved Capital Projects & Delivery Ratios',
      social: 'Education, Health & Social Welfare Share',
      table: 'Standardized UN COFOG Fiscal Table'
    }
  },
  'edo': {
    lens: 'Benin Basin Logistics, Tech & Institutional Audit',
    context: 'modernizing transit corridors, institutional governance, and social infrastructure across Edo State',
    order: ['social', 'projects', 'table', 'macro'],
    headings: {
      macro: 'Macro Expenditure Balance & Capital Strategy',
      projects: 'Key Approved Initiatives & Execution Metrics',
      social: 'Human Capital & Institutional Investment Profile',
      table: 'COFOG Level-1 Functional Distribution'
    }
  },
  'ekiti': {
    lens: 'Knowledge Economy & Rural Connectivity Audit',
    context: 'aligning educational institutions, healthcare facilities, and intra-state road corridors across Ekiti State',
    order: ['social', 'macro', 'projects', 'table'],
    headings: {
      macro: 'Fiscal Priorities & Capital Pool Composition',
      projects: 'Line-Item Approvals & Projected Outputs',
      social: 'Knowledge Sector & Healthcare Allocation Analysis',
      table: 'UN COFOG Standardized Allocation Schedule'
    }
  },
  'enugu': {
    lens: 'Coal City Urban Modernization & Transport Brief',
    context: 'scaling urban transit infrastructure, smart public services, and social sector investments across Enugu State',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Urban & Economic Capital Weighting',
      projects: 'Flagship Capital Approvals & Multipliers',
      social: 'Social Sector Share & Public Service Delivery',
      table: 'UN COFOG Functional Breakdown'
    }
  },
  'gombe': {
    lens: 'Northeast Commercial Hub & Industrial Park Audit',
    context: 'driving regional trade connectivity, industrial water/power utilities, and social services across Gombe State',
    order: ['projects', 'macro', 'social', 'table'],
    headings: {
      macro: 'Capital Pool Structure & Functional Priorities',
      projects: 'Priority Infrastructure & Utility Approvals',
      social: 'Education, Health & Social Protection Balance',
      table: 'COFOG Standardized Expenditure Table'
    }
  },
  'imo': {
    lens: 'Heartland Urban Infrastructure & Enterprise Audit',
    context: 'upgrading arterial roads, digital governance, and social amenities across Imo State',
    order: ['macro', 'table', 'projects', 'social'],
    headings: {
      macro: 'Fiscal Envelope & Core Sectoral Drivers',
      projects: 'Approved Ministerial Projects & Output Benchmarks',
      social: 'Social Infrastructure & Human Capital Footprint',
      table: 'UN COFOG Division Allocation Matrix'
    }
  },
  'jigawa': {
    lens: 'Sahelian Irrigation, Agro-Value & Rural Access Audit',
    context: 'expanding agricultural productivity, rural road networks, and basic social services across Jigawa State',
    order: ['projects', 'social', 'table', 'macro'],
    headings: {
      macro: 'Statutory Capital Pool & Sectoral Balance',
      projects: 'Agrarian & Infrastructure Line Items Audited',
      social: 'Rural Education, Health & Welfare Weighting',
      table: 'Standardized UN COFOG Fiscal Schedule'
    }
  },
  'kaduna': {
    lens: 'Northwest Industrial, Rail & Human Capital Audit',
    context: 'integrating urban renewal, industrial competitiveness, and social sector investments across Kaduna State',
    order: ['social', 'macro', 'projects', 'table'],
    headings: {
      macro: 'Capital Architecture & Sectoral Concentration',
      projects: 'Key Approved Initiatives & Execution Capacity',
      social: 'Human Capital & Social Protection Commitment',
      table: 'UN COFOG Level-1 Distribution'
    }
  },
  'kano': {
    lens: 'Sahelian Trade, Water & Metropolitan Infrastructure Audit',
    context: 'supporting high-density metropolitan utilities, commercial corridors, and mass education across Kano State',
    order: ['macro', 'social', 'projects', 'table'],
    headings: {
      macro: 'Metropolitan Capital Scale & Sectoral Split',
      projects: 'Flagship Public Works & Utility Approvals',
      social: 'Mass Education, Healthcare & Social Welfare Share',
      table: 'UN COFOG Functional Ledger'
    }
  },
  'katsina': {
    lens: 'Frontier Infrastructure, Oncology & Transit Audit',
    context: 'balancing specialized healthcare facilities, urban erosion-control roads, and clean intra-city transit across Katsina State',
    order: ['projects', 'macro', 'social', 'table'],
    headings: {
      macro: 'Capital Pool Allocation & Sectoral Orientation',
      projects: 'Priority Healthcare & Transit Line Items',
      social: 'Social Protection & Community Amenities Footprint',
      table: 'Standardized UN COFOG Expenditure Table'
    }
  },
  'kebbi': {
    lens: 'Rice Basin Agro-Logistics & Riverine Corridor Audit',
    context: 'reinforcing agricultural transport arteries, irrigation support, and public service delivery across Kebbi State',
    order: ['projects', 'macro', 'table', 'social'],
    headings: {
      macro: 'Fiscal Envelope & Functional Allocation Mix',
      projects: 'Approved Capital Projects & Delivery Multipliers',
      social: 'Healthcare, Education & Social Welfare Share',
      table: 'UN COFOG Sectoral Breakdown'
    }
  },
  'kogi': {
    lens: 'Confluence Transit Corridor & Industrial Infrastructure Brief',
    context: 'leveraging central transport junctions, institutional upgrades, and community amenities across Kogi State',
    order: ['macro', 'projects', 'table', 'social'],
    headings: {
      macro: 'Confluence Fiscal Priorities & Capital Weighting',
      projects: 'Key Capital Approvals & Field Benchmarks',
      social: 'Social Sector & Community Development Share',
      table: 'COFOG Standardized Allocation Table'
    }
  },
  'kwara': {
    lens: 'North-Central Agro-Enterprise & Institutional Audit',
    context: 'aligning urban infrastructure, enterprise hubs, and public education/healthcare delivery across Kwara State',
    order: ['social', 'projects', 'macro', 'table'],
    headings: {
      macro: 'Capital Pool Composition & Sectoral Priorities',
      projects: 'Approved Ministerial Projects & Output Metrics',
      social: 'Social Investment & Institutional Modernization',
      table: 'UN COFOG Functional Division Table'
    }
  },
  'lagos': {
    lens: 'Commercial Megacity, Rail & Coastal Infrastructure Audit',
    context: 'scaling multimodal mass transit, coastal resilience, healthcare capacity, and urban utilities across Lagos State',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Megacity Capital Architecture & Functional Split',
      projects: 'Flagship Transit, Utility & Civic Line Items',
      social: 'Public Health, Education & Social Safety Net',
      table: 'UN COFOG Level-1 Fiscal Schedule'
    }
  },
  'nasarawa': {
    lens: 'Capital-Adjacent Industrial & Solid Minerals Corridor Audit',
    context: 'accommodating rapid metropolitan spillover, industrial parks, and social services across Nasarawa State',
    order: ['projects', 'social', 'macro', 'table'],
    headings: {
      macro: 'Growth-Corridor Capital Pool & Sectoral Share',
      projects: 'Priority Infrastructure & Economic Approvals',
      social: 'Education, Health & Community Amenities Balance',
      table: 'Standardized UN COFOG Breakdown'
    }
  },
  'niger': {
    lens: 'Hydropower, Agro-Zone & Trunk Highway Audit',
    context: 'connecting extensive landmass road corridors, agricultural zones, and social infrastructure across Niger State',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Landmass Infrastructure & Capital Weighting',
      projects: 'Approved Trunk Road & Sectoral Line Items',
      social: 'Social Services & Rural Welfare Allocation',
      table: 'UN COFOG Functional Distribution'
    }
  },
  'ogun': {
    lens: 'Industrial Manufacturing Belt & Logistics Corridor Audit',
    context: 'supporting industrial estates, interstate logistics arteries, and workforce services across Ogun State',
    order: ['projects', 'macro', 'social', 'table'],
    headings: {
      macro: 'Industrial Corridor Fiscal Structure',
      projects: 'Major Capital Approvals & Execution Multipliers',
      social: 'Healthcare, Education & Social Welfare Share',
      table: 'COFOG Standardized Fiscal Ledger'
    }
  },
  'ondo': {
    lens: 'Sunshine Coastal, Agro-Processing & Social Infrastructure Brief',
    context: 'balancing coastal and upland road networks, healthcare upgrades, and public education across Ondo State',
    order: ['social', 'macro', 'table', 'projects'],
    headings: {
      macro: 'Capital Envelope & Sectoral Allocation Strategy',
      projects: 'Itemized Capital Approvals & Scope',
      social: 'Human Capital & Social Protection Weighting',
      table: 'UN COFOG Functional Breakdown'
    }
  },
  'osun': {
    lens: 'Civic Infrastructure, Education & Enterprise Audit',
    context: 'coordinating intra-city road upgrades, public school modernization, and local enterprise support across Osun State',
    order: ['social', 'projects', 'macro', 'table'],
    headings: {
      macro: 'Statutory Capital Pool & Functional Balance',
      projects: 'Key Approved Initiatives & Delivery Ratios',
      social: 'Education, Health & Social Welfare Footprint',
      table: 'Standardized UN COFOG Schedule'
    }
  },
  'oyo': {
    lens: 'Pacesetter Agro-Logistics & Metropolitan Renewal Audit',
    context: 'connecting Ibadan metropolitan transit, regional agribusiness hubs, and social services across Oyo State',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Regional Capital Allocation & Sectoral Drivers',
      projects: 'Flagship Infrastructure & Economic Approvals',
      social: 'Social Sector Parity & Public Service Investment',
      table: 'UN COFOG Level-1 Expenditure Table'
    }
  },
  'plateau': {
    lens: 'Highland Agro-Tourism, Infrastructure & Social Audit',
    context: 'rebuilding arterial roads, agricultural value chains, and public institutions across Plateau State',
    order: ['projects', 'macro', 'social', 'table'],
    headings: {
      macro: 'Fiscal Priorities & Capital Pool Breakdown',
      projects: 'Priority Ministerial Line Items & Multipliers',
      social: 'Healthcare, Education & Community Stabilization',
      table: 'COFOG Standardized Allocation Matrix'
    }
  },
  'rivers': {
    lens: 'Hydrocarbon Hub, Ring-Road & Maritime Infrastructure Audit',
    context: 'executing major ring-road corridors, shore protection, and public health/education investments across Rivers State',
    order: ['macro', 'projects', 'table', 'social'],
    headings: {
      macro: 'Capital Scale & Economic Infrastructure Dominance',
      projects: 'Approved Civil Works & Institutional Line Items',
      social: 'Social Sector & Community Amenities Share',
      table: 'UN COFOG Functional Allocation Table'
    }
  },
  'sokoto': {
    lens: 'Northwest Agro-Pastoral, Water & Human Capital Audit',
    context: 'advancing water infrastructure, rural connectivity, and education/healthcare access across Sokoto State',
    order: ['social', 'macro', 'projects', 'table'],
    headings: {
      macro: 'Statutory Capital Pool & Sectoral Weighting',
      projects: 'Approved Capital Initiatives & Delivery Benchmarks',
      social: 'Education, Health & Social Protection Commitment',
      table: 'Standardized UN COFOG Fiscal Table'
    }
  },
  'taraba': {
    lens: 'Mambilla-Benue Agro-Corridor & Infrastructure Brief',
    context: 'opening rural transport corridors, energy/water access, and basic social services across Taraba State',
    order: ['projects', 'social', 'macro', 'table'],
    headings: {
      macro: 'Fiscal Structure & Capital Allocation Mix',
      projects: 'Key Infrastructure & Sectoral Line Items',
      social: 'Human Capital & Social Welfare Footprint',
      table: 'UN COFOG Functional Distribution'
    }
  },
  'yobe': {
    lens: 'Sahelian Resilience, Healthcare & Rural Access Audit',
    context: 'consolidating post-recovery road networks, healthcare facilities, and educational access across Yobe State',
    order: ['social', 'projects', 'table', 'macro'],
    headings: {
      macro: 'Capital Pool Structure & Functional Priorities',
      projects: 'Approved Ministerial Projects & Output Ratios',
      social: 'Social Sector & Community Resilience Weighting',
      table: 'COFOG Standardized Expenditure Schedule'
    }
  },
  'zamfara': {
    lens: 'Agrarian Corridor, Public Order & Social Services Audit',
    context: 'stabilizing rural infrastructure, public safety operations, and essential social services across Zamfara State',
    order: ['macro', 'social', 'table', 'projects'],
    headings: {
      macro: 'Fiscal Envelope & Core Sectoral Allocations',
      projects: 'Priority Capital Approvals & Field Scope',
      social: 'Health, Education & Social Protection Share',
      table: 'UN COFOG Level-1 Fiscal Breakdown'
    }
  },
  'fct abuja': {
    lens: 'Federal Capital Urban Infrastructure & Municipal Audit',
    context: 'scaling metropolitan expressways, satellite town utilities, public transit, and municipal services across FCT Abuja',
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Federal Capital Infrastructure & Functional Split',
      projects: 'Flagship Expressway, Utility & Civic Approvals',
      social: 'Municipal Health, Education & Social Welfare',
      table: 'UN COFOG Standardized Allocation Ledger'
    }
  }
};

function normalizeSlug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+state$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getJurisdictionAngle(jurisdiction) {
  const cleanKey = String(jurisdiction || '')
    .toLowerCase()
    .replace(/\s+state$/i, '')
    .trim();

  return JURISDICTION_ANGLES[cleanKey] || {
    lens: 'Subnational COFOG Fiscal & Capital Audit',
    context: `aligning capital infrastructure and public service delivery across ${jurisdiction}`,
    order: ['macro', 'projects', 'social', 'table'],
    headings: {
      macro: 'Macro Capital Distribution & Sectoral Weighting',
      projects: 'Approved Capital Line Items & Execution Multipliers',
      social: 'Social-Sector & Governance Expenditure Analysis',
      table: 'Standardized UN COFOG Functional Schedule'
    }
  };
}

function buildCompositeKey(entry) {
  const jur = normalizeSlug(entry.jurisdiction);
  const type = normalizeSlug(entry.releaseType);
  const date = String(entry.releaseDate).trim();
  return `${jur}_${type}_${date}`;
}

function resolveGovernorRecord(jurisdiction, governorsRegistry) {
  if (!governorsRegistry || typeof governorsRegistry !== 'object') return null;

  const cleanTarget = String(jurisdiction || '')
    .replace(/\s+state$/i, '')
    .trim()
    .toLowerCase();

  const matchedKey = Object.keys(governorsRegistry).find(
    (key) => key.trim().toLowerCase() === cleanTarget
  );

  return matchedKey ? governorsRegistry[matchedKey] : null;
}

function validateV2Schema(entry, index) {
  const label = entry && entry.jurisdiction ? entry.jurisdiction : `Entry #${index}`;

  if (!entry || typeof entry !== 'object') {
    throw new Error(`${label}: Invalid object.`);
  }
  if (!entry.jurisdiction || typeof entry.jurisdiction !== 'string') {
    throw new Error(`${label}: Missing required "jurisdiction" string.`);
  }
  if (!VALID_RELEASE_TYPES.includes(entry.releaseType)) {
    throw new Error(`${label}: "releaseType" must strictly be "Annual Budget" or "Supplementary Budget".`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entry.releaseDate || ''))) {
    throw new Error(`${label}: "releaseDate" must follow ISO format "YYYY-MM-DD".`);
  }
  if (typeof entry.totalCapitalPool !== 'number' || entry.totalCapitalPool <= 0) {
    throw new Error(`${label}: "totalCapitalPool" must be a positive raw Naira number.`);
  }
  if (!entry.macroSectorBreakdown || typeof entry.macroSectorBreakdown !== 'object') {
    throw new Error(`${label}: Missing "macroSectorBreakdown" object.`);
  }

  const sectorSum = ALL_COFOG_SECTORS.reduce((acc, sector) => {
    const val = Number(entry.macroSectorBreakdown[sector]);
    if (Number.isNaN(val) || val < 0) {
      throw new Error(`${label}: Invalid percentage for COFOG sector "${sector}".`);
    }
    return acc + val;
  }, 0);

  if (Math.round(sectorSum) !== 100) {
    throw new Error(`${label}: "macroSectorBreakdown" must total exactly 100% (currently ${sectorSum}%).`);
  }

  if (!Array.isArray(entry.lineItems) || entry.lineItems.length === 0) {
    throw new Error(`${label}: "lineItems" must contain at least 1 initiative.`);
  }
}

function formatNairaShort(amount) {
  const num = Number(amount) || 0;
  if (num >= 1e12) return `₦${(num / 1e12).toFixed(2)} Trillion`;
  if (num >= 1e9) return `₦${(num / 1e9).toFixed(2)} Billion`;
  if (num >= 1e6) return `₦${(num / 1e6).toFixed(2)} Million`;
  return `₦${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatNairaFull(amount) {
  const num = Number(amount) || 0;
  return `₦${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"');
}

async function getBloggerAccessToken() {
  const { BLOGGER_CLIENT_ID, BLOGGER_CLIENT_SECRET, BLOGGER_REFRESH_TOKEN } = process.env;
  if (!BLOGGER_CLIENT_ID || !BLOGGER_CLIENT_SECRET || !BLOGGER_REFRESH_TOKEN) {
    throw new Error('Missing Blogger OAuth credentials in environment variables.');
  }

  const params = new URLSearchParams({
    client_id: BLOGGER_CLIENT_ID,
    client_secret: BLOGGER_CLIENT_SECRET,
    refresh_token: BLOGGER_REFRESH_TOKEN,
    grant_type: 'refresh_token'
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OAuth token refresh failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return data.access_token;
}

function generateEditorialPayload(entry, governorRecord) {
  const jurisdiction = entry.jurisdiction;
  const stateShortName = jurisdiction.replace(/\s+State$/i, '').trim();
  const stateSlug = normalizeSlug(jurisdiction);
  const releaseType = entry.releaseType;
  const badge = entry.badge || 'Statutory Fiscal Release';
  const financialType = entry.financialType || 'Statutory Annual Budget';
  const releaseDate = entry.releaseDate;
  const totalPool = Number(entry.totalCapitalPool);
  const sourceDoc = entry.dataSourceUrl || 'Official State Legislative & Executive Release';
  const breakdown = entry.macroSectorBreakdown;
  const lineItems = entry.lineItems;
  const angle = getJurisdictionAngle(jurisdiction);

  // Compute COFOG aggregates
  const activeSectors = ALL_COFOG_SECTORS
    .map((sector) => {
      const pct = Number(breakdown[sector]) || 0;
      const amount = totalPool * (pct / 100);
      return { sector, pct, amount, color: SECTOR_COLORS[sector] || '#193731' };
    })
    .filter((s) => s.pct > 0)
    .sort((a, b) => b.pct - a.pct);

  const topSector = activeSectors[0];
  const secondSector = activeSectors[1] || null;
  const thirdSector = activeSectors[2] || null;

  // Thematic cluster percentages
  const hardInfraPct = (Number(breakdown['Economic Affairs']) || 0) + (Number(breakdown['Housing & Community Amenities']) || 0);
  const hardInfraAmt = totalPool * (hardInfraPct / 100);

  const healthPct = Number(breakdown['Health']) || 0;
  const eduPct = Number(breakdown['Education']) || 0;
  const socialProtPct = Number(breakdown['Social Protection']) || 0;
  const socialClusterPct = healthPct + eduPct + socialProtPct;
  const socialClusterAmt = totalPool * (socialClusterPct / 100);

  const govAdminPct =
    (Number(breakdown['General Public Services']) || 0) +
    (Number(breakdown['Public Order & Safety']) || 0) +
    (Number(breakdown['Defense']) || 0) +
    (Number(breakdown['Environmental Protection']) || 0) +
    (Number(breakdown['Recreation, Culture & Religion']) || 0);

  const itemizedTotal = lineItems.reduce((sum, item) => sum + (Number(item.budget) || 0), 0);
  const itemizedSharePct = totalPool > 0 ? ((itemizedTotal / totalPool) * 100).toFixed(1) : '0.0';

  // Responsive Featured Governor Header (First <img> in post becomes Blogger's featured thumbnail)
  let featuredHeroHtml = '';
  if (governorRecord && governorRecord.src) {
    const execName = governorRecord.executive || '';
    const execTitle = governorRecord.title || 'Governor';
    const imgAlt = governorRecord.alt || `${jurisdiction} ${execTitle} ${execName}`;
    const imgAria = governorRecord.aria_label || `${jurisdiction} ${execTitle} ${execName} Governance Policy Intelligence`;

    featuredHeroHtml = `
  <header style="border-bottom: 2px solid #193731; padding-bottom: 14px; margin-bottom: 18px;">
    <img src="${escapeHtml(governorRecord.src)}" alt="${escapeHtml(imgAlt)}" aria-label="${escapeHtml(imgAria)}" style="width: 100%; max-height: 380px; object-fit: cover; object-position: top center; border-radius: 4px; border: 1px solid #cbd5e1; display: block; margin-bottom: 10px;" />
    <div style="font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #193731;">
      ${escapeHtml(badge)} • ${escapeHtml(releaseDate)} UTC
    </div>
    <div style="font-size: 15px; font-weight: 800; color: #1e293b; margin: 2px 0;">
      Executive Authority: ${escapeHtml(execTitle)} ${escapeHtml(execName)} (${escapeHtml(jurisdiction)})
    </div>
    <div style="font-size: 12px; color: #64748b;">
      Standardized under Diploman Times Capital & Expenditure Engine V2.0 (UN COFOG)
    </div>
  </header>`;
  }

  // Opening journalistic lead paragraph (appears above Blogger's <!--more--> jump break)
  const leadNarrative = `
  <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b; line-height: 1.75;">
    <strong>${escapeHtml(jurisdiction)}</strong> has formalized a <strong>${formatNairaShort(totalPool)}</strong> (${formatNairaFull(totalPool)}) ${escapeHtml(financialType.toLowerCase())} under its ${escapeHtml(badge)}, ${escapeHtml(angle.context)}. A standardized United Nations Classification of the Functions of Government (COFOG) audit conducted by Diploman Governance Score shows that capital commitments are distributed across <strong>${activeSectors.length} active functional divisions</strong>, led by <strong>${escapeHtml(topSector.sector)}</strong> at <strong>${topSector.pct}% (${formatNairaShort(topSector.amount)})</strong>${secondSector ? ` and <strong>${escapeHtml(secondSector.sector)}</strong> at <strong>${secondSector.pct}% (${formatNairaShort(secondSector.amount)})</strong>` : ''}.
  </p>
  <!--more-->`;

  // Section 1: Macro Capital Concentration (Prose)
  const macroSectionHtml = `
  <section style="margin: 22px 0;">
    <h2 style="color: #193731; font-size: 17px; font-weight: 900; margin: 0 0 10px 0;">
      ${escapeHtml(angle.headings.macro)}
    </h2>
    <p style="margin: 0 0 14px 0; font-size: 14.5px; color: #334155; line-height: 1.75;">
      Disaggregating the ${formatNairaShort(totalPool)} envelope by functional mandate reveals how ${escapeHtml(jurisdiction)} balances physical infrastructure expansion against recurrent institutional obligations. Hard economic and community infrastructure—combining <em>Economic Affairs</em> and <em>Housing & Community Amenities</em>—absorbs <strong>${hardInfraPct}% (${formatNairaShort(hardInfraAmt)})</strong> of total tracked expenditure${thirdSector ? `, with <strong>${escapeHtml(thirdSector.sector)}</strong> accounting for an additional <strong>${thirdSector.pct}% (${formatNairaShort(thirdSector.amount)})</strong>` : ''}.
    </p>
    <p style="margin: 0 0 14px 0; font-size: 14.5px; color: #334155; line-height: 1.75;">
      ${govAdminPct > 0
        ? `Meanwhile, general public administration, environmental management, public order, and civic divisions collectively represent <strong>${govAdminPct}% (${formatNairaShort(totalPool * (govAdminPct / 100))})</strong> of the fiscal framework, leaving the remaining resources concentrated in frontline service delivery.`
        : `Notably, 100% of the standardized capital pool is mapped directly into productive economic and social-sector COFOG divisions rather than unallocated administrative overhead, reflecting a heavily project-weighted appropriation structure.`}
    </p>
  </section>`;

  // Section 2: Flagship Line Items & Multipliers (Prose-dominant narrative paragraphs)
  const projectParagraphs = lineItems
    .map((item, idx) => {
      const itemBudget = Number(item.budget) || 0;
      const itemBillions = itemBudget / 1e9;
      const shareOfPool = totalPool > 0 ? ((itemBudget / totalPool) * 100).toFixed(1) : '0.0';
      let multiplierSentence = '';

      if (item.metricMultiplier && itemBudget > 0) {
        const mult = item.metricMultiplier;
        const ratio = Number(mult.ratioPerBillion) || 0;
        const outputVal = Math.round(itemBillions * ratio);
        if (outputVal > 0) {
          multiplierSentence = ` Based on Diploman's standardized execution benchmark of ${ratio} ${escapeHtml(mult.unit || 'units')} per billion Naira, this allocation is projected to deliver approximately <strong>${outputVal.toLocaleString('en-US')} ${escapeHtml(mult.unit || '')}</strong> (${escapeHtml(mult.label || '')}).`;
        }
      }

      return `
    <p style="margin: 0 0 14px 0; font-size: 14.5px; color: #334155; line-height: 1.75;">
      <strong>${idx + 1}. ${escapeHtml(item.title)} (${formatNairaShort(itemBudget)} — ${escapeHtml(item.sector)}):</strong> Categorized under ${escapeHtml(item.sector)} with a geographic focus on <em>${escapeHtml(item.area || 'Statewide')}</em>, this initiative represents <strong>${shareOfPool}%</strong> of the total capital pool. ${escapeHtml(item.details || '')}${multiplierSentence}
    </p>`;
    })
    .join('');

  const projectsSectionHtml = `
  <section style="margin: 22px 0;">
    <h2 style="color: #193731; font-size: 17px; font-weight: 900; margin: 0 0 10px 0;">
      ${escapeHtml(angle.headings.projects)}
    </h2>
    <p style="margin: 0 0 14px 0; font-size: 14.5px; color: #334155; line-height: 1.75;">
      Across the legislative passage records, ${lineItems.length} flagship capital approvals account for <strong>${formatNairaShort(itemizedTotal)}</strong>, or <strong>${itemizedSharePct}%</strong> of ${escapeHtml(stateShortName)}'s total statutory capital envelope:
    </p>
    ${projectParagraphs}
  </section>`;

  // Section 3: Social-Sector Parity Analysis (Prose)
  const socialSectionHtml = `
  <section style="margin: 22px 0;">
    <h2 style="color: #193731; font-size: 17px; font-weight: 900; margin: 0 0 10px 0;">
      ${escapeHtml(angle.headings.social)}
    </h2>
    <p style="margin: 0 0 14px 0; font-size: 14.5px; color: #334155; line-height: 1.75;">
      Evaluating human capital investment requires aggregating the three core UN COFOG social divisions: <em>Health</em> (<strong>${healthPct}%</strong>), <em>Education</em> (<strong>${eduPct}%</strong>), and <em>Social Protection</em> (<strong>${socialProtPct}%</strong>). Together, these three pillars command <strong>${socialClusterPct}% (${formatNairaShort(socialClusterAmt)})</strong> of ${escapeHtml(jurisdiction)}'s standardized budget.
    </p>
    <p style="margin: 0 0 14px 0; font-size: 14.5px; color: #334155; line-height: 1.75;">
      ${socialClusterPct >= 30
        ? `At ${socialClusterPct}%, ${escapeHtml(stateShortName)} maintains a substantial human-capital floor alongside its physical infrastructure program, directing sustained statutory funding toward classroom rehabilitation, hospital equipment, and targeted household welfare.`
        : `With ${socialClusterPct}% directed to direct social-sector divisions and ${hardInfraPct}% anchored in physical and economic infrastructure, ${escapeHtml(stateShortName)}'s fiscal posture prioritizes foundational transport, power, and enterprise enablers as catalysts for broader economic expansion.`}
    </p>
  </section>`;

  // Section 4: Single Clean COFOG Data Table
  const sectorRowsHtml = activeSectors
    .map(
      (s) => `
      <tr>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #1e293b;">
          <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: ${s.color}; margin-right: 8px;"></span>
          ${escapeHtml(s.sector)}
        </td>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 800; color: #193731;">${s.pct}%</td>
        <td style="padding: 9px 12px; border-bottom: 1px solid #e2e8f0; font-weight: 600; color: #334155;">${formatNairaFull(s.amount)}</td>
      </tr>`
    )
    .join('');

  const tableSectionHtml = `
  <section style="margin: 22px 0;">
    <h2 style="color: #193731; font-size: 17px; font-weight: 900; margin: 0 0 10px 0;">
      ${escapeHtml(angle.headings.table)}
    </h2>
    <p style="margin: 0 0 12px 0; font-size: 14px; color: #475569; line-height: 1.65;">
      The table below summarizes all active UN COFOG Level-1 functional shares and their exact Naira equivalents for ${escapeHtml(jurisdiction)}:
    </p>
    <div style="overflow-x: auto; margin-bottom: 16px;">
      <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; border: 1px solid #cbd5e1;">
        <thead>
          <tr style="background-color: #193731; color: #ffffff; text-transform: uppercase; font-size: 11px;">
            <th style="padding: 10px 12px;">COFOG Functional Division</th>
            <th style="padding: 10px 12px;">Share (%)</th>
            <th style="padding: 10px 12px;">Approved Allocation (NGN)</th>
          </tr>
        </thead>
        <tbody>
          ${sectorRowsHtml}
        </tbody>
      </table>
    </div>
  </section>`;

  // Assemble sections dynamically according to the state's unique angle order
  const sectionMap = {
    macro: macroSectionHtml,
    projects: projectsSectionHtml,
    social: socialSectionHtml,
    table: tableSectionHtml
  };

  const orderedBodyHtml = angle.order.map((key) => sectionMap[key] || '').join('\n');

  const terminalDeepLink = `${TERMINAL_BASE_URL}?state=${encodeURIComponent(stateSlug)}`;

  const title = `${jurisdiction} ${releaseType} (${formatNairaShort(totalPool)}): ${angle.lens}`;

  const content = `
<article style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; line-height: 1.75;">
  ${featuredHeroHtml}
  ${leadNarrative}
  ${orderedBodyHtml}

  <p style="margin: 22px 0 14px 0; padding-top: 14px; border-top: 1px solid #cbd5e1; font-size: 14px; color: #1e293b; line-height: 1.7;">
    <strong>Interactive Policy Modeling:</strong> Readers and policy analysts can simulate alternative sectoral reallocations and test execution capacity ratios for ${escapeHtml(jurisdiction)} on the <a href="${terminalDeepLink}" style="color: #193731; font-weight: 800; text-decoration: underline;">Diploman Governance Score Fiscal Intelligence Terminal</a>.
  </p>

  <p style="font-size: 12.5px; color: #64748b; margin: 0;">
    <strong>Source & Methodology:</strong> ${escapeHtml(sourceDoc)}. Standardized under Diploman Times Capital & Expenditure Engine V2.0 (UN COFOG Level-1).
  </p>
</article>`;

  const labels = [
    'Budget Analysis',
    'COFOG Audit',
    'Fiscal Intelligence',
    jurisdiction,
    releaseType
  ];

  return { title, content, labels };
}

async function publishToBlogger(blogId, accessToken, postPayload) {
  const endpoint = `https://www.googleapis.com/blogger/v3/blogs/${blogId}/posts/`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      kind: 'blogger#post',
      blog: { id: blogId },
      title: postPayload.title,
      content: postPayload.content,
      labels: postPayload.labels
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Blogger API publish error (${res.status}): ${errText}`);
  }

  return await res.json();
}

async function run() {
  if (!fs.existsSync(BUDGET_FILE)) {
    throw new Error(`Cannot find ${BUDGET_FILE}`);
  }

  const rawBudgetText = fs.readFileSync(BUDGET_FILE, 'utf8').replace(/,\s*([\]}])/g, '$1');
  const budgetEntries = JSON.parse(rawBudgetText);

  if (!Array.isArray(budgetEntries)) {
    throw new Error('budget-analysis.json must contain a top-level JSON array.');
  }

  budgetEntries.forEach((entry, idx) => validateV2Schema(entry, idx));

  let governorsRegistry = {};
  if (fs.existsSync(GOVERNORS_FILE)) {
    try {
      const rawGovText = fs.readFileSync(GOVERNORS_FILE, 'utf8').replace(/,\s*([\]}])/g, '$1');
      governorsRegistry = JSON.parse(rawGovText);
    } catch (err) {
      console.warn('Warning: Could not parse governors-registry.json:', err.message);
    }
  }

  let queue = [];
  if (fs.existsSync(QUEUE_FILE)) {
    try {
      queue = JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8'));
      if (!Array.isArray(queue)) queue = [];
    } catch {
      queue = [];
    }
  }

  const publishedKeys = new Set(
    queue.filter((q) => q.status === 'PUBLISHED').map((q) => q.compositeKey)
  );

  const pendingEntries = budgetEntries.filter(
    (entry) => !publishedKeys.has(buildCompositeKey(entry))
  );

  if (pendingEntries.length === 0) {
    console.log('No new budget releases to publish. Queue is up to date.');
    return;
  }

  const blogId = process.env.BLOGGER_BLOG_ID;
  if (!blogId) {
    throw new Error('BLOGGER_BLOG_ID secret is not set.');
  }

  const accessToken = await getBloggerAccessToken();

  for (const entry of pendingEntries) {
    const compositeKey = buildCompositeKey(entry);
    const governorRecord = resolveGovernorRecord(entry.jurisdiction, governorsRegistry);

    console.log(
      `Generating 37-Angle V2.0 COFOG editorial report for: ${compositeKey}` +
      (governorRecord ? ` (Governor: ${governorRecord.executive})` : ' (No governor image matched)')
    );

    const postPayload = generateEditorialPayload(entry, governorRecord);
    const publishedPost = await publishToBlogger(blogId, accessToken, postPayload);

    const queueRecord = {
      compositeKey,
      jurisdiction: entry.jurisdiction,
      releaseType: entry.releaseType,
      releaseDate: entry.releaseDate,
      totalCapitalPool: entry.totalCapitalPool,
      governor: governorRecord ? governorRecord.executive : null,
      status: 'PUBLISHED',
      bloggerPostId: publishedPost.id,
      publishedUrl: publishedPost.url,
      publishedAtUtc: new Date().toISOString()
    };

    const existingIndex = queue.findIndex((q) => q.compositeKey === compositeKey);
    if (existingIndex >= 0) {
      queue[existingIndex] = queueRecord;
    } else {
      queue.push(queueRecord);
    }

    console.log(`Published successfully: ${publishedPost.url}`);
  }

  fs.writeFileSync(QUEUE_FILE, JSON.stringify(queue, null, 2) + '\n', 'utf8');
}

run().catch((err) => {
  console.error('Budget publisher failed:', err);
  process.exit(1);
});
