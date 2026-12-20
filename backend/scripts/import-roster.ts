import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import ExcelJS from 'exceljs';
import { PrismaClient } from '@prisma/client';

// This module is also imported by prisma/seed.ts; load the same backend/.env
// before constructing its Prisma client.
dotenv.config({ path: path.resolve(__dirname, '../.env') });
import { parseRosterRow, RosterRow } from './roster-parser';

/**
 * Idempotent roster import keyed by rollNo.
 * Reads the sheet named "Students" (or the first worksheet) from the committed
 * Excel file and upserts each student. A filled email is always applied; a
 * blank email stores `null` WITHOUT wiping a previously imported real email.
 */
export async function importRoster(xlsxPath: string, client?: PrismaClient): Promise<number> {
  const ownsClient = !client;
  const db = client ?? new PrismaClient();
  try {
    return await importRosterWithClient(xlsxPath, db);
  } finally {
    if (ownsClient) {
      await db.$disconnect();
    }
  }
}

async function importRosterWithClient(xlsxPath: string, prisma: PrismaClient): Promise<number> {
  if (!fs.existsSync(xlsxPath)) throw new Error(`Roster not found: ${xlsxPath}`);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  const ws = wb.getWorksheet('Students') || wb.worksheets[0];
  if (!ws) throw new Error('Roster workbook has no worksheets');

  const cellText = (row: ExcelJS.Row, col: number): string => {
    const v = row.getCell(col).value;
    if (v === null || v === undefined) return '';
    const s = typeof v === 'object' && 'text' in v ? String((v as { text: unknown }).text) : String(v);
    return s.trim();
  };

  const rows: RosterRow[] = [];
  for (let r = 2; r <= ws.actualRowCount; r++) {
    const row = ws.getRow(r);

    let year = parseInt(cellText(row, 4), 10);
    if (Number.isNaN(year)) year = 0;

    const parsed = parseRosterRow({
      email: cellText(row, 1),
      rollNo: cellText(row, 2),
      name: cellText(row, 3),
      year,
      section: cellText(row, 5),
      branch: cellText(row, 6) || 'IT',
    } as RosterRow);

    if (!parsed.rollNo || !parsed.name) continue;
    rows.push(parsed);
  }

  const rollNos = [...new Set(rows.map((row) => row.rollNo))];
  const existingStudents = await prisma.student.findMany({
    where: { rollNo: { in: rollNos } },
  });
  const existingByRollNo = new Map(existingStudents.map((student) => [student.rollNo, student] as const));

  let nextRow = 0;
  let imported = 0;
  // Bound concurrent upserts to eight workers.
  const workers = Array.from({ length: Math.min(8, rows.length) }, async () => {
    while (true) {
      const rowIndex = nextRow;
      nextRow += 1;
      if (rowIndex >= rows.length) return;

      const parsed = rows[rowIndex];
      const existing = existingByRollNo.get(parsed.rollNo);

      await prisma.student.upsert({
        where: { rollNo: parsed.rollNo },
        update: {
          name: parsed.name,
          year: parsed.year,
          section: parsed.section,
          branch: parsed.branch,
          // Only ever write an email forward; a blank cell never wipes a real one.
          ...(parsed.email ? { email: parsed.email } : existing?.email ? { email: existing.email } : { email: null }),
        },
        create: {
          rollNo: parsed.rollNo,
          name: parsed.name,
          year: parsed.year,
          section: parsed.section,
          branch: parsed.branch,
          email: parsed.email,
        },
      });
      imported += 1;
    }
  });
  await Promise.all(workers);
  return imported;
}

if (require.main === module) {
  const target = process.argv[2] || path.resolve(__dirname, '../../Students_Master_List.xlsx');
  importRoster(target)
    .then((n) => {
      console.log(`✓ imported ${n} students from ${target}`);
    })
    .catch((e) => {
      console.error('❌ Roster import failed:', e);
      process.exit(1);
    });
}