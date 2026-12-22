/**
 * UniMap display inclusion/exclusion rules for Wikidata higher-education entities.
 *
 * Allowed (displayed on map when valid coordinates exist):
 *   - University main / satellite / branch / international campus
 *   - Independent higher education college
 *   - Polytechnic / technical university / community college campus
 *
 * Excluded (filtered out from map dataset):
 *   - University administrative headquarters
 *   - University department / faculty
 *   - Individual academic building
 *   - University library
 *   - Research-only facility
 *   - Student accommodation
 *   - University hospital (unless also a teaching campus)
 *   - Online-only university
 *   - Primary / secondary school
 *   - Permanently closed / defunct campus
 */

// Core campus / higher-education institution P31 QIDs that qualify an entity for display.
export const CORE_CAMPUS_P31_QIDS = new Set([
  'Q3918',     // university
  'Q875538',   // public university
  'Q902104',   // private university
  'Q15936437', // research university
  'Q62078547', // public research university
  'Q209465',   // campus
  'Q1378097',  // university college
  'Q38723',    // higher education institution
  'Q11303721', // school of higher education
  'Q189004',   // college
  'Q1321960',  // community college
  'Q1371037',  // institute of technology
  'Q1365560',  // polytechnic / university of applied sciences
  'Q1322638',  // business school
  'Q948192',   // medical school
  'Q233324',   // seminary
  'Q1469420',  // film school
  'Q1227591',  // art school
  'Q383092',   // art academy
  'Q184485'    // conservatory
]);

const EXCLUSION_RULES = [
  {
    reason: 'admin_headquarters',
    qids: ['Q106834164'], // university administration
    allowIfCore: true
  },
  {
    reason: 'university_department',
    qids: ['Q2467461', 'Q180958', 'Q1049003'], // university department, faculty, department
    allowIfCore: true
  },
  {
    reason: 'academic_building',
    qids: ['Q41176'], // building
    allowIfCore: true
  },
  {
    reason: 'library',
    qids: ['Q7075', 'Q166118', 'Q856584', 'Q28564'], // library, academic library, library building, public library
    allowIfCore: true
  },
  {
    reason: 'research_only',
    qids: ['Q31855', 'Q483242'], // research institute, laboratory
    allowIfCore: true
  },
  {
    reason: 'student_accommodation',
    qids: ['Q1307276', 'Q855131', 'Q3649129'], // dormitory, student housing, hall of residence
    allowIfCore: true
  },
  {
    reason: 'university_hospital',
    qids: ['Q1059324', 'Q16917', 'Q4287745'], // university hospital, hospital, medical center
    allowIfCore: true
  },
  {
    reason: 'online_only',
    qids: ['Q1319950'], // virtual / online university
    allowIfCore: false
  },
  {
    reason: 'primary_secondary_school',
    qids: ['Q9842', 'Q9826', 'Q159334', 'Q149566', 'Q3914'], // primary, high, secondary, middle, generic school
    allowIfCore: true
  },
  {
    reason: 'closed_or_defunct',
    qids: ['Q19798645', 'Q60996401'], // defunct / closed institution
    allowIfCore: false
  }
];

export const UNIVERSITY_P31_QIDS = new Set([
  'Q3918',     // university
  'Q875538',   // public university
  'Q902104',   // private university
  'Q15936437', // research university
  'Q62078547', // public research university
  'Q1378097',  // university college
  'Q1371037',  // institute of technology
  'Q1365560'   // polytechnic / university of applied sciences
]);

const UNIVERSITY_TEXT_RE =
  /\b(university|universidad|université|universität|università|universiteit|universidade|uniwersytet|университет|大学|大學|institute of technology|polytechnic)\b/i;

/**
 * Classifies an allowed institution as either `'university'` or `'higher_education'`.
 */
export function classifyInstitutionType(entity) {
  const p31 = Array.isArray(entity?.p31) ? entity.p31 : [];
  if (p31.some((id) => UNIVERSITY_P31_QIDS.has(id))) return 'university';
  const name = String(entity?.name || '');
  const desc = String(entity?.description || '');
  if (UNIVERSITY_TEXT_RE.test(name) || UNIVERSITY_TEXT_RE.test(desc)) return 'university';
  return 'higher_education';
}

/**
 * Classifies a Wikidata university entity for display on UniMap.
 * Returns `{ allowed: boolean, reason: string | null }`.
 */
export function classifyUniversityEntity(entity) {
  if (!entity || entity.missing || !entity.name) {
    return { allowed: false, reason: 'missing_entity' };
  }

  const p31 = Array.isArray(entity.p31) ? entity.p31 : [];
  const isCore = p31.some((id) => CORE_CAMPUS_P31_QIDS.has(id));
  const desc = String(entity.description || '').toLowerCase();

  // Explicit P576 dissolved/abolished date (if hydrated)
  if (entity.dissolved || entity.p576) {
    return { allowed: false, reason: 'closed_or_defunct' };
  }

  for (const rule of EXCLUSION_RULES) {
    if (p31.some((id) => rule.qids.includes(id))) {
      if (rule.allowIfCore && isCore) continue;
      return { allowed: false, reason: rule.reason };
    }
  }

  if (/\b(online-only|virtual university)\b/.test(desc)) {
    return { allowed: false, reason: 'online_only' };
  }

  if (/\b(defunct|permanently closed|dissolved|abolished)\b/.test(desc)) {
    return { allowed: false, reason: 'closed_or_defunct' };
  }

  if (/\b(former university|former college|former school)\b/.test(desc) && !desc.includes('formerly')) {
    return { allowed: false, reason: 'closed_or_defunct' };
  }

  if (!isCore) {
    if (/\b(primary school|elementary school|secondary school|high school|middle school)\b/.test(desc)) {
      return { allowed: false, reason: 'primary_secondary_school' };
    }
    if (/\b(student dormitory|student residence|student accommodation|hall of residence)\b/.test(desc)) {
      return { allowed: false, reason: 'student_accommodation' };
    }
    if (/\b(university library|academic library)\b/.test(desc)) {
      return { allowed: false, reason: 'library' };
    }
    if (
      /\b(administrative headquarters|university headquarters)\b/.test(desc) &&
      !/\bcampus\b/.test(desc)
    ) {
      return { allowed: false, reason: 'admin_headquarters' };
    }
    if (
      /\b(teaching hospital|university hospital)\b/.test(desc) &&
      !/\b(campus|medical school|college|university)\b/.test(desc.replace(/university hospital/g, ''))
    ) {
      return { allowed: false, reason: 'university_hospital' };
    }
  }

  return { allowed: true, reason: null };
}
