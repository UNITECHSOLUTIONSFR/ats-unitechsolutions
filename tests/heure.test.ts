import { describe, expect, it } from "vitest";
import { heureParis } from "@/lib/metier/heure";

describe("heure de Paris", () => {
  it("3 h du matin en hiver (UTC+1) et en été (UTC+2), minuit = 0", () => {
    expect(heureParis(new Date("2026-12-02T02:00:00Z"))).toBe(3);
    expect(heureParis(new Date("2026-07-02T01:00:00Z"))).toBe(3);
    expect(heureParis(new Date("2026-12-01T23:30:00Z"))).toBe(0);
  });
});
