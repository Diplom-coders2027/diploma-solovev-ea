import { prisma } from './db';

function formatGedcomDate(isoDate: string): string {
  const months = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
  ];

  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;

  const year = match[1];
  const monthIdx = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);

  if (monthIdx < 0 || monthIdx > 11) return year;
  return `${day} ${months[monthIdx]} ${year}`;
}

export async function generateGedcom(): Promise<string> {
  const persons = await prisma.person.findMany({
    orderBy: { id: 'asc' },
  });

  const lines: string[] = [
    '0 HEAD',
    '1 SOUR FamilyArchive',
    '2 VERS 1.0',
    '2 NAME Семейный архив',
    '1 GEDC',
    '2 VERS 5.5.1',
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
  ];

  // Группируем детей по паре родителей
  type FamilyGroup = {
    parent1Id: number | null;
    parent2Id: number | null;
    childrenIds: number[];
  };

  const familyMap = new Map<string, FamilyGroup>();

  for (const p of persons) {
    if (!p.parentId && !p.parent2Id) continue;

    const p1 = p.parentId ?? 0;
    const p2 = p.parent2Id ?? 0;
    const key = [p1, p2].sort((a, b) => a - b).join('-');

    if (!familyMap.has(key)) {
      familyMap.set(key, {
        parent1Id: p.parentId,
        parent2Id: p.parent2Id,
        childrenIds: [],
      });
    }
    familyMap.get(key)!.childrenIds.push(p.id);
  }

  // Карта: personId -> список FAM xref, в которых он супруг / ребёнок
  const personSpouseFams = new Map<number, string[]>();
  const personChildFam = new Map<number, string>();

  let famIndex = 1;
  const familyRecords: { xref: string; group: FamilyGroup }[] = [];

  for (const group of familyMap.values()) {
    const xref = `@F${famIndex++}@`;
    familyRecords.push({ xref, group });

    if (group.parent1Id) {
      const list = personSpouseFams.get(group.parent1Id) || [];
      list.push(xref);
      personSpouseFams.set(group.parent1Id, list);
    }
    if (group.parent2Id) {
      const list = personSpouseFams.get(group.parent2Id) || [];
      list.push(xref);
      personSpouseFams.set(group.parent2Id, list);
    }
    for (const childId of group.childrenIds) {
      personChildFam.set(childId, xref);
    }
  }

  // Записи INDI
  for (const p of persons) {
    lines.push(`0 @I${p.id}@ INDI`);
    lines.push(`1 NAME ${p.name}`);

    if (p.birthDate || p.birthPlace) {
      lines.push('1 BIRT');
      if (p.birthDate) {
        lines.push(`2 DATE ${formatGedcomDate(p.birthDate)}`);
      }
      if (p.birthPlace) {
        lines.push(`2 PLAC ${p.birthPlace}`);
      }
    }

    if (p.deathDate) {
      lines.push('1 DEAT');
      lines.push(`2 DATE ${formatGedcomDate(p.deathDate)}`);
    }

    if (p.bio) {
      const cleanNote = p.bio.replace(/\r?\n/g, ' ');
      lines.push(`1 NOTE ${cleanNote}`);
    }

    const fams = personSpouseFams.get(p.id) || [];
    for (const famXref of fams) {
      lines.push(`1 FAMS ${famXref}`);
    }

    const famc = personChildFam.get(p.id);
    if (famc) {
      lines.push(`1 FAMC ${famc}`);
    }
  }

  // Записи FAM
  for (const { xref, group } of familyRecords) {
    lines.push(`0 ${xref} FAM`);
    if (group.parent1Id) {
      lines.push(`1 HUSB @I${group.parent1Id}@`);
    }
    if (group.parent2Id) {
      lines.push(`1 WIFE @I${group.parent2Id}@`);
    }
    for (const childId of group.childrenIds) {
      lines.push(`1 CHIL @I${childId}@`);
    }
  }

  lines.push('0 TRLR');
  return lines.join('\n');
}
