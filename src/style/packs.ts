// STYLE PACKS — a pack is a FOLDER: presets/<pack>/tokens.json (+ optional
// font/license files). A user pack is loaded the same way; core code is
// never touched. Unknown packs fail with a fix-it message, never silently.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export interface StyleTokens {
  ink: string; // line color
  paper: string; // backdrop base
  paperTop?: string; // gradient top (optional)
  accent: string; // single accent (riso/disc)
  lineWidth: number; // base stroke px at 1080p
  grain: number; // 0..1 paper grain
  contactStrength: number; // 0..1 shadow strength
  shadowSoft: number; // blur px at 1080p
  groundInk: string; // ground line color
  propFill: string; // default prop fill
  outline: boolean; // ink outlines on props
  titleInk: string; // on-screen text color (readable on this paper)
}

const STOCK: StyleTokens = {
  ink: "#171513",
  paper: "#f4efe6",
  accent: "#e05d38",
  lineWidth: 4.6,
  grain: 0.12,
  contactStrength: 0.5,
  shadowSoft: 8,
  groundInk: "#171513",
  propFill: "#e8e2d5",
  outline: true,
  titleInk: "#171513",
};

export const listStylePacks = (): string[] => {
  const dir = join(ROOT, "presets");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
};

export const loadStyleTokens = (pack: string, overrides?: Record<string, unknown>): StyleTokens => {
  const path = join(ROOT, "presets", pack, "tokens.json");
  if (!existsSync(path)) {
    const available = listStylePacks().join(", ");
    throw new Error(
      `style pack "${pack}" not found at presets/${pack}/tokens.json (available: ${available || "none"})`,
    );
  }
  const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<StyleTokens>;
  return { ...STOCK, ...parsed, ...(overrides ?? {}) } as StyleTokens;
};
