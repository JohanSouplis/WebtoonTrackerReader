import angular from "angular-eslint";
import tseslint from "typescript-eslint";

const TESTS = ["**/*.spec.ts", "**/*.fixture.ts"];

const noOutsideWorld = {
  "no-restricted-globals": [
    "error",
    ...["chrome", "fetch", "console", "window", "document", "localStorage"].map(
      (name) => ({
        name,
        message: "The core reaches the outside world through a port.",
      }),
    ),
  ],
  "no-restricted-syntax": [
    "error",
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: "Ask ClockPort for the time.",
    },
    {
      selector:
        "CallExpression[callee.object.name='Date'][callee.property.name='now']",
      message: "Ask ClockPort for the time.",
    },
    {
      selector:
        "CallExpression[callee.object.name='Math'][callee.property.name='random']",
      message: "Randomness is an input: pass it through a port.",
    },
  ],
};

const OUTSIDE_TRANSACTION =
  ":not(CallExpression[callee.property.name='perform'] CallExpression)";
const LIBRARY_REPOSITORY =
  "[callee.object.property.name=/^(scanRepository|suggestionsRepository)$/]";

const writesInTransaction = [
  {
    selector: `CallExpression${LIBRARY_REPOSITORY}[callee.property.name='save']${OUTSIDE_TRANSACTION}`,
    message:
      "The popup and the service worker both write the library: save it inside transactions.perform().",
  },
  {
    selector: `ClassDeclaration:has(CallExpression[callee.property.name='perform']) CallExpression${LIBRARY_REPOSITORY}[callee.property.name='load']${OUTSIDE_TRANSACTION}`,
    message:
      "Load what you are about to save inside transactions.perform(), or another write slips in between.",
  },
];

export default tseslint.config(
  { ignores: ["src/main.ts", "dist/", "node_modules/", "verify/.app/", ".angular/"] },
  {
    files: ["src/**/*.ts"],
    extends: [tseslint.configs.base],
    processor: angular.processInlineTemplates,
    plugins: { "@angular-eslint": angular.tsPlugin },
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
      "@typescript-eslint/switch-exhaustiveness-check": ["error", { considerDefaultExhaustiveForUnions: true }],
      "@typescript-eslint/prefer-readonly": "error",
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@angular-eslint/prefer-on-push-component-change-detection": "error",
      "@angular-eslint/prefer-standalone": "error",
      "@angular-eslint/prefer-inject": "error",
      "@angular-eslint/prefer-signals": "error",
    },
  },
  {
    files: ["src/app/core/*/{domain,use-cases,ports}/**/*.ts", "src/app/core/shared-kernel/**/*.ts"],
    ignores: TESTS,
    rules: noOutsideWorld,
  },
  {
    files: ["src/app/angular/**/service/**/*.ts"],
    ignores: TESTS,
    rules: noOutsideWorld,
  },
  {
    files: ["src/app/core/*/use-cases/**/*.ts"],
    ignores: TESTS,
    rules: {
      "no-restricted-syntax": [
        ...noOutsideWorld["no-restricted-syntax"],
        ...writesInTransaction,
      ],
    },
  },
  {
    files: ["src/app/core/*/domain/**/*.ts"],
    ignores: TESTS,
    rules: {
      "no-restricted-syntax": [
        ...noOutsideWorld["no-restricted-syntax"],
        {
          selector: "MethodDefinition[kind=/^(get|set)$/]",
          message:
            "Tell, don't ask: give the aggregate a behaviour, or read its snapshot().",
        },
      ],
    },
  },
);
