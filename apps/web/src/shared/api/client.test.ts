import { describe, expect, it } from "vitest";

import { ApiRequestError, describeError, errorReason } from "./client";

describe("errorReason", () => {
  it("drops the final full stop so the reason fits inside a sentence", () => {
    const error = new ApiRequestError("Request failed (500).", 500, "http_error", null);
    expect(describeError(error)).toBe("Request failed (500).");
    expect(errorReason(error)).toBe("Request failed (500)");
  });

  it("keeps the request id and drops only trailing stops and spaces", () => {
    const error = new ApiRequestError("The service is busy.", 503, "busy", "abc123");
    expect(errorReason(error)).toBe("The service is busy. (request abc123)");
    expect(errorReason(new Error("Plain message.  "))).toBe("Plain message");
  });

  it("copes with values that are not errors", () => {
    expect(errorReason(undefined)).toBe("Unknown error");
    expect(errorReason("boom")).toBe("Unknown error");
  });
});
