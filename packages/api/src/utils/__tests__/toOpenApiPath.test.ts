import { describe, expect, it } from "vitest";
import { toOpenApiPath } from "../toOpenApiPath";

describe("toOpenApiPath", () => {
  it("leaves paths without params unchanged", () => {
    expect(toOpenApiPath("/api/health")).toBe("/api/health");
  });

  it("converts each :param to {param}", () => {
    expect(toOpenApiPath("/api/inlays/:id/tiles/:tileId")).toBe("/api/inlays/{id}/tiles/{tileId}");
  });
});
