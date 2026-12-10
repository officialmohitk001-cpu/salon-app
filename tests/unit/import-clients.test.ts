import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { parseClients } from "@/lib/import-clients";

const pairs = (text: string) => parseClients(text).clients.map(({ name, mobile }) => [name, mobile]);

describe("pasted lists without column titles", () => {
  it("finds the name and mobile however they are written", () => {
    expect(
      pairs("Aarti 98765 43210\n2. Bhavna Shah - +91 98765-43211\n\n098765 43212 Chirag\nदीपा: 9876543213\n5) Esha, 98765 43214, VIP"),
    ).toEqual([
      ["Aarti", "+919876543210"],
      ["Bhavna Shah", "+919876543211"],
      ["Chirag", "+919876543212"],
      ["दीपा", "+919876543213"],
      ["Esha", "+919876543214"],
    ]);
  });
  it("does not mix extra columns into the name", () => {
    expect(pairs("7\tAarti\t98765 43210\tfemale\t12/05/1990")).toEqual([["Aarti", "+919876543210"]]);
  });
  it("says why a line is left out, with its row number", () => {
    expect(parseClients("Aarti 98765 43210\n\nNo number here\n9876543211\nA 9876543212 B 9876543213").skipped).toEqual([
      { row: 3, reason: t.import.noMobile },
      { row: 4, reason: t.import.noName },
      { row: 5, reason: t.import.manyMobiles },
    ]);
  });
});

describe("files with column titles", () => {
  it("reads an Excel CSV with quotes, line breaks and Indian dates", () => {
    const { clients, skipped, ignored } = parseClients(
      '﻿Client Name,Mobile No,Email,Gender,DOB,Notes,Tags\r\n' +
        '"Shah, Aarti",98765 43210,AARTI@Example.com,F,12/05/1990,"Likes ""soft"" curls\nAllergic to ammonia",VIP; Bridal\r\n',
    );
    expect(clients).toEqual([
      {
        name: "Shah, Aarti", mobile: "+919876543210", email: "aarti@example.com", gender: "female", birthday: "1990-05-12",
        anniversary: null, notes: 'Likes "soft" curls\nAllergic to ammonia', tags: ["VIP", "Bridal"],
      },
    ]);
    expect([...skipped, ...ignored]).toEqual([]);
  });
  it("reads a Google Contacts export", () => {
    expect(
      pairs(
        "First Name,Middle Name,Last Name,Phonetic First Name,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Label,Phone 1 - Value\n" +
          "Aarti,,Shah,,Home,a@example.com,Mobile,022 2345 6789 ::: +91 98765 43210",
      ),
    ).toEqual([["Aarti Shah", "+919876543210"]]);
  });
  it("reads semicolons and cells copied from a spreadsheet", () => {
    expect(pairs("Name;Phone\nAarti;9876543210")).toEqual([["Aarti", "+919876543210"]]);
    expect(pairs("Phone\tName\n9876543210\tAarti")).toEqual([["Aarti", "+919876543210"]]);
  });
  it("keeps a client when one optional detail is unreadable, and says so", () => {
    const { clients, ignored } = parseClients("Name,Mobile,Email,Birthday\nAarti,9876543210,nope,05/31/1990");
    expect(clients[0]).toMatchObject({ name: "Aarti", email: null, birthday: null });
    expect(ignored.map((problem) => problem.reason)).toEqual([t.import.unreadable.email, t.import.unreadable.birthday]);
  });
  it("refuses numbers that Excel has shortened", () => {
    expect(parseClients("Name,Mobile\nAarti,9.87654E+09").skipped).toEqual([{ row: 2, reason: t.import.noMobile }]);
  });
  it("combines rows with the same mobile", () => {
    const { clients, ignored } = parseClients("Name,Mobile,Email\nAarti,9876543210,\nAarti S,+91 9876543210,a@example.com");
    expect(clients).toMatchObject([{ name: "Aarti", email: "a@example.com" }]);
    expect(ignored).toEqual([{ row: 3, reason: t.import.repeated }]);
  });
});

it("handles nothing at all, and 5,000 clients quickly", () => {
  expect(parseClients(" \n ").clients).toEqual([]);
  const big = Array.from({ length: 5000 }, (_, i) => `Client ${String.fromCharCode(65 + (i % 26))},${9_000_000_000 + i}`).join("\n");
  const started = performance.now();
  expect(parseClients(`Name,Mobile\n${big}`).clients.length).toBe(5000);
  expect(performance.now() - started).toBeLessThan(2000);
});
