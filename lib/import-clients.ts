import type { z } from "zod";
import { t } from "@/lib/i18n";
import { toE164 } from "@/lib/mobile";
import { clientSchema } from "@/lib/validation";

export const MAX_ROWS = 5000;
export const MAX_BYTES = 900_000; // a save request can carry at most 1 MB

export type ImportRow = Omit<z.output<typeof clientSchema>, "message_consent">;
type Problem = { row: number; reason: string };
export type ParsedClients = { clients: ImportRow[]; skipped: Problem[]; ignored: Problem[] };

const OPTIONAL = ["email", "gender", "birthday", "anniversary", "notes", "tags"] as const;
type Raw = Partial<Record<"name" | "mobile" | (typeof OPTIONAL)[number], string>>;

/** Splits CSV or text copied from a spreadsheet into cells. Understands "quoted, cells" and line breaks inside them. */
function toCells(text: string): string[][] {
  const firstLine = text.trimStart().split(/\r|\n/, 1)[0];
  const separator = ["\t", ";", ","].find((mark) => firstLine.includes(mark)) ?? ",";
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (char !== '"') row[row.length - 1] += char;
      else if (text[i + 1] === '"') row[row.length - 1] += text[i++];
      else quoted = false;
    } else if (char === '"' && row[row.length - 1].trim() === "") {
      row[row.length - 1] = "";
      quoted = true;
    } else if (char === separator) row.push("");
    else if (char === "\n") rows.push([""]);
    else if (char !== "\r") row[row.length - 1] += char;
  }
  return rows.map((row) => row.map((cell) => cell.trim()));
}

/** Finds columns by their titles, including those in a Google Contacts export. */
function findColumns(titles: string[]) {
  const where = (pattern: RegExp) =>
    titles.flatMap((title, index) => (pattern.test(title) && !/label|type/i.test(title) ? [index] : []));
  const full = where(/^((full|client|customer|contact) )?name$/i);
  const columns = {
    name: full.length ? full.slice(0, 1) : where(/^(first|given|last|family) name$|^surname$/i),
    mobile: where(/mobile|phone|whatsapp|^(contact|cell)( (no|number))?\.?$/i),
    email: where(/e-?mail/i),
    gender: where(/^(gender|sex)$/i),
    birthday: where(/birth|^dob$/i),
    anniversary: where(/anniversary/i),
    notes: where(/^(notes?|remarks?)$/i),
    tags: where(/^tags?$/i),
  };
  return columns.name.length && columns.mobile.length ? columns : null;
}

const MOBILE = /(?<!\d)(?:(?:\+?91|0)[\s-]*)?[6-9](?:[\s-]?\d){9}(?!\d)/g;
const EMAIL = /[^\s<>,;]+@[^\s<>,;]+/g;

/** A line without column titles, such as "1. Aarti - 98765 43210". Only name, mobile and email can be told apart. */
function readLoose(cells: string[]): Raw & { manyMobiles: boolean } {
  const line = cells.join(" , ");
  const mobiles = line.match(MOBILE) ?? [];
  const name = cells
    .map((cell) =>
      cell
        .replace(MOBILE, " ")
        .replace(EMAIL, " ")
        .replace(/^\s*\d+\s*[.)\s]/, " ")
        .replace(/\s+/g, " ")
        .replace(/^[\s:;,|<>()-]+|[\s:;,|<>()-]+$/g, ""),
    )
    .find((rest) => /\p{L}/u.test(rest));
  return { name, mobile: mobiles[0], email: line.match(EMAIL)?.[0], manyMobiles: mobiles.length > 1 };
}

/** Indian order: day/month/year. Other ways of writing a date are returned unchanged and then refused. */
const toIsoDate = (text: string) =>
  text.replace(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/, (_, d, m, y) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`);

const toGender = (text: string) =>
  ({ f: "female", female: "female", woman: "female", m: "male", male: "male", man: "male", "": "" })[text.toLowerCase()] ?? text.toLowerCase();

const isEmpty = (value: unknown) => value === null || (value as string | unknown[]).length === 0;

export function parseClients(text: string): ParsedClients {
  const rows = toCells(text.replace(/^﻿/, ""));
  const start = rows.findIndex((cells) => cells.some(Boolean));
  const columns = start < 0 ? null : findColumns(rows[start]);
  const byMobile = new Map<string, ImportRow>();
  const skipped: Problem[] = [];
  const ignored: Problem[] = [];

  rows.forEach((cells, index) => {
    if (!cells.some(Boolean) || (columns && index === start)) return;
    const row = index + 1;
    let raw: Raw;
    if (columns) {
      const first = (key: keyof typeof columns) => columns[key].map((i) => cells[i] ?? "").find(Boolean) ?? "";
      // Google puts several numbers in one cell, separated by ":::".
      const numbers = columns.mobile.flatMap((i) => (cells[i] ?? "").split(/:::|[/,;]/));
      raw = {
        name: columns.name.map((i) => cells[i] ?? "").join(" ").trim(),
        mobile: numbers.find((number) => toE164(number)) ?? "",
        email: first("email").split(":::")[0].trim(),
        gender: toGender(first("gender")),
        birthday: toIsoDate(first("birthday")),
        anniversary: toIsoDate(first("anniversary")),
        notes: first("notes"),
        tags: first("tags").replace(/;/g, ","),
      };
    } else {
      const loose = readLoose(cells);
      // Two numbers may be two people, so guessing could mix them up.
      if (loose.manyMobiles) return void skipped.push({ row, reason: t.import.manyMobiles });
      raw = loose;
    }

    const name = clientSchema.shape.name.safeParse(raw.name);
    const mobile = clientSchema.shape.mobile.safeParse(raw.mobile);
    if (!mobile.success) return void skipped.push({ row, reason: t.import.noMobile });
    if (!name.success) return void skipped.push({ row, reason: t.import.noName });

    const client: Record<string, unknown> = { name: name.data, mobile: mobile.data };
    for (const key of OPTIONAL) {
      const field = clientSchema.shape[key];
      const value = field.safeParse(raw[key] ?? "");
      // One unreadable detail should not cost the whole client.
      if (!value.success) ignored.push({ row, reason: t.import.unreadable[key] });
      client[key] = value.success ? value.data : field.parse("");
    }

    const earlier = byMobile.get(mobile.data);
    if (!earlier) byMobile.set(mobile.data, client as ImportRow);
    else {
      for (const key of OPTIONAL) if (isEmpty(earlier[key])) Object.assign(earlier, { [key]: client[key] });
      ignored.push({ row, reason: t.import.repeated });
    }
  });
  return { clients: [...byMobile.values()], skipped, ignored };
}
