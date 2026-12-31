// Writes the 8 sample files into samples/. Run: npm run docs:make
import { mkdirSync, writeFileSync } from "node:fs";
import { CASES } from "../lib/cases/files.ts";
import { makeDocuments } from "../lib/documents/make.ts";

for (const file of CASES) {
  const folder = `samples/${file.id}`;
  mkdirSync(folder, { recursive: true });
  const documents = await makeDocuments(file);
  for (const d of documents) writeFileSync(`${folder}/${d.name}`, d.bytes);
  console.log(`${file.id}: ${documents.map((d) => d.name).join(", ")}`);
}
