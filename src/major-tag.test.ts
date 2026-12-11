import assert from "node:assert/strict";
import { test } from "node:test";
import type { GitHubClient } from "./github.ts";
import { parseMajorTag, syncMajorTag } from "./major-tag.ts";

function createClient(
  responses: { data?: unknown; status: number }[],
): GitHubClient & {
  requests: { body: unknown; method: string; path: string }[];
} {
  const requests: { body: unknown; method: string; path: string }[] = [];
  return {
    repository: "octocat/hello",
    requests,
    async request(method, path, body) {
      requests.push({ body, method, path });
      const response = responses.shift();
      if (!response) {
        throw new Error("Unexpected request.");
      }
      return { data: response.data, status: response.status };
    },
  };
}

test("extracts the major tag from a tag with a v prefix", () => {
  assert.equal(parseMajorTag("v1.2.3"), "v1");
  assert.equal(parseMajorTag("v10.20.30"), "v10");
});

test("extracts the major tag from a tag without a v prefix", () => {
  assert.equal(parseMajorTag("1.2.3"), "1");
});

test("extracts v0 from a 0.x release", () => {
  assert.equal(parseMajorTag("v0.1.0"), "v0");
});

test("rejects an empty tag", () => {
  assert.throws(() => parseMajorTag(""), /is not a release tag/);
});

test("rejects tags that are not MAJOR.MINOR.PATCH", () => {
  for (const tag of ["main", "v1", "v1.2", "v1.2.3.4", "vv1.2.3", "v1.2.x"]) {
    assert.throws(() => parseMajorTag(tag), /is not a release tag/, tag);
  }
});

test("rejects prerelease and build metadata tags", () => {
  assert.throws(() => parseMajorTag("v1.2.3-rc.1"), /is not a release tag/);
  assert.throws(() => parseMajorTag("v1.2.3+build.5"), /is not a release tag/);
});

test("creates the major tag when it does not exist", async () => {
  const client = createClient([{ status: 201 }]);
  const result = await syncMajorTag({ client, majorTag: "v1", sha: "abc123" });
  assert.deepEqual(result, { created: true });
  assert.deepEqual(client.requests, [
    {
      body: { ref: "refs/tags/v1", sha: "abc123" },
      method: "POST",
      path: "/git/refs",
    },
  ]);
});

test("updates the major tag when it already exists", async () => {
  const client = createClient([
    { data: { message: "Reference already exists" }, status: 422 },
    { status: 200 },
  ]);
  const result = await syncMajorTag({ client, majorTag: "v1", sha: "abc123" });
  assert.deepEqual(result, { created: false });
  assert.deepEqual(client.requests, [
    {
      body: { ref: "refs/tags/v1", sha: "abc123" },
      method: "POST",
      path: "/git/refs",
    },
    {
      body: { force: true, sha: "abc123" },
      method: "PATCH",
      path: "/git/refs/tags/v1",
    },
  ]);
});

test("fails when creating the tag fails for another reason", async () => {
  const client = createClient([
    { data: { message: "Resource not accessible" }, status: 403 },
  ]);
  await assert.rejects(
    syncMajorTag({ client, majorTag: "v1", sha: "abc123" }),
    {
      message: "POST /git/refs failed with status 403: Resource not accessible",
    },
  );
  assert.equal(client.requests.length, 1);
});

test("fails when updating the existing tag fails", async () => {
  const client = createClient([
    { status: 422 },
    { data: { message: "Server Error" }, status: 500 },
  ]);
  await assert.rejects(
    syncMajorTag({ client, majorTag: "v1", sha: "abc123" }),
    {
      message: "PATCH /git/refs/tags/v1 failed with status 500: Server Error",
    },
  );
});
