import { describe, expect, it } from "vitest";

import { explainError } from "./errors";

describe("explainError", () => {
  it("explains that history needs the database", () => {
    expect(explainError(new Error("failed to list experiments: 503"))).toContain("database");
  });

  it("explains a request that got no response", () => {
    expect(explainError(new TypeError("Failed to fetch"))).toContain("No answer from the backend");
  });

  it.each([400, 404, 409, 422, 429, 500, 503])("never shows the status code (%i)", (status) => {
    const text = explainError(new Error(`failed to get experiment: ${status}`));
    expect(text).not.toMatch(/\d{3}/);
    expect(text).not.toContain("failed to");
  });

  it("passes through a message that is already written for people", () => {
    expect(explainError(new Error("Unrecognized schema_version 9."))).toBe(
      "Unrecognized schema_version 9.",
    );
  });
});
