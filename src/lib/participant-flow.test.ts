import { describe, expect, it } from "vitest";
import { generateCompletionCode } from "./completion-code";
import { demographicsSchema } from "./demographics";
import { fillMainCharacter, seededShuffle } from "./question-display";

describe("generateCompletionCode", () => {
  it("has the documented format without ambiguous random characters", () => {
    expect(generateCompletionCode(0)).toMatch(/^FID-0-[2-9A-HJKMNP-Z]{6}$/);
    expect(generateCompletionCode()).toMatch(/^FID-[0-9A-Z]{8}-[2-9A-HJKMNP-Z]{6}$/);
  });
  it("varies within the same millisecond", () => {
    const codes = new Set(Array.from({ length: 100 }, () => generateCompletionCode(1)));
    expect(codes.size).toBeGreaterThan(95);
  });
});

describe("fillMainCharacter", () => {
  it("uses the name, or a generic phrase capitalized at the start", () => {
    expect(fillMainCharacter("I saw [MC]'s eyes and [MC].", "Mara")).toBe("I saw Mara's eyes and Mara.");
    expect(fillMainCharacter("I saw [MC]'s eyes.", null)).toBe("I saw the main character's eyes.");
    expect(fillMainCharacter("[MC] was here.", null)).toBe("The main character was here.");
  });
});

describe("seededShuffle", () => {
  const items = Array.from({ length: 36 }, (_, i) => i);
  it("is stable per seed, differs between seeds and keeps every item", () => {
    expect(seededShuffle(items, "a:1")).toEqual(seededShuffle(items, "a:1"));
    expect(seededShuffle(items, "a:1")).not.toEqual(seededShuffle(items, "a:2"));
    expect(seededShuffle(items, "a:1").sort((a, b) => a - b)).toEqual(items);
  });
});

describe("demographicsSchema", () => {
  it("stores a self-description, and ignores the text for other options", () => {
    const parse = (gender: string, genderText?: string) =>
      demographicsSchema.parse({ ageRange: "25-34", gender, genderText }).gender;
    expect(parse("Self-describe", " agender ")).toBe("Self-describe: agender");
    expect(parse("Self-describe")).toBe("Self-describe");
    expect(parse("Woman", "leftover")).toBe("Woman");
  });
  it("rejects unknown or missing answers", () => {
    expect(demographicsSchema.safeParse({ ageRange: "29", gender: "Man" }).success).toBe(false);
    expect(demographicsSchema.safeParse({ ageRange: "25-34" }).success).toBe(false);
  });
});
