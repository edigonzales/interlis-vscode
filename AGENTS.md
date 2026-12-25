# INTERLIS Editor development

- Inspect the current branch, index and worktree before changing files. Preserve
  existing work. Read the [architecture and qualification rules](docs/development.md).
- interlis-compiler owns compiler semantics, workspace and diagram projection.
  interlis-language-server owns LSP, editor contracts and the Maven ZIP.
  The extension owns the editor host, rendering, layout and view state.
- Check local server changes with the [staging skill](.agents/skills/stage-language-server/SKILL.md).
  Protect local fixture edits. Run editor tests in a clean checkout.
- Resolve the single LSP ZIP with `./gradlew stageLsp`. All later tasks use that
  staging directory. Configure changing Maven versions in `gradle.properties`.
- Package one native jlink runtime per VSIX. Verify the JDK archive against its
  vendor checksum. Preserve safe archive handling, workspace trust, and the
  real installed protocol and GUI checks.
- Apply the smallest verification that exercises the change. Keep normal CI
  and publication on their documented paths.
