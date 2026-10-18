import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { expect, it } from "vitest";

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory()
        ? sourceFiles(path)
        : /\.(ts|tsx)$/.test(entry.name)
          ? [path]
          : [];
    }),
  );
  return nested.flat();
}

it("contains no brokerage order-placement code path", async () => {
  const files = await sourceFiles(join(process.cwd(), "src"));
  const source = (
    await Promise.all(files.map((file) => readFile(file, "utf8")))
  ).join("\n");
  const forbidden = [
    ["place", "Order"].join(""),
    ["replace", "Order"].join(""),
    ["cancel", "Order"].join(""),
    ["/orders", "/place"].join(""),
  ];

  for (const term of forbidden) expect(source).not.toContain(term);
});
