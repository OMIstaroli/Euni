import { describe, expect, it } from "vitest";
import { userMessage } from "./errors";

describe("userMessage", () => {
  it("shows our own validation messages", () => {
    expect(userMessage(new Error("The file is larger than 4 MB"))).toBe("The file is larger than 4 MB");
  });
  it("hides database errors, which can contain personal data", () => {
    const e = new Error('Failed query: insert into "file_blobs" values ($1)\nparams: maria@example.com');
    expect(userMessage(e, "fallback")).toBe("fallback");
    expect(userMessage(Object.assign(new Error("duplicate key"), { code: "23505" }), "fallback")).toBe("fallback");
  });
});
