import { describe, expect, it } from "vitest";
import { DEFAULT_CHOICES, parseChoices } from "../choices";

describe("parseChoices", () => {
  it("falls back to defaults for missing or corrupt storage", () => {
    expect(parseChoices(null)).toEqual(DEFAULT_CHOICES);
    expect(parseChoices("{not json")).toEqual(DEFAULT_CHOICES);
  });
  it("keeps only known topics, in canonical order, and a valid format", () => {
    expect(parseChoices(JSON.stringify({ topics: ["movers", "bogus", "market"], format: "portrait" }))).toEqual({ topics: ["market", "movers"], format: "portrait" });
    expect(parseChoices(JSON.stringify({ topics: [], format: "wide" }))).toEqual({ topics: [], format: "landscape" });
  });
});
