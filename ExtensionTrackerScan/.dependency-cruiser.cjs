const TEST_FILE = "\\.(spec|fixture)\\.ts$";
const FRAMEWORKS = "^node_modules/(@angular|rxjs|inversify|reflect-metadata)/";

const layer = (name, comment, from, to) => ({
  name,
  comment,
  severity: "error",
  from: { pathNot: TEST_FILE, ...from },
  to,
});

module.exports = {
  forbidden: [
    layer(
      "domain-depends-on-nothing",
      "The domain only imports the domain. Move the rule into the domain, or the I/O behind a port called by a use-case.",
      { path: "^src/app/core/domain/" },
      { pathNot: "^src/app/core/domain/" },
    ),
    layer(
      "ports-speak-domain",
      "A port is written in domain terms. Translate the transport type in the gateway.",
      { path: "^src/app/core/ports/" },
      { pathNot: "^src/app/core/(domain|ports)/" },
    ),
    layer(
      "use-cases-know-no-gateway",
      "A use-case only knows the domain and the ports. Inject the port, and wire its gateway in container.ts or <feature>.providers.ts.",
      { path: "^src/app/core/use-cases/" },
      { pathNot: "^src/app/core/(domain|ports|use-cases)/" },
    ),
    layer(
      "gateways-decide-nothing",
      "A gateway translates between a technology and the domain. It calls no use-case and no Angular code.",
      { path: "^src/app/core/gateways/" },
      {
        path: [
          "^src/app/core/use-cases/",
          "^src/app/core/container",
          "^src/app/angular/",
          FRAMEWORKS,
        ],
      },
    ),
    layer(
      "core-ignores-angular",
      "The core serves the service worker, the content script and the popup. It never imports the popup.",
      { path: "^src/app/core/" },
      { path: ["^src/app/angular/", "^node_modules/(@angular|rxjs)/"] },
    ),
    layer(
      "screen-rules-are-pure",
      "service/ holds view models, screen rules and ports. It imports the core and service/, never Angular nor a gateway.",
      { path: "^src/app/angular/.+/service/" },
      { path: ["/gateways/", "/ui/", FRAMEWORKS] },
    ),
    layer(
      "ui-knows-no-gateway",
      "A page reads through a port and writes through a use-case. Wire the gateway in <feature>.providers.ts.",
      { path: "^src/app/angular/.+/ui/" },
      { path: "/gateways/" },
    ),
    layer(
      "design-system-knows-no-business",
      "Atoms and molecules know neither the core nor a feature. A component that does is an organism.",
      { path: "^src/app/angular/design-system/" },
      { path: ["^src/app/core/", "^src/app/angular/(features|shell|shared)/"] },
    ),
    layer(
      "features-ignore-each-other",
      "A feature never imports another one. Share the code through shared/ui/ or the core.",
      { path: "^src/app/angular/features/([^/]+)/" },
      {
        path: "^src/app/angular/features/",
        pathNot: "^src/app/angular/features/$1/",
      },
    ),
    layer(
      "production-code-uses-no-test-file",
      "A spec or a fixture never ships in the extension.",
      { path: "^src/" },
      { path: TEST_FILE },
    ),
    layer(
      "no-cycle",
      "Two modules that import each other are one module, or hide a third one.",
      { path: "^src/" },
      { circular: true },
    ),
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
    },
  },
};
