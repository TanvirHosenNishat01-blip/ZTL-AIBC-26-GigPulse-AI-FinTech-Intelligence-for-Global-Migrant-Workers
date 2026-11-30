import { describe, expect, it } from "vitest";
import { dollarsFromCents, riskLabel } from "./format";

describe("format", () => {
  it("formats cents without binary drift", () => {
    expect(dollarsFromCents(10 + 20)).toBe("$0.30");
  });

  it("uses words for risk, not color alone", () => {
    expect(riskLabel("high")).toBe("High");
    expect(riskLabel("clear")).toBe("Clear");
  });
});
