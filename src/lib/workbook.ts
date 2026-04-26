import ExcelJS from "exceljs";
import fs from "node:fs/promises";
import path from "node:path";

import {
  countries,
  countryStickerNumbers,
  createEmptyCollectionState,
  mergeCollectionState,
  parseCheckedValue,
  parseDuplicateValue,
  teamSections,
  type CollectionState,
  type TeamId,
} from "@/lib/collection-schema";

const templateWorkbookPath = path.join(
  process.cwd(),
  "templates",
  "fifa_checklist_final.xlsx",
);

const repeatedSheetName = "Repeated";
const teamColumn = 2;
const countriesFirstColumn = 2;
const exportMark = "X";

type WorkbookBinaryIO = {
  load(input: Uint8Array): Promise<unknown>;
  writeBuffer(): Promise<Uint8Array>;
};

function normalizeCellValue(value: ExcelJS.CellValue | undefined | null): unknown {
  if (value == null) {
    return null;
  }

  if (typeof value === "object") {
    if ("result" in value) {
      return value.result ?? null;
    }

    if ("text" in value) {
      return value.text;
    }

    if ("richText" in value) {
      return value.richText.map((entry) => entry.text).join("");
    }
  }

  return value;
}

function getWorksheetOrThrow(workbook: ExcelJS.Workbook, name: string): ExcelJS.Worksheet {
  const sheet = workbook.getWorksheet(name);

  if (!sheet) {
    throw new Error(`Missing worksheet: ${name}`);
  }

  return sheet;
}

function isTeamId(value: string): value is TeamId {
  return value === "FWC" || value === "CocaCola";
}

function readTeamSheet(
  workbook: ExcelJS.Workbook,
  state: CollectionState,
  teamId: TeamId,
  sheetName: string,
): void {
  const worksheet = getWorksheetOrThrow(workbook, sheetName);
  const items = teamSections.find((section) => section.id === teamId)?.items ?? [];

  for (const [index, item] of items.entries()) {
    const rowNumber = index + 2;
    const value = normalizeCellValue(worksheet.getRow(rowNumber).getCell(teamColumn).value);
    state.teams[teamId][item] = parseCheckedValue(value) || Boolean(value && String(value).trim());
  }
}

function readCountrySheet(workbook: ExcelJS.Workbook, state: CollectionState): void {
  const worksheet = getWorksheetOrThrow(workbook, "Countries");

  for (const [countryIndex, country] of countries.entries()) {
    const rowNumber = countryIndex + 2;

    for (const [stickerIndex, sticker] of countryStickerNumbers.entries()) {
      const columnNumber = countriesFirstColumn + stickerIndex;
      const value = normalizeCellValue(worksheet.getRow(rowNumber).getCell(columnNumber).value);
      state.countries[country.name][sticker] =
        parseCheckedValue(value) || Boolean(value && String(value).trim());
    }
  }
}

function readRepeatedSheet(workbook: ExcelJS.Workbook, state: CollectionState): void {
  const worksheet = workbook.getWorksheet(repeatedSheetName);
  if (!worksheet) {
    return;
  }

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const section = String(normalizeCellValue(row.getCell(1).value) ?? "").trim();
    const group = String(normalizeCellValue(row.getCell(2).value) ?? "").trim();
    const sticker = String(normalizeCellValue(row.getCell(3).value) ?? "").trim();
    const quantity = parseDuplicateValue(normalizeCellValue(row.getCell(4).value));

    if (quantity <= 0 || !section || !group || !sticker) {
      continue;
    }

    if (section === "Special" && isTeamId(group) && sticker in state.duplicates.teams[group]) {
      state.duplicates.teams[group][sticker] = quantity;
      continue;
    }

    if (
      section === "Country" &&
      group in state.duplicates.countries &&
      sticker in state.duplicates.countries[group]
    ) {
      state.duplicates.countries[group][sticker] = quantity;
    }
  }
}

function writeTeamSheet(
  workbook: ExcelJS.Workbook,
  state: CollectionState,
  teamId: TeamId,
  sheetName: string,
): void {
  const worksheet = getWorksheetOrThrow(workbook, sheetName);
  const items = teamSections.find((section) => section.id === teamId)?.items ?? [];

  for (const [index, item] of items.entries()) {
    const rowNumber = index + 2;
    worksheet.getRow(rowNumber).getCell(teamColumn).value = state.teams[teamId][item]
      ? exportMark
      : null;
  }
}

function writeCountrySheet(workbook: ExcelJS.Workbook, state: CollectionState): void {
  const worksheet = getWorksheetOrThrow(workbook, "Countries");

  for (const [countryIndex, country] of countries.entries()) {
    const rowNumber = countryIndex + 2;

    for (const [stickerIndex, sticker] of countryStickerNumbers.entries()) {
      const columnNumber = countriesFirstColumn + stickerIndex;
      worksheet.getRow(rowNumber).getCell(columnNumber).value = state.countries[country.name][
        sticker
      ]
        ? exportMark
        : null;
    }
  }
}

function writeRepeatedSheet(workbook: ExcelJS.Workbook, state: CollectionState): void {
  const existing = workbook.getWorksheet(repeatedSheetName);
  if (existing) {
    workbook.removeWorksheet(existing.id);
  }

  const worksheet = workbook.addWorksheet(repeatedSheetName);
  worksheet.columns = [
    { header: "Section", key: "section", width: 14 },
    { header: "Group", key: "group", width: 28 },
    { header: "Sticker", key: "sticker", width: 16 },
    { header: "Repeated Qty", key: "quantity", width: 16 },
  ];

  worksheet.getRow(1).font = { bold: true, color: { argb: "FFF8FAFC" } };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  worksheet.views = [{ state: "frozen", ySplit: 1 }];

  for (const section of teamSections) {
    for (const item of section.items) {
      const quantity = state.duplicates.teams[section.id][item];
      if (quantity > 0) {
        worksheet.addRow(["Special", section.id, item, quantity]);
      }
    }
  }

  for (const country of countries) {
    for (const sticker of countryStickerNumbers) {
      const quantity = state.duplicates.countries[country.name][sticker];
      if (quantity > 0) {
        worksheet.addRow(["Country", country.name, sticker, quantity]);
      }
    }
  }
}

export async function importWorkbook(buffer: Uint8Array): Promise<CollectionState> {
  const workbook = new ExcelJS.Workbook();
  const binaryIO = workbook.xlsx as unknown as WorkbookBinaryIO;
  await binaryIO.load(buffer);

  const state = createEmptyCollectionState();
  readTeamSheet(workbook, state, "FWC", "FWC");
  readTeamSheet(workbook, state, "CocaCola", "CocaCola");
  readCountrySheet(workbook, state);
  readRepeatedSheet(workbook, state);

  return mergeCollectionState(state);
}

export async function exportWorkbook(state: CollectionState): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const templateBuffer = await fs.readFile(templateWorkbookPath);
  const binaryIO = workbook.xlsx as unknown as WorkbookBinaryIO;
  await binaryIO.load(new Uint8Array(templateBuffer));

  const mergedState = mergeCollectionState(state);
  writeTeamSheet(workbook, mergedState, "FWC", "FWC");
  writeTeamSheet(workbook, mergedState, "CocaCola", "CocaCola");
  writeCountrySheet(workbook, mergedState);
  writeRepeatedSheet(workbook, mergedState);

  const output = await binaryIO.writeBuffer();
  return new Uint8Array(output);
}
