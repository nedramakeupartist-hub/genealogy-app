import { Person, DateInfo, Location } from '../../types/person';
import { Relationship, BiologicalStatus } from '../../types/relationship';
import { v4 as uuidv4 } from 'uuid';

interface GedcomRecord {
  level: number;
  tag: string;
  value: string;
  xref?: string;
  children: GedcomRecord[];
}

// Parse GEDCOM date string to DateInfo
function parseGedcomDate(dateStr: string): DateInfo | undefined {
  if (!dateStr) return undefined;

  const dateInfo: DateInfo = {};
  let cleanDate = dateStr.toUpperCase();

  // Handle approximate dates
  if (cleanDate.startsWith('ABT') || cleanDate.startsWith('ABOUT')) {
    dateInfo.approximate = true;
    cleanDate = cleanDate.replace(/^(ABT|ABOUT)\s*/i, '');
  }
  if (cleanDate.startsWith('BEF')) {
    cleanDate = cleanDate.replace(/^BEF\s*/i, '');
    dateInfo.beforeDate = cleanDate;
  }
  if (cleanDate.startsWith('AFT')) {
    cleanDate = cleanDate.replace(/^AFT\s*/i, '');
    dateInfo.afterDate = cleanDate;
  }

  // Parse various date formats
  const months: Record<string, number> = {
    JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
    JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
  };

  // Format: DD MMM YYYY or MMM YYYY or YYYY
  const fullMatch = cleanDate.match(/(\d{1,2})\s+(\w{3})\s+(\d{4})/);
  if (fullMatch) {
    dateInfo.day = parseInt(fullMatch[1]);
    dateInfo.month = months[fullMatch[2]] || 1;
    dateInfo.year = parseInt(fullMatch[3]);
    return dateInfo;
  }

  const monthYearMatch = cleanDate.match(/(\w{3})\s+(\d{4})/);
  if (monthYearMatch) {
    dateInfo.month = months[monthYearMatch[1]] || 1;
    dateInfo.year = parseInt(monthYearMatch[2]);
    return dateInfo;
  }

  const yearMatch = cleanDate.match(/(\d{4})/);
  if (yearMatch) {
    dateInfo.year = parseInt(yearMatch[1]);
    return dateInfo;
  }

  return undefined;
}

// Parse GEDCOM place string to Location
function parseGedcomPlace(placeStr: string): Location | undefined {
  if (!placeStr) return undefined;

  const parts = placeStr.split(',').map((p) => p.trim()).filter(Boolean);

  if (parts.length === 0) return undefined;

  const location: Location = {};

  // GEDCOM places are typically: City, County, State, Country
  if (parts.length >= 1) location.city = parts[0];
  if (parts.length >= 3) location.state = parts[parts.length - 2];
  if (parts.length >= 2) location.country = parts[parts.length - 1];

  return location;
}

// Parse GEDCOM lines into a tree structure
function parseGedcomLines(content: string): GedcomRecord[] {
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  const root: GedcomRecord[] = [];
  const stack: GedcomRecord[] = [];

  for (const line of lines) {
    const match = line.match(/^(\d+)\s+(@[^@]+@)?\s*(\w+)\s*(.*)?$/);
    if (!match) continue;

    const level = parseInt(match[1]);
    const xref = match[2]?.replace(/@/g, '');
    const tag = match[3];
    const value = match[4]?.trim() || '';

    const record: GedcomRecord = { level, tag, value, xref, children: [] };

    // Find parent
    while (stack.length > 0 && stack[stack.length - 1].level >= level) {
      stack.pop();
    }

    if (stack.length === 0) {
      root.push(record);
    } else {
      stack[stack.length - 1].children.push(record);
    }

    stack.push(record);
  }

  return root;
}

// Find child record by tag
function findChild(record: GedcomRecord, tag: string): GedcomRecord | undefined {
  return record.children.find((c) => c.tag === tag);
}

// Find all children by tag
function findChildren(record: GedcomRecord, tag: string): GedcomRecord[] {
  return record.children.filter((c) => c.tag === tag);
}

// Parse GEDCOM content and return persons and relationships
export function parseGedcom(content: string): {
  persons: Omit<Person, 'createdAt' | 'updatedAt'>[];
  relationships: Omit<Relationship, 'createdAt' | 'updatedAt'>[];
} {
  const records = parseGedcomLines(content);
  const persons: Omit<Person, 'createdAt' | 'updatedAt'>[] = [];
  const relationships: Omit<Relationship, 'createdAt' | 'updatedAt'>[] = [];

  const xrefToId = new Map<string, string>();

  // First pass: Create persons
  for (const record of records) {
    if (record.tag === 'INDI' && record.xref) {
      const personId = uuidv4();
      xrefToId.set(record.xref, personId);

      const nameRecord = findChild(record, 'NAME');
      let firstName = '';
      let lastName = '';

      if (nameRecord) {
        const nameParts = nameRecord.value.replace(/\//g, '').trim().split(' ');
        firstName = nameParts[0] || '';
        lastName = nameParts.slice(1).join(' ') || '';

        // Check for GIVN and SURN subrecords
        const givn = findChild(nameRecord, 'GIVN');
        const surn = findChild(nameRecord, 'SURN');
        if (givn) firstName = givn.value;
        if (surn) lastName = surn.value;
      }

      const sexRecord = findChild(record, 'SEX');
      let gender: Person['gender'] = 'unknown';
      if (sexRecord?.value === 'M') gender = 'male';
      if (sexRecord?.value === 'F') gender = 'female';

      const birthRecord = findChild(record, 'BIRT');
      let birthDate: DateInfo | undefined;
      let birthPlace: Location | undefined;
      if (birthRecord) {
        const dateRecord = findChild(birthRecord, 'DATE');
        const placeRecord = findChild(birthRecord, 'PLAC');
        if (dateRecord) birthDate = parseGedcomDate(dateRecord.value);
        if (placeRecord) birthPlace = parseGedcomPlace(placeRecord.value);
      }

      const deathRecord = findChild(record, 'DEAT');
      let deathDate: DateInfo | undefined;
      let deathPlace: Location | undefined;
      let isLiving = true;
      if (deathRecord) {
        isLiving = false;
        const dateRecord = findChild(deathRecord, 'DATE');
        const placeRecord = findChild(deathRecord, 'PLAC');
        if (dateRecord) deathDate = parseGedcomDate(dateRecord.value);
        if (placeRecord) deathPlace = parseGedcomPlace(placeRecord.value);
      }

      const occupRecords = findChildren(record, 'OCCU');
      const occupation = occupRecords.map((r) => r.value).filter(Boolean);

      const noteRecord = findChild(record, 'NOTE');
      const notes = noteRecord?.value;

      persons.push({
        id: personId,
        firstName,
        lastName,
        gender,
        birthDate,
        birthPlace,
        deathDate,
        deathPlace,
        isLiving,
        occupation: occupation.length > 0 ? occupation : undefined,
        notes,
      });
    }
  }

  // Second pass: Create relationships from FAM records
  for (const record of records) {
    if (record.tag === 'FAM' && record.xref) {
      const husbRecord = findChild(record, 'HUSB');
      const wifeRecord = findChild(record, 'WIFE');
      const childRecords = findChildren(record, 'CHIL');

      const husbId = husbRecord ? xrefToId.get(husbRecord.value.replace(/@/g, '')) : undefined;
      const wifeId = wifeRecord ? xrefToId.get(wifeRecord.value.replace(/@/g, '')) : undefined;

      // Create spouse relationship
      if (husbId && wifeId) {
        const marrRecord = findChild(record, 'MARR');
        let marriageDate: DateInfo | undefined;
        if (marrRecord) {
          const dateRecord = findChild(marrRecord, 'DATE');
          if (dateRecord) marriageDate = parseGedcomDate(dateRecord.value);
        }

        const divRecord = findChild(record, 'DIV');
        let divorceDate: DateInfo | undefined;
        if (divRecord) {
          const dateRecord = findChild(divRecord, 'DATE');
          if (dateRecord) divorceDate = parseGedcomDate(dateRecord.value);
        }

        relationships.push({
          id: uuidv4(),
          type: 'spouse',
          person1Id: husbId,
          person2Id: wifeId,
          biologicalStatus: 'biological' as BiologicalStatus,
          marriageDate,
          divorceDate,
          isCurrentSpouse: !divRecord,
        });
      }

      // Create parent-child relationships
      for (const childRecord of childRecords) {
        const childId = xrefToId.get(childRecord.value.replace(/@/g, ''));
        if (!childId) continue;

        // Check for adoption
        const adopRecord = findChild(record, 'ADOP');
        const biologicalStatus: BiologicalStatus = adopRecord ? 'adoptive' : 'biological';

        if (husbId) {
          relationships.push({
            id: uuidv4(),
            type: 'parent-child',
            person1Id: husbId,
            person2Id: childId,
            biologicalStatus,
          });
        }

        if (wifeId) {
          relationships.push({
            id: uuidv4(),
            type: 'parent-child',
            person1Id: wifeId,
            person2Id: childId,
            biologicalStatus,
          });
        }
      }
    }
  }

  return { persons, relationships };
}

// Export to GEDCOM format
export function exportToGedcom(
  persons: Person[],
  relationships: Relationship[]
): string {
  const lines: string[] = [];
  const personIdToXref = new Map<string, string>();

  // Header
  lines.push('0 HEAD');
  lines.push('1 SOUR Genealogy App');
  lines.push('1 GEDC');
  lines.push('2 VERS 5.5.1');
  lines.push('2 FORM LINEAGE-LINKED');
  lines.push('1 CHAR UTF-8');

  // Assign XREFs
  let xrefCounter = 1;
  for (const person of persons) {
    personIdToXref.set(person.id, `I${xrefCounter++}`);
  }

  // Export persons
  for (const person of persons) {
    const xref = personIdToXref.get(person.id)!;
    lines.push(`0 @${xref}@ INDI`);

    // Name
    const fullName = `${person.firstName} /${person.lastName}/`;
    lines.push(`1 NAME ${fullName}`);
    lines.push(`2 GIVN ${person.firstName}`);
    lines.push(`2 SURN ${person.lastName}`);

    // Gender
    if (person.gender === 'male') lines.push('1 SEX M');
    else if (person.gender === 'female') lines.push('1 SEX F');

    // Birth
    if (person.birthDate || person.birthPlace) {
      lines.push('1 BIRT');
      if (person.birthDate?.year) {
        const dateStr = formatGedcomDate(person.birthDate);
        lines.push(`2 DATE ${dateStr}`);
      }
      if (person.birthPlace) {
        lines.push(`2 PLAC ${formatGedcomPlace(person.birthPlace)}`);
      }
    }

    // Death
    if (!person.isLiving && (person.deathDate || person.deathPlace)) {
      lines.push('1 DEAT');
      if (person.deathDate?.year) {
        const dateStr = formatGedcomDate(person.deathDate);
        lines.push(`2 DATE ${dateStr}`);
      }
      if (person.deathPlace) {
        lines.push(`2 PLAC ${formatGedcomPlace(person.deathPlace)}`);
      }
    }

    // Occupation
    if (person.occupation) {
      for (const occ of person.occupation) {
        lines.push(`1 OCCU ${occ}`);
      }
    }

    // Notes
    if (person.notes) {
      lines.push(`1 NOTE ${person.notes}`);
    }
  }

  // Export families
  const families = buildFamilies(persons, relationships, personIdToXref);
  let famCounter = 1;
  for (const fam of families) {
    const famXref = `F${famCounter++}`;
    lines.push(`0 @${famXref}@ FAM`);

    if (fam.husbandXref) lines.push(`1 HUSB @${fam.husbandXref}@`);
    if (fam.wifeXref) lines.push(`1 WIFE @${fam.wifeXref}@`);

    for (const childXref of fam.childXrefs) {
      lines.push(`1 CHIL @${childXref}@`);
    }

    if (fam.marriageDate) {
      lines.push('1 MARR');
      lines.push(`2 DATE ${formatGedcomDate(fam.marriageDate)}`);
    }
  }

  // Trailer
  lines.push('0 TRLR');

  return lines.join('\n');
}

function formatGedcomDate(date: DateInfo): string {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  let str = date.approximate ? 'ABT ' : '';

  if (date.day && date.month && date.year) {
    str += `${date.day} ${months[date.month - 1]} ${date.year}`;
  } else if (date.month && date.year) {
    str += `${months[date.month - 1]} ${date.year}`;
  } else if (date.year) {
    str += String(date.year);
  }

  return str;
}

function formatGedcomPlace(location: Location): string {
  const parts = [location.city, location.state, location.country].filter(Boolean);
  return parts.join(', ');
}

interface GedcomFamily {
  husbandXref?: string;
  wifeXref?: string;
  childXrefs: string[];
  marriageDate?: DateInfo;
}

function buildFamilies(
  persons: Person[],
  relationships: Relationship[],
  personIdToXref: Map<string, string>
): GedcomFamily[] {
  const families: GedcomFamily[] = [];
  const processedCouples = new Set<string>();

  // Find spouse relationships
  const spouseRels = relationships.filter((r) => r.type === 'spouse');

  for (const rel of spouseRels) {
    const coupleKey = [rel.person1Id, rel.person2Id].sort().join('-');
    if (processedCouples.has(coupleKey)) continue;
    processedCouples.add(coupleKey);

    const person1 = persons.find((p) => p.id === rel.person1Id);
    const person2 = persons.find((p) => p.id === rel.person2Id);
    if (!person1 || !person2) continue;

    const family: GedcomFamily = {
      childXrefs: [],
      marriageDate: rel.marriageDate,
    };

    // Determine husband/wife based on gender
    if (person1.gender === 'male') {
      family.husbandXref = personIdToXref.get(person1.id);
      family.wifeXref = personIdToXref.get(person2.id);
    } else {
      family.husbandXref = personIdToXref.get(person2.id);
      family.wifeXref = personIdToXref.get(person1.id);
    }

    // Find children
    const parentChildRels = relationships.filter(
      (r) =>
        r.type === 'parent-child' &&
        (r.person1Id === rel.person1Id || r.person1Id === rel.person2Id)
    );

    for (const pcRel of parentChildRels) {
      const childXref = personIdToXref.get(pcRel.person2Id);
      if (childXref && !family.childXrefs.includes(childXref)) {
        family.childXrefs.push(childXref);
      }
    }

    families.push(family);
  }

  return families;
}
