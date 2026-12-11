import { type GitHubClient, throwResponseError } from "./github.ts";

export function parseMajorTag(tag: string) {
  const match = /^(v?\d+)\.\d+\.\d+$/.exec(tag);
  if (!match?.[1]) {
    throw new Error(
      `Tag "${tag}" is not a release tag such as v1.2.3 or 1.2.3.`,
    );
  }
  return match[1];
}

export async function syncMajorTag({
  client,
  majorTag,
  sha,
}: {
  client: GitHubClient;
  majorTag: string;
  sha: string;
}) {
  const created = await client.request("POST", "/git/refs", {
    ref: `refs/tags/${majorTag}`,
    sha,
  });
  if (created.status === 201) {
    return { created: true };
  }
  if (created.status !== 422) {
    throwResponseError("POST", "/git/refs", created.status, created.data);
  }

  const path = `/git/refs/tags/${majorTag}`;
  const updated = await client.request("PATCH", path, { force: true, sha });
  if (updated.status !== 200) {
    throwResponseError("PATCH", path, updated.status, updated.data);
  }
  return { created: false };
}
