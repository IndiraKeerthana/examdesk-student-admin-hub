import { parseCsv } from "./csv";

/** Reads an uploaded .csv or .xlsx file into rows of text cells. Browser only. */
export async function readSheet(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const xlsx = await import("read-excel-file/browser");
    const rows = await xlsx.readSheet(file);
    return (rows as unknown[][])
      .map((r) => r.map((c) => (c === null || c === undefined ? "" : String(c))))
      .filter((r) => r.some((c) => c.trim() !== ""));
  }
  if (/\.xls$/i.test(file.name)) {
    throw new Error("Old .xls files are not supported. Save the sheet as .xlsx or .csv.");
  }
  return parseCsv(await file.text());
}
