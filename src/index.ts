import { appendFileSync } from "node:fs";
import { createGitHubClient } from "./github.ts";
import { parseGitHubToken, parseTag } from "./inputs.ts";
import { parseMajorTag, syncMajorTag } from "./major-tag.ts";

async function run() {
  const githubToken = parseGitHubToken(process.env);
  const majorTag = parseMajorTag(parseTag(process.env));

  const { created } = await syncMajorTag({
    client: createGitHubClient({
      apiUrl: process.env.GITHUB_API_URL || "https://api.github.com",
      fetch,
      repository: readEnvironmentVariable("GITHUB_REPOSITORY"),
      token: githubToken,
    }),
    majorTag,
    sha: readEnvironmentVariable("GITHUB_SHA"),
  });
  console.log(
    created ? `Created tag ${majorTag}.` : `Updated tag ${majorTag}.`,
  );
  setOutputs({ majorTag });
}

function readEnvironmentVariable(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set.`);
  }
  return value;
}

function setOutputs({ majorTag }: { majorTag: string }) {
  const path = process.env.GITHUB_OUTPUT;
  if (!path) {
    throw new Error("GITHUB_OUTPUT is not set.");
  }
  appendFileSync(path, `major-tag=${majorTag}\n`);
}

run().catch((error: unknown) => {
  console.error(
    `::error::${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
