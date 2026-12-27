import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const FOLDER = basename(APP);
const REPOSITORY = dirname(APP);
const RECORD = join(APP, "verify/.verified.json");

export const PLAYWRIGHT = [
  join(APP, "node_modules/@playwright/test/cli.js"),
  "test",
  "-c",
  "verify/extension/playwright.config.ts",
];

const TEST_ONLY = /^src\/(.*\.(spec|fixture)\.ts|test-setup\.ts)$/;

const BUILD_AND_JOURNEYS =
  /^(verify\/extension\/|angular\.json$|webpack\.[^/]*\.js$|tsconfig(\.app|\.worker)?\.json$|package-lock\.json$)/;

export const isExtensionCode = (path) =>
  path.startsWith("src/") && !TEST_ONLY.test(path);

export const git = (args, env = {}) =>
  execFileSync("git", args, {
    cwd: REPOSITORY,
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: Infinity,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

export const specsIn = ({ suites = [], specs = [] }) => [
  ...specs,
  ...suites.flatMap(specsIn),
];

const fingerprintOf = (tree) => {
  const entries = git(["ls-tree", "-r", "-z", `${tree}:${FOLDER}`])
    .split("\0")
    .filter((entry) => {
      const path = entry.slice(entry.indexOf("\t") + 1);
      return isExtensionCode(path) || BUILD_AND_JOURNEYS.test(path);
    });
  return createHash("sha256").update(entries.join("\0")).digest("hex");
};

export const workingTree = () => {
  const folder = mkdtempSync(join(tmpdir(), "scan-tracker-index-"));
  const index = join(folder, "index");
  try {
    copyFileSync(
      resolve(REPOSITORY, git(["rev-parse", "--git-path", "index"])),
      index,
    );
    git(["add", "-A"], { GIT_INDEX_FILE: index });
    return git(["write-tree"], { GIT_INDEX_FILE: index });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

const mainFingerprintFor = (commit) => {
  try {
    return fingerprintOf(git(["merge-base", "origin/main", commit]));
  } catch {
    return undefined;
  }
};

const record = () =>
  existsSync(RECORD)
    ? JSON.parse(readFileSync(RECORD, "utf8"))
    : { journeys: {}, passed: [] };

const save = (verification) => {
  writeFileSync(`${RECORD}.new`, JSON.stringify(verification, null, 2));
  renameSync(`${RECORD}.new`, RECORD);
};

const listedJourneys = () => {
  const { stdout, stderr } = spawnSync(
    process.execPath,
    [...PLAYWRIGHT, "--list", "--reporter=json"],
    { cwd: APP, encoding: "utf8", maxBuffer: Infinity },
  );
  if (!stdout) {
    throw new Error(stderr);
  }
  const report = JSON.parse(stdout);
  if (report.errors.length > 0) {
    throw new Error(report.errors.map(({ message }) => message).join("\n"));
  }
  return Object.fromEntries(
    specsIn(report).map(({ id, title }) => [id, title]),
  );
};

export const startVerification = () => {
  const fingerprint = fingerprintOf(workingTree());
  if (record().fingerprint !== fingerprint) {
    save({ fingerprint, journeys: listedJourneys(), passed: [] });
  }
};

export const isVerifyingThisCode = () =>
  record().fingerprint === fingerprintOf(workingTree());

export const recordJourney = (id, hasPassed) => {
  const verification = record();
  const others = verification.passed.filter((passed) => passed !== id);
  save({ ...verification, passed: hasPassed ? [...others, id] : others });
};

export const refusalOf = (commit, tree = commit) => {
  const fingerprint = fingerprintOf(tree);
  if (fingerprint === mainFingerprintFor(commit)) {
    return undefined;
  }
  const verification = record();
  if (verification.fingerprint !== fingerprint) {
    return refusal(["tous : ce code n'a encore été essayé par aucun parcours"]);
  }
  const missing = Object.entries(verification.journeys)
    .filter(([id]) => !verification.passed.includes(id))
    .map(([, title]) => title);
  return missing.length > 0 ? refusal(missing) : undefined;
};

const refusal = (missing) =>
  `L'extension a changé, mais ce changement n'a pas été essayé dans la vraie extension.
1. Depuis ${FOLDER}/, lance « npm run verify:extension -- --trace off ». Dans un conteneur Claude, préfixe par PW_CHROMIUM_PATH=/opt/pw-browsers/chromium.
2. Ouvre les images de ${FOLDER}/verify/.evidence/ et regarde ce que voit le lecteur.
Un parcours déjà réussi sur ce code compte encore : ajoute -g "titre" pour ne relancer que ceux qui manquent.
Parcours qui manquent :
${missing.map((title) => `- ${title}`).join("\n")}`;
