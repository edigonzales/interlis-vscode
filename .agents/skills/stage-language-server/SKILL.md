---
name: stage-language-server
description: Verify the INTERLIS VS Code extension against a published or locally built Java language server ZIP when changing F5, protocol, TypeScript contracts or native packaging.
---

Read [Build and F5](../../../docs/build.md). Check the working tree before using editor fixtures. Use JDK 25 and Node 22 or newer.

1. Run `npm ci`. Select `npm run dev:prepare -- --local` to build from `../interlis-language-server` or `INTERLIS_LANGUAGE_SERVER_DIR`. Check `build/dev-extension/build/lsp` and keep this staging separate from the packaged extension.
2. For a published snapshot run `./gradlew stageLsp --refresh-dependencies` once. Inspect the staged version with `java --module-path build/lsp/lib --module guru.interlis.lsp/guru.interlis.lsp.Main --version`.
3. Run `npm run build`, `npm run test:unit` and `INTERLIS_JAVA="$JAVA_HOME/bin/java" npm run test:protocol` against the same staging. For VSIX changes follow the installed checks in the build guide. Never publish from this procedure.
