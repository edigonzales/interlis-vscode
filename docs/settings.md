# Settings

Use the Settings editor or settings.json. Only user settings can override the Java executable.

| Setting | Default | Purpose |
|---|---|---|
| `interlisGuru.server.javaPath` | `""` | Optional explicit Java 25 executable for development. Empty uses the verified bundled runtime on the workspace host. |
| `interlisGuru.trace.server` | `"off"` | Language Server Protocol trace. Verbose includes source contents; enable deliberately for diagnostics. Choices include `off`, `messages`, `verbose`. |
| `interlisGuru.diagnostics.language` | `"auto"` | Diagnostic language; auto follows the VS Code UI with English fallback. Choices include `auto`, `de`, `en`. |
| `interlisGuru.repositories` | `["https://models.interlis.ch/"]` | Ordered model repositories. Local workspace models take precedence. Downloads require a trusted workspace. |
| `interlisGuru.offline` | `false` | Resolve external models only from the verified repository cache. No HTTP requests. |
| `interlisGuru.modelPins` | `[]` | Exact external model identities and original byte digests. |
| `interlisGuru.sourcePins` | `[]` | Exact external source/index byte digests. |
| `interlisGuru.resolutionLock` | `""` | Optional versioned resolution-lock XML from the Java compiler; an empty string disables replay. |
| `interlisGuru.diagram.autoOpenBeside` | `false` | Automatically open beside an INTERLIS source while preserving editor focus. |
| `interlisGuru.diagram.followEditor` | `false` | Initial explicit follow-active-source mode. |
| `interlisGuru.diagram.showAssociationNames` | `true` | Show association names on relationship lines by default. |
| `interlisGuru.diagram.showRoleCardinalities` | `true` | Show role cardinalities at relationship ends by default. Member cardinalities have a separate diagram filter. |
| `interlisGuru.diagram.showLocalEnumerationValues` | `true` | Show enumeration values declared inline on attributes by default. Domain enumeration values have a separate diagram filter. |
| `interlisGuru.diagram.attributeMode` | `"OWN"` | Choose which members appear inside diagram nodes by default. Choices include `OWN`, `OWN_AND_INHERITED`, `NONE`. |
| `interlisGuru.diagram.edgeRouting` | `"ORTHOGONAL"` | Choose the default shape of diagram connections. Choices include `ORTHOGONAL`, `POLYLINE`, `SPLINES`. |
| `interlisGuru.diagram.nodePlacement` | `"BRANDES_KOEPF"` | Choose the default ELK strategy for placing nodes within layers. Choices include `BRANDES_KOEPF`, `SIMPLE`, `INTERACTIVE`, `LINEAR_SEGMENTS`, `NETWORK_SIMPLEX`. |
| `interlisGuru.diagram.rendering.target` | `"STANDARD"` | Choose the default SVG export target. This setting preserves the on-screen layout. Choices include `STANDARD`, `INKSCAPE`. |
| `interlisGuru.diagram.edgeCrossings` | `"GAPS"` | Choose the default appearance of crossing diagram connections. Choices include `GAPS`, `PLAIN`. |
| `interlisGuru.documentation.language` | `"auto"` | Language of catalogue labels; identifiers and model comments stay unchanged. Choices include `auto`, `DE`, `FR`, `IT`, `EN`. |
| `interlisGuru.documentation.inheritance` | `"SEPARATE"` | How inherited members are presented. Choices include `SEPARATE`, `INLINE`, `INLINE_ABSTRACT_ONLY`. |
| `interlisGuru.documentation.headers` | `{}` | Catalogue header labels (catalog, name, kind, type, cardinality, origin, description, constraints, inherited, base). |
| `interlisGuru.templates.url` | `""` | Explicitly selected HTTPS template URL. HTTP is allowed only for a loopback test server. |
| `interlisGuru.templates.file` | `""` | Explicit absolute path to an optional local template. |
| `interlisGuru.diagram.direction` | `"RIGHT"` | Layout direction for a new diagram or an options reset. Saved views retain their direction. Choices include `RIGHT`, `LEFT`, `DOWN`, `UP`. |
| `interlisGuru.diagram.associationPresentation` | `"COMPACT_BINARY"` | Association presentation for a new diagram or an options reset. Saved views retain their presentation. Choices include `ENTITY`, `COMPACT_BINARY`. |
| `interlisGuru.diagram.deemphasizeAbstractTypes` | `true` | Use a subdued style for abstract types in new diagrams or after an options reset. Saved views retain their setting. |
