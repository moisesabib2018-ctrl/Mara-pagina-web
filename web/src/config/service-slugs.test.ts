import { describe, expect, it } from "vitest";
import { serviceIdFromPath } from "./service-slugs";

describe("serviceIdFromPath", () => {
  it("reconoce el servicio en español y en inglés", () => {
    expect(serviceIdFromPath("/es/servicios/taxes-corporativos")).toBe("taxes-corporativos");
    expect(serviceIdFromPath("/en/services/corporate-taxes/")).toBe("taxes-corporativos");
    expect(serviceIdFromPath("/en/services/life-insurance")).toBe("seguros-de-vida");
  });
  it("otras páginas o slugs desconocidos = null", () => {
    expect(serviceIdFromPath("/es")).toBeNull();
    expect(serviceIdFromPath("/es/servicios/inventado")).toBeNull();
    expect(serviceIdFromPath("/es/privacidad")).toBeNull();
  });
});
