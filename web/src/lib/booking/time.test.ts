import { describe, expect, it } from "vitest";
import { nextMonthStart, zonedToUtc } from "./time";

const Z = "America/Chicago";

describe("zonedToUtc (Houston)", () => {
  it("invierno (CST, UTC−6): 10:00 → 16:00 UTC", () => {
    expect(zonedToUtc("2026-12-03", "10:00", Z).toISOString()).toBe("2026-12-03T16:00:00.000Z");
  });
  it("verano (CDT, UTC−5): 10:00 → 15:00 UTC", () => {
    expect(zonedToUtc("2026-07-15", "10:00", Z).toISOString()).toBe("2026-07-15T15:00:00.000Z");
  });
  it("respeta el cambio de hora: 8 de marzo 2026 (adelanta) y 1 de noviembre 2026 (atrasa)", () => {
    expect(zonedToUtc("2026-03-08", "10:00", Z).toISOString()).toBe("2026-03-08T15:00:00.000Z"); // ya en CDT
    expect(zonedToUtc("2026-03-07", "10:00", Z).toISOString()).toBe("2026-03-07T16:00:00.000Z"); // aún CST
    expect(zonedToUtc("2026-11-01", "10:00", Z).toISOString()).toBe("2026-11-01T16:00:00.000Z"); // ya en CST
    expect(zonedToUtc("2026-10-31", "10:00", Z).toISOString()).toBe("2026-10-31T15:00:00.000Z"); // aún CDT
  });
});

describe("nextMonthStart", () => {
  it("avanza de mes y de año", () => {
    expect(nextMonthStart("2026-11")).toBe("2026-12-01");
    expect(nextMonthStart("2026-12")).toBe("2027-01-01");
    expect(nextMonthStart("2027-01")).toBe("2027-02-01");
  });
});
