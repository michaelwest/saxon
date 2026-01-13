#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const readline = require("readline");

const INPUT = path.resolve(__dirname, "../etymwn.tsv");
const OUTPUT = path.resolve(__dirname, "../data/etymology.json");

const GERMANIC = new Set([
  "ang", // Old English
  "enm", // Middle English
  "eng", // English
  "goh", // Old High German
  "gmh", // Middle High German
  "deu", // German
  "nds", // Low German
  "nld", // Dutch
  "afr", // Afrikaans
  "swe", // Swedish
  "dan", // Danish
  "nor", // Norwegian
  "nno", // Norwegian Nynorsk
  "nob", // Norwegian Bokmal
  "isl", // Icelandic
  "fry", // West Frisian
  "gos", // Old Saxon
  "osx", // Old Saxon (alt)
  "ofs", // Old Frisian
]);

const FRENCH = new Set([
  "fra", // French
  "fre", // French (alt)
  "frm", // Middle French
  "fro", // Old French
  "frp", // Arpitan
  "oci", // Occitan
]);

const LATIN = new Set([
  "lat", // Latin
  "itc", // Italic
  "ita", // Italian
  "spa", // Spanish
  "por", // Portuguese
  "ron", // Romanian
  "cat", // Catalan
  "glg", // Galician
  "lad", // Ladino
  "oci", // Occitan
  "pro", // Old Provençal
]);

const GREEK = new Set([
  "grc", // Ancient Greek
  "ell", // Modern Greek
  "gre", // Greek (alt)
]);

function classifyOrigin(lang) {
  if (FRENCH.has(lang)) return "french";
  if (GREEK.has(lang)) return "greek";
  if (LATIN.has(lang)) return "latin";
  if (GERMANIC.has(lang)) return "germanic";
  return null;
}

function normalizeWord(word) {
  const lower = word.toLowerCase();
  if (!/^[a-z][a-z'\-]*$/.test(lower)) return null;
  return lower;
}

async function build() {
  const map = new Map(); // word -> Set(origins)
  let total = 0;
  let kept = 0;

  const stream = fs.createReadStream(INPUT, { encoding: "utf8" });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  for await (const line of rl) {
    total += 1;
    if (!line.includes("\trel:etymological_origin_of\t")) continue;

    const parts = line.split("\t");
    if (parts.length < 3) continue;

    const [src, rel, dst] = parts;
    if (rel !== "rel:etymological_origin_of") continue;

    const srcMatch = src.match(/^([a-z]{3}):\s*(.+)$/);
    const dstMatch = dst.match(/^([a-z]{3}):\s*(.+)$/);
    if (!srcMatch || !dstMatch) continue;

    const srcLang = srcMatch[1];
    const dstLang = dstMatch[1];
    if (dstLang !== "eng") continue;

    const origin = classifyOrigin(srcLang);
    if (!origin) continue;

    const dstWord = normalizeWord(dstMatch[2]);
    if (!dstWord) continue;

    kept += 1;
    if (!map.has(dstWord)) map.set(dstWord, new Set());
    map.get(dstWord).add(origin);
  }

  const out = {};
  for (const [word, origins] of map.entries()) {
    if (origins.size === 1) {
      out[word] = Array.from(origins)[0];
    } else if (origins.size > 1) {
      out[word] = "mixed";
    }
  }

  fs.writeFileSync(OUTPUT, JSON.stringify(out));
  console.log(`Processed ${total.toLocaleString()} lines`);
  console.log(`Kept ${kept.toLocaleString()} English origin entries`);
  console.log(`Wrote ${Object.keys(out).length.toLocaleString()} words to ${OUTPUT}`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
