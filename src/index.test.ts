import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const entrypointPath = fileURLToPath(new URL("./index.ts", import.meta.url));

async function runAction(options: { tag: string; tagExists: boolean }) {
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    if (request.method === "POST") {
      response.statusCode = options.tagExists ? 422 : 201;
    } else {
      response.statusCode = 200;
    }
    response.end(JSON.stringify({ message: "response" }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Server is not listening on a port.");
  }

  const directoryPath = mkdtempSync(join(tmpdir(), "sync-major-tag-"));
  const outputPath = join(directoryPath, "output");
  writeFileSync(outputPath, "");
  const child = spawn(process.execPath, [entrypointPath], {
    cwd: directoryPath,
    env: {
      GITHUB_API_URL: `http://127.0.0.1:${address.port}`,
      GITHUB_OUTPUT: outputPath,
      GITHUB_REPOSITORY: "octocat/hello",
      GITHUB_SHA: "abc123",
      "INPUT_GITHUB-TOKEN": "token",
      INPUT_TAG: options.tag,
    },
  });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });
  const status = await new Promise<number | null>((resolve) => {
    child.on("close", resolve);
  });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return {
    output: readFileSync(outputPath, "utf8"),
    requests,
    status,
    stderr,
  };
}

test("writes the output when the major tag is created", async () => {
  const result = await runAction({ tag: "v1.2.3", tagExists: false });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.output, "major-tag=v1\n");
  assert.deepEqual(result.requests, ["POST /repos/octocat/hello/git/refs"]);
});

test("writes the output when the major tag is updated", async () => {
  const result = await runAction({ tag: "v1.2.3", tagExists: true });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.output, "major-tag=v1\n");
  assert.deepEqual(result.requests, [
    "POST /repos/octocat/hello/git/refs",
    "PATCH /repos/octocat/hello/git/refs/tags/v1",
  ]);
});

test("fails without calling the API for a prerelease tag", async () => {
  const result = await runAction({ tag: "v1.2.3-rc.1", tagExists: false });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /is not a release tag/);
  assert.equal(result.output, "");
  assert.deepEqual(result.requests, []);
});
