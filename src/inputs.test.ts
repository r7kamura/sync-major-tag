import assert from "node:assert/strict";
import { test } from "node:test";
import { parseGitHubToken, parseTag } from "./inputs.ts";

test("returns the trimmed github-token", () => {
  assert.equal(parseGitHubToken({ "INPUT_GITHUB-TOKEN": " token " }), "token");
});

test("requires github-token", () => {
  assert.throws(() => parseGitHubToken({ "INPUT_GITHUB-TOKEN": " " }), {
    message: "github-token input is required.",
  });
});

test("returns the trimmed tag", () => {
  assert.equal(parseTag({ INPUT_TAG: " v1.2.3\n" }), "v1.2.3");
});

test("requires tag", () => {
  assert.throws(() => parseTag({ INPUT_TAG: " " }), {
    message: "tag input is required.",
  });
  assert.throws(() => parseTag({}), {
    message: "tag input is required.",
  });
});
