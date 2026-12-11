export function parseGitHubToken(env: NodeJS.ProcessEnv) {
  const githubToken = env["INPUT_GITHUB-TOKEN"]?.trim() ?? "";
  if (!githubToken) {
    throw new Error("github-token input is required.");
  }
  return githubToken;
}

export function parseTag(env: NodeJS.ProcessEnv) {
  const tag = env.INPUT_TAG?.trim() ?? "";
  if (!tag) {
    throw new Error("tag input is required.");
  }
  return tag;
}
