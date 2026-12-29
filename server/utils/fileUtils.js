import { mkdir, writeFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
export const directory = (folder) => path.resolve("uploads", folder);
export async function prepare() {
  for (const folder of ["avatars", "items", "claims"])
    await mkdir(directory(folder), { recursive: true });
}
export async function remove(folder, name) {
  if (/^[a-f0-9-]{36}\.webp$/.test(name))
    await unlink(path.join(directory(folder), name)).catch(() => {});
}
export async function save(folder, buffer, work) {
  if (!buffer) return work(null);
  const name = randomUUID() + ".webp";
  try {
    await writeFile(path.join(directory(folder), name), buffer, { flag: "wx" });
    return await work(name);
  } catch (error) {
    await remove(folder, name);
    throw error;
  }
}
