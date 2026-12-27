const contextMap = require("./context-map.cjs");

const CORE = "^src/app/core/";
const TEST_FILE = "\\.(spec|fixture)\\.ts$";
const FRAMEWORKS = "^node_modules/(@angular|rxjs|inversify|reflect-metadata)/";

const layer = (name, comment, from, to) => ({
  name,
  comment,
  severity: "error",
  from: { pathNot: TEST_FILE, ...from },
  to,
});

const { "*": everyone, ...contexts } = contextMap;

const allowedFor = (context) => [
  `${CORE}(shared-kernel|${context})/`,
  ...Object.entries({ ...everyone, ...contexts[context] }).map(
    ([upstream, published]) =>
      `${CORE}${upstream}/(${published.join("|")})(\\.port)?\\.ts$`,
  ),
];

const contextRules = Object.keys(contexts).map((context) =>
  layer(
    `context-${context}`,
    `${context} only uses what context-map.cjs lets it use. Read the published file of the other context, or change the map with its reason in docs/standards/core/context-map.md.`,
    { path: `${CORE}${context}/`, pathNot: [TEST_FILE, "/gateways/"] },
    { path: CORE, pathNot: allowedFor(context) },
  ),
);

module.exports = {
  forbidden: [
    ...contextRules,
    layer(
      "gateways-serve-their-context",
      "A gateway knows its context, the contexts that one uses, and the platform. It never opens the storage of another context.",
      { path: "^src/app/core/([^/]+)/gateways/", pathNot: [TEST_FILE, "/in-memory/"] },
      {
        path: "^src/app/core/[^/]+/(gateways|use-cases)/",
        pathNot: "^src/app/core/($1|platform)/gateways/",
      },
    ),
    layer(
      "every-core-file-has-a-context",
      "A core file lives in a context of context-map.cjs, in shared-kernel/ or in platform/.",
      { path: "^src/" },
      {
        path: CORE,
        pathNot: `${CORE}(container\\.ts$|(shared-kernel|platform|${Object.keys(contexts).join("|")})/)`,
      },
    ),
    layer(
      "shared-kernel-stands-alone",
      "The shared kernel holds immutable values every context means the same way. It imports nothing.",
      { path: "^src/app/core/shared-kernel/" },
      { pathNot: "^src/app/core/shared-kernel/" },
    ),
    layer(
      "platform-knows-no-business",
      "The clock, the timer and the lock know no context.",
      { path: "^src/app/core/platform/" },
      { path: CORE, pathNot: "^src/app/core/platform/" },
    ),
    layer(
      "domain-depends-on-nothing",
      "The domain only imports the domain. Move the rule into the domain, or the I/O behind a port called by a use-case.",
      { path: "^src/app/core/[^/]+/domain/" },
      { pathNot: "^src/app/core/([^/]+/domain|shared-kernel)/" },
    ),
    layer(
      "ports-speak-domain",
      "A port is written in domain terms. Translate the transport type in the gateway.",
      { path: "^src/app/core/[^/]+/ports/" },
      { pathNot: "^src/app/core/([^/]+/(domain|ports)|shared-kernel)/" },
    ),
    layer(
      "use-cases-know-no-gateway",
      "A use-case only knows the domain and the ports. Inject the port, and wire its gateway in container.ts or <feature>.providers.ts.",
      { path: "^src/app/core/[^/]+/use-cases/" },
      { pathNot: "^src/app/core/([^/]+/(domain|ports|use-cases)|shared-kernel)/" },
    ),
    layer(
      "gateways-decide-nothing",
      "A gateway translates between a technology and the domain. It calls no use-case and no Angular code.",
      { path: "^src/app/core/[^/]+/gateways/" },
      {
        path: [
          "^src/app/core/[^/]+/use-cases/",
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
      "only-roots-choose-a-gateway",
      "Only a composition root picks a gateway: wire it in <feature>.providers.ts and inject the port.",
      {
        path: "^src/app/angular/",
        pathNot: [TEST_FILE, "/gateways/", "\\.providers\\.ts$"],
      },
      { path: "/gateways/" },
    ),
    layer(
      "only-providers-read-the-environment",
      "environment.production chooses between the Chrome and the in-memory gateways, in <feature>.providers.ts only.",
      { path: "^src/", pathNot: [TEST_FILE, "\\.providers\\.ts$", "^src/main\\.ts$"] },
      { path: "^src/environments/" },
    ),
    layer(
      "only-the-container-knows-inversify",
      "core/container.ts builds the use-cases of the service worker. Everything else is a plain class.",
      { path: "^src/", pathNot: [TEST_FILE, "^src/app/core/container\\.ts$"] },
      { path: "^node_modules/inversify/" },
    ),
    layer(
      "only-the-service-worker-uses-the-container",
      "The popup and the content script wire their own gateways: the container belongs to background.ts.",
      { path: "^src/", pathNot: [TEST_FILE, "^src/background\\.ts$"] },
      { path: "^src/app/core/container\\.ts$" },
    ),
    layer(
      "the-service-worker-uses-no-double",
      "An in-memory gateway forgets everything when the service worker stops. Wire the Chrome one.",
      { path: "^src/([^/]+|app/core/container)\\.ts$" },
      { path: "/in-memory/" },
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
