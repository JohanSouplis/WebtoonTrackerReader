module.exports = {
  projects: [
    {
      displayName: "conventions",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["<rootDir>/conventions/**/*.spec.ts"],
    },
    {
      displayName: "core",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["<rootDir>/src/app/core/**/*.spec.ts"],
    },
    {
      displayName: "entry-points",
      preset: "ts-jest",
      testEnvironment: "jest-preset-angular/environments/jest-jsdom-env",
      testMatch: ["<rootDir>/src/*.spec.ts"],
    },
    {
      displayName: "relay",
      preset: "ts-jest",
      testEnvironment: "node",
      testMatch: ["<rootDir>/relay/**/*.spec.ts"],
    },
    {
      displayName: "angular",
      preset: "jest-preset-angular",
      testEnvironment: "jest-preset-angular/environments/jest-jsdom-env",
      setupFilesAfterEnv: ["<rootDir>/src/test-setup.ts"],
      testMatch: ["<rootDir>/src/app/angular/**/*.spec.ts"],
      transform: {
        "^.+\\.(ts|mjs|js|html)$": [
          "jest-preset-angular",
          {
            tsconfig: "<rootDir>/tsconfig.spec.json",
            stringifyContentPathRegex: "\\.(html|svg)$",
          },
        ],
      },
    },
  ],
};
