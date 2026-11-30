import { describe, expect, it } from "vitest";
import { centsToChartDollars, dollarsFromCents, riskLabel } from "./format";

describe("format", () => {
  it("formats cents without binary drift", () => {
    expect(dollarsFromCents(10 + 20)).toBe("$0.30");
  });

  it("plots the seeded statement in dollars, not raw cents", () => {
    expect(dollarsFromCents(420100)).toBe("$4,201.00");
    expect(dollarsFromCents(214893)).toBe("$2,148.93");
    expect(centsToChartDollars(16000)).toBe(160);
    expect(centsToChartDollars(16000)).not.toBe(16000);
  });

  it("uses words for risk, not color alone", () => {
    expect(riskLabel("high")).toBe("High");
    expect(riskLabel("clear")).toBe("Clear");
  });
});
