import angular from "angular-eslint";
import tseslint from "typescript-eslint";
import local, { restrict } from "./lint-rules.mjs";

const TESTS = ["**/*.spec.ts", "**/*.fixture.ts"];
const FRAMEWORK_FREE = [
  "src/app/core/*/{domain,use-cases,ports}/**/*.ts",
  "src/app/core/shared-kernel/**/*.ts",
  "src/app/angular/**/service/**/*.ts",
];

const UNREACHABLE_GLOBALS = ["chrome", "fetch", "localStorage"];
const banGlobals = (names, message) => [
  "error",
  ...names.map((name) => ({ name, message })),
];

const OUTSIDE_TRANSACTION =
  ":not(CallExpression[callee.property.name='perform'] CallExpression)";
const SHARED_REPOSITORY =
  "[callee.object.property.name=/^(scanRepository|suggestionsRepository|ratePromptRepository|unrecognizedSitesRepository)$/]";
const SERIES_REPOSITORY =
  "[callee.object.property.name=/^(coverRepository|watchRepository)$/]";
const DESCRIBE = "CallExpression[callee.name='describe']";
const TEST_TITLE =
  ":matches(CallExpression[callee.name='it'], CallExpression[callee.callee.object.name='it'], CallExpression[callee.tag.object.name='it']) > .arguments:first-child";

export default tseslint.config(
  {
    ignores: [
      "src/main.ts",
      "dist/",
      "node_modules/",
      "verify/.app/",
      ".angular/",
    ],
  },
  {
    files: ["src/**/*.ts"],
    extends: [tseslint.configs.base],
    processor: angular.processInlineTemplates,
    plugins: { "@angular-eslint": angular.tsPlugin, local },
    linterOptions: { noInlineConfig: true },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "no-var": "error",
      "prefer-const": "error",
      "no-param-reassign": "error",
      "func-style": ["error", "expression"],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/ban-ts-comment": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: true },
      ],
      "@typescript-eslint/prefer-readonly": "error",
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@angular-eslint/prefer-on-push-component-change-detection": "error",
      "@angular-eslint/prefer-standalone": "error",
      "@angular-eslint/prefer-inject": "error",
      "@angular-eslint/prefer-signals": "error",
      "local/glossary": "error",
      "local/no-comments": "error",
    },
  },
  {
    files: ["src/**/*.ts"],
    ignores: [...TESTS, "**/gateways/**/{console,in-memory}-*.ts"],
    rules: { "no-console": ["error", { allow: ["error"] }] },
  },
  {
    files: ["src/app/core/*/gateways/chrome-storage-*.ts"],
    rules: { "local/glossary": "off" },
  },
  {
    files: FRAMEWORK_FREE,
    ignores: TESTS,
    rules: {
      "no-restricted-globals": banGlobals(
        [...UNREACHABLE_GLOBALS, "console", "window", "document"],
        "The core reaches the outside world through a port.",
      ),
    },
  },
  restrict("inputs-from-ports", {
    files: FRAMEWORK_FREE,
    ignores: TESTS,
    selectors: [
      [
        "NewExpression[callee.name='Date'][arguments.length=0]",
        "Ask ClockPort for the time.",
      ],
      [
        "CallExpression[callee.object.name='Date'][callee.property.name='now']",
        "Ask ClockPort for the time.",
      ],
      [
        "CallExpression[callee.object.name='Math'][callee.property.name='random']",
        "Randomness is an input: pass it through a port.",
      ],
      [
        "ThrowStatement > NewExpression[callee.name='Error']",
        "Throw a class that extends Error and names the broken rule, such as ScanNotFound.",
      ],
    ],
  }),
  restrict("transaction", {
    files: ["src/app/core/*/use-cases/**/*.ts"],
    ignores: TESTS,
    selectors: [
      [
        `CallExpression${SHARED_REPOSITORY}[callee.property.name='save']${OUTSIDE_TRANSACTION}`,
        "The popup and the service worker both write it: save it inside transactions.perform().",
      ],
      [
        `CallExpression${SERIES_REPOSITORY}[callee.property.name=/^(save|update|move|remove)$/]${OUTSIDE_TRANSACTION}`,
        "The reader may delete, rename or merge the series meanwhile: inside transactions.perform(), check that the library still tracks it, then write.",
      ],
      [
        `ClassDeclaration:has(CallExpression[callee.property.name='perform']) CallExpression${SHARED_REPOSITORY}[callee.property.name='load']${OUTSIDE_TRANSACTION}`,
        "Load what you are about to save inside transactions.perform(), or another write slips in between.",
      ],
    ],
  }),
  restrict("use-case", {
    files: ["src/app/core/**/*.use-case.ts"],
    selectors: [
      [
        "ClassDeclaration[id.name!=/UseCase$/]",
        "Name the class verb + noun + UseCase, such as RateScanUseCase.",
      ],
      [
        "MethodDefinition[accessibility!='private'][key.name!=/^(constructor|execute)$/]",
        "A use-case has one public method, execute(). Another behaviour is another use-case.",
      ],
      [
        "TSParameterProperty:not([accessibility='private'][readonly=true])",
        "Ports arrive as private readonly constructor parameters.",
      ],
      [
        "MethodDefinition[accessibility='private'] CallExpression[callee.object.object.type='ThisExpression']",
        "Call the port from execute(), where the reader sees every interaction.",
      ],
    ],
  }),
  restrict("tell-dont-ask", {
    files: ["src/app/core/*/domain/**/*.ts"],
    ignores: TESTS,
    selectors: [
      [
        "MethodDefinition[kind=/^(get|set)$/]",
        "Tell, don't ask: give the aggregate a behaviour, or read its snapshot().",
      ],
    ],
  }),
  restrict("types", {
    files: ["src/**/*.ts"],
    selectors: [
      [
        "TSPropertySignature > TSTypeAnnotation > TSUnionType > TSUndefinedKeyword",
        "Write an optional property: field?: T.",
      ],
      [
        ":matches(ClassDeclaration, TSInterfaceDeclaration, TSTypeAliasDeclaration)[id.name=/(Interface|(?<!Error)Handler|Manager|Helper|Service|Facade)$/]",
        "This suffix hides the role. Name a use-case, a port, a gateway or a domain concept.",
      ],
    ],
  }),
  restrict("specs", {
    files: ["src/**/*.spec.ts"],
    selectors: [
      [
        `${TEST_TITLE}[value!=/^should /]`,
        'Name the behaviour: "should <observable effect> when <condition>".',
      ],
      [
        `${DESCRIBE} ${DESCRIBE}`,
        "Keep one flat describe: put the condition in the test title.",
      ],
      [
        `Program > VariableDeclaration:has(> VariableDeclarator[init.type='ArrowFunctionExpression']) ~ ExpressionStatement > ${DESCRIBE}`,
        "Open the file on the behaviours: move the builders after the describe.",
      ],
      [
        "Identifier[name=/^(TestBed|fireEvent|componentInstance)$/]",
        "Drive the component as its user does: render(), screen and userEvent.",
      ],
      [
        "CallExpression[callee.object.name='jest'][callee.property.name=/^(mock|doMock)$/]",
        "Pass an in-memory gateway to the constructor instead of mocking a module.",
      ],
    ],
  }),
  restrict("use-case-specs", {
    files: ["src/**/*.use-case.spec.ts"],
    selectors: [
      [
        `Program > ExpressionStatement:has(> ${DESCRIBE}) ~ ExpressionStatement > ${DESCRIBE}`,
        "One use-case, one spec, one describe.",
      ],
      [
        "CallExpression[callee.object.name='container']",
        "Build the use-case with new and in-memory gateways.",
      ],
    ],
  }),
  restrict("angular", {
    files: ["src/app/angular/**/*.ts"],
    ignores: TESTS,
    selectors: [
      [
        "Decorator[expression.callee.name='NgModule']",
        "Components are standalone: import what the template uses.",
      ],
      [
        "ImportSpecifier[imported.name='CommonModule']",
        "Use @if, @for and the single pipe you need.",
      ],
      [
        "Decorator > CallExpression > ObjectExpression > Property[key.name='standalone']",
        "Standalone is the default: delete the line.",
      ],
      [
        "Decorator[expression.callee.name='Component'] > CallExpression > ObjectExpression > Property[key.name=/^(template|styles)$/]",
        "Put the markup and the styles in their own files: templateUrl and styleUrl.",
      ],
      [
        "CallExpression[callee.name='setTimeout']",
        "Wait for the view with viewChild() and computed() or effect().",
      ],
    ],
  }),
  restrict("injection-tokens", {
    files: ["src/app/angular/**/*.ts"],
    ignores: ["src/app/angular/injection-tokens.ts"],
    selectors: [
      [
        "NewExpression[callee.name='InjectionToken']",
        "Every InjectionToken lives in angular/injection-tokens.ts.",
      ],
    ],
  }),
  restrict("only-pages-inject", {
    files: ["src/app/angular/**/*.{component,template,store}.ts"],
    selectors: [
      [
        "CallExpression[callee.name='inject'], CallExpression[callee.object.name='inject']",
        "Only a page injects. Take the value as an input() and tell the page with an output().",
      ],
    ],
  }),
  restrict("store", {
    files: ["src/app/angular/**/*.store.ts"],
    selectors: [
      [
        "PropertyDefinition[accessibility!='private'] > CallExpression[callee.name='signal']",
        "Keep the writable signal private and expose a computed() or asReadonly().",
      ],
      [
        "AwaitExpression, :function[async=true]",
        "A store does no I/O: the page awaits the use-case, then applies its result.",
      ],
    ],
  }),
  {
    files: ["src/app/angular/**/*.{component,page,template}.ts"],
    rules: {
      "no-restricted-globals": banGlobals(
        UNREACHABLE_GLOBALS,
        "The page reaches the outside world through a port.",
      ),
    },
  },
  {
    files: ["src/app/angular/**/*.{component,template}.ts"],
    rules: {
      "no-restricted-globals": banGlobals(
        [...UNREACHABLE_GLOBALS, "window"],
        "Emit an output(): the page decides.",
      ),
    },
  },
  {
    files: ["src/app/angular/{features,shell,shared}/**/*.ts"],
    ignores: TESTS,
    rules: {
      "@angular-eslint/component-selector": [
        "error",
        { type: "element", prefix: "app", style: "kebab-case" },
      ],
    },
  },
  {
    files: ["src/app/angular/design-system/**/*.ts"],
    ignores: TESTS,
    rules: {
      "@angular-eslint/component-selector": [
        "error",
        { type: "element", prefix: "ds", style: "kebab-case" },
      ],
    },
  },
  {
    files: ["src/app/**/*.html"],
    plugins: { "@angular-eslint/template": angular.templatePlugin, local },
    languageOptions: { parser: angular.templateParser },
    linterOptions: { noInlineConfig: true },
    rules: {
      "@angular-eslint/template/prefer-control-flow": "error",
      "local/no-template-comments": "error",
    },
  },
  restrict("template", {
    files: ["src/app/**/*.html"],
    selectors: [
      [
        ":not(BoundEvent) > ASTWithSource Call[args.length>0]",
        "Compute it in the view model or a computed(): this runs on every change detection.",
      ],
      [
        "Element[name!=/^(button|a|mat-.*|ds-.*|app-.*)$/] > BoundEvent[name='click']",
        "Make it a <button> or an <a href>, so the keyboard reaches it.",
      ],
    ],
  }),
);
