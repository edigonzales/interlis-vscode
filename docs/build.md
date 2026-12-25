# Development and verification

Use Node 22 or later and a Java 25 JDK for the build. Set `JAVA_HOME` first.

```sh
npm ci
./gradlew stageLsp
npm run build
npm run test:unit
INTERLIS_JAVA="$JAVA_HOME/bin/java" npm run test:protocol
npm run package:vsix
node scripts/ci/smoke.cjs
npm run test:gui -- --suite smoke
```

The Gradle wrapper resolves one Maven ZIP at
`guru.interlis:interlis-lsp-distribution:<interlisLspVersion>@zip` from
`jars.sogeo.services/snapshots/`. The version is declared in `gradle.properties`.
Use `--refresh-dependencies` to check for a newer build of the same SNAPSHOT.
Windows uses `gradlew.bat`. Node and VSIX tasks consume `build/lsp` from the
single staging run. The source-tree protocol test uses the explicitly supplied
Java path. The installed-package smoke uses the Java executable inside the VSIX.

Packaging runs on the target platform and creates
`build/packages/interlis-editor-<target>.vsix`. Each VSIX includes its own
jlink runtime plus the LSP modules. The installed extension starts Java from
the package. The build verifies the Temurin JDK archive against the vendor
checksum in `release/jdk-sources.json`.

### Debug with F5

Install dependencies with `npm ci`. Open the extension repository in VS Code
or VSCodium with Node 22 or later on `PATH` and `JAVA_HOME` set to a Java 25 JDK.
In **Run and Debug**, select a profile and press F5.

- **INTERLIS Editor: Build Local LSP and Extension** is the default for Java
  development. It builds the LSP from the working tree in `../interlis-language-server`,
  stages the ZIP through a temporary local Maven repository and builds the
  development extension against that ZIP's types and schemas. Set
  `INTERLIS_LANGUAGE_SERVER_DIR` in the editor's environment to use another language server checkout.
- **INTERLIS Editor: Stage LSP and Build Extension** uses the published Maven
  snapshot configured in `gradle.properties`. Use it to debug the extension
  against the published server.

The profiles are in [`.vscode/launch.json`](../.vscode/launch.json) and their
pre-launch tasks are in [`.vscode/tasks.json`](../.vscode/tasks.json). Both open a
separate Extension Development Host with the sample workspace. Open
`Example.ili` there and grant workspace trust if prompted.

The GUI runner downloads VSCode1.140.0 and matching ChromeDriver into an isolated
test directory, installs the VSIX and uses ExTester8.28.1/Selenium. Optional
`--cache /absolute/cache` reuses an already unpacked, pinned macOS VS Code and
ChromeDriver through directory links; it does not copy the applications per run.
Each run has fresh user-data, shared-data, extensions, workspace and evidence.
Temporary installations are removed after process exit; logs, screenshots and
qualified VSIX artifacts remain. `--vsix /absolute/file.vsix`
chooses an explicit archive. `--canary missing-status` deliberately expects an
impossible visible state; `--canary missing-server` removes the LSP JAR in a
separate installed test copy, restoring its original bytes afterwards. Both
**must exit nonzero**. Unknown suites/arguments fail.
No `--passWithNoTests` or hidden product commands are used. Workbench keyboard and
mouse actions implement GUI-01–03 in smoke and GUI-01–11 in editor, GUI-01–18 in uml and focused GUI-12–18 in diagram; screenshots,
case results and a manifest live under `build/reports/gui/<suite>/<run>/`. The
editor suite serves a controlled local HTTP repository, pins its fixture bytes
and records request counts for offline assertions. A declared suite with missing
cases fails. This differs from API integration tests.

```sh
INTERLIS_TEST_CODE='/absolute/isolated/Visual Studio Code.app/Contents/MacOS/Code' \
INTERLIS_JAVA="$JAVA_HOME/bin/java" npm run test:extension-host
```

This additional isolated Extension-Host run checks activation, the real definition
provider and dirty-buffer restart through VSCode APIs. It is not GUI evidence.
On macOS use the extension’s `scripts/without-python.cjs` wrapper for the
review and qualification processes, setting the Extension CWD inside the guard.
See [architecture and qualification](development.md).

Source resource origins and license hashes are in
[provenance](provenance/source-adoptions.md). Bundled Node notices are
regenerated from esbuild's actual input graph. Java third-party notices remain
inside the unchanged distribution JARs, alongside the server license.
