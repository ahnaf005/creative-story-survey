import { z } from "zod";

const COLUMNS = ["plot", "model", "sim", "condition", "main_character"] as const;

const rowSchema = z.object({
  plot: z.string().regex(/^\d+$/).transform(Number),
  model: z.string().min(1),
  sim: z.string().regex(/^\d+$/).transform(Number),
  condition: z.enum(["baseline", "fid"]),
  main_character: z.string().min(1),
});

/** Splits one CSV line, supporting "quoted, fields" and "" as an escaped quote. */
function splitLine(line: string) {
  const fields = [""];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') fields[fields.length - 1] += line[++i];
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) fields.push("");
    else fields[fields.length - 1] += c;
  }
  if (quoted) throw new Error(`Unclosed quote in CSV line: ${line}`);
  return fields.map((f) => f.trim());
}

export function parseMainCharacters(csv: string) {
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/);
  const header = splitLine(lines[0]);
  const missing = COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`CSV is missing columns: ${missing.join(", ")}`);

  const seen = new Set<string>();
  return lines.slice(1).flatMap((line, i) => {
    if (!line.trim()) return [];
    const fields = splitLine(line);
    const row = rowSchema.safeParse(Object.fromEntries(header.map((h, j) => [h, fields[j]])));
    if (!row.success) throw new Error(`CSV line ${i + 2}:\n${z.prettifyError(row.error)}`);
    const { plot: plotId, main_character: mainCharacter, ...rest } = row.data;
    const key = [plotId, rest.model, rest.sim, rest.condition].join("|");
    if (seen.has(key)) throw new Error(`CSV line ${i + 2}: duplicate story ${key}`);
    seen.add(key);
    return [{ plotId, mainCharacter, ...rest }];
  });
}
