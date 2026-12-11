# sync-major-tag

[Custom action](https://docs.github.com/en/actions/creating-actions/about-custom-actions) to sync a major version tag (e.g. `v1`) to a release tag (e.g. `v1.2.3`).

It points the major tag at the commit being built, creating the tag if it does not exist and force-updating it if it does. It uses the GitHub API only, so it does not need `git` or a persisted checkout credential.

## Usage

Create a workflow file as follows:

```yaml
# .github/workflows/release.yml
name: release

on:
  push:
    branches:
      - main
    paths:
      - VERSION

jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - id: release
        uses: r7kamura/version-release@v0
      - if: steps.release.outputs.released == 'true'
        uses: r7kamura/sync-major-tag@v0
        with:
          tag: ${{ steps.release.outputs.tag }}
```

When a new release `v1.2.3` is created, the action points `v1` at the pushed commit.

You can also run it when a release tag is pushed. The `tag` input defaults to `github.ref_name`, so no input is needed:

```yaml
on:
  push:
    tags:
      - v*.*.*

jobs:
  sync:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: r7kamura/sync-major-tag@v0
```

## Inputs

### `github-token`

Optional. GitHub access token with `contents: write` permission. Defaults to `github.token`.

### `tag`

Optional. Release tag name in the form `MAJOR.MINOR.PATCH`, with or without a `v` prefix (e.g. `v1.2.3`). Defaults to `github.ref_name`.

The major tag is the part before the first dot (`v1.2.3` becomes `v1`, `1.2.3` becomes `1`, `v0.1.0` becomes `v0`). The action fails if the tag is empty or has any other form, including prereleases such as `v1.2.3-rc.1`.

## Outputs

### `major-tag`

The synced major version tag name (e.g. `v1`).
