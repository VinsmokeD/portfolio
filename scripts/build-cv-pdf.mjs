#!/usr/bin/env node
/**
 * Generates the static recruiter CV at apps/web/public/cv.pdf from packages/content/src/profile.ts
 * so /cv.pdf works directly without needing client-side PDF generation at runtime.
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { profile } from "../packages/content/src/profile.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(resolve(root, "apps/web/package.json"));
const { jsPDF } = require("jspdf");

const doc = new jsPDF({ unit: "pt", format: "a4" });
const pageW = 595;
const margin = 52;
let y = 62;

const ink = [14, 18, 52];
const mist = [95, 105, 140];
const red = [220, 50, 70];

doc.setFillColor(...ink);
doc.rect(0, 0, pageW, 6, "F");
doc.setFillColor(...red);
doc.rect(0, 6, pageW * 0.18, 2, "F");

doc.setFont("times", "normal");
doc.setFontSize(26);
doc.setTextColor(...ink);
doc.text(profile.fullName, margin, y);
y += 19;

doc.setFont("helvetica", "normal");
doc.setFontSize(10.5);
doc.setTextColor(...mist);
doc.text(`${profile.headline}, ${profile.based}. ${profile.availability}`, margin, y);
y += 14;
doc.text(
  `${profile.email}  ·  ${profile.links.linkedin.replace("https://www.", "")}  ·  ${profile.links.github.replace("https://", "")}`,
  margin,
  y,
);
y += 22;

const section = (title) => {
  if (y > 755) {
    doc.addPage();
    y = 56;
  }
  doc.setDrawColor(220, 224, 240);
  doc.line(margin, y, pageW - margin, y);
  y += 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...red);
  doc.text(title.toUpperCase(), margin, y);
  y += 14;
};

const row = (left, right, summary) => {
  if (y > 760) {
    doc.addPage();
    y = 56;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...ink);
  doc.text(left, margin, y);
  if (right) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...mist);
    doc.text(right, pageW - margin, y, { align: "right" });
  }
  y += 13;
  if (summary) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(48, 54, 82);
    const lines = doc.splitTextToSize(summary, pageW - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 12.5 + 7;
  } else {
    y += 6;
  }
};

section("Education");
for (const ed of profile.education) row(ed.title, ed.where, ed.summary);

section("Experience");
for (const ex of profile.experience) row(ex.title, ex.where, ex.summary);

if (profile.credentials.length > 0) {
  section("Certifications & Milestones");
  for (const c of profile.credentials) {
    row(c.name, `${c.issuer}, ${c.year}`, c.code ? `Credential ID: ${c.code}` : "");
  }
}

section("Projects");
for (const p of profile.projects) {
  const detail = [p.line, p.myPart ? `My part: ${p.myPart}` : "", p.result ? `Result: ${p.result}` : ""]
    .filter(Boolean)
    .join(" ");
  row(p.name, p.small ? "" : p.stack.slice(0, 3).join(", "), detail);
}

section("Skills & Languages");
const skillsText = `${profile.skills} Languages: ${profile.languages.join(" and ")}.`;
doc.setFont("helvetica", "normal");
doc.setFontSize(10);
doc.setTextColor(48, 54, 82);
const skillLines = doc.splitTextToSize(skillsText, pageW - margin * 2);
doc.text(skillLines, margin, y);

const outPath = resolve(root, "apps/web/public/cv.pdf");
writeFileSync(outPath, Buffer.from(doc.output("arraybuffer")));
console.log(`build-cv-pdf: wrote ${outPath}`);
