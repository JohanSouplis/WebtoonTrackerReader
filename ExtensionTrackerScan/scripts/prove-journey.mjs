import { spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import {
  APP,
  FOLDER,
  git,
  isExtensionCode,
  PLAYWRIGHT,
  specsIn,
} from "./verification.mjs";

const BUILD = "dist/extension-tracker-scan/browser";
const LABEL = "sans effet visible";
const JOURNEY = /^verify\/extension\/[^/]+\.journey\.ts$/;
const RETRIES_ON_OLD_CODE = 2;
const FAILED = ["failed", "timedOut"];
const IN_FRENCH = {
  passed: "réussit",
  failed: "échoue",
  "not started": "n'a pas démarré",
  "not run": "pas lancé",
};

const {
  values: { plan: isPlanOnly },
  positionals: [base = "origin/main"],
} = parseArgs({
  options: { plan: { type: "boolean" } },
  allowPositionals: true,
});

const stopping = new AbortController();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stopping.abort());
}

const tellGithub = (file, text) => {
  if (file) {
    appendFileSync(file, text);
  }
};

const say = (message) => {
  console.log(`\n${message}`);
  tellGithub(process.env.GITHUB_STEP_SUMMARY, `${message}\n\n`);
};

const run = (command, args, options) =>
  new Promise((resolve, reject) => {
    spawn(command, args, {
      stdio: "inherit",
      signal: stopping.signal,
      ...options,
    })
      .once("error", reject)
      .once("exit", resolve);
  });

const npm = async (args, cwd, failure) => {
  const status = await run("npm", args, {
    cwd,
    shell: process.platform === "win32",
  });
  if (status !== 0) {
    throw new Error(
      `${failure} Les parcours n'ont pas été lancés : ce n'est pas une preuve.`,
    );
  }
};

const mergeBaseWith = (ref) => {
  try {
    return git(["merge-base", ref, "HEAD"]);
  } catch {
    throw new Error(
      `Impossible de comparer avec ${ref}. Lance « git fetch origin » puis recommence.`,
    );
  }
};

const changedSince = (commit, ...options) =>
  git([
    "diff",
    "--name-only",
    "--no-renames",
    ...options,
    `--relative=${FOLDER}`,
    "-z",
    commit,
    "HEAD",
  ])
    .split("\0")
    .filter(Boolean);

const outcomeOf = ({ tests }) => {
  const attempts = tests.flatMap(({ results }) => results);
  if (attempts.some(({ status }) => status === "passed")) {
    return "passed";
  }
  const hasFailedEachTime =
    attempts.length > 0 &&
    attempts.every(
      ({ status, annotations }) =>
        FAILED.includes(status) &&
        annotations.some(({ type }) => type === "extension started"),
    );
  return hasFailedEachTime ? "failed" : "not started";
};

const play = async (files, { build, evidence, retries, report }) => {
  await run(
    process.execPath,
    [
      ...PLAYWRIGHT,
      ...files.map((path) => `/${basename(path).replaceAll(".", "\\.")}`),
      "--trace=off",
      `--retries=${retries}`,
      "--reporter=list,json",
    ],
    {
      cwd: APP,
      env: {
        ...process.env,
        EXTENSION_BUILD: build,
        EXTENSION_EVIDENCE: evidence,
        PLAYWRIGHT_JSON_OUTPUT_FILE: report,
      },
    },
  );
  const result = JSON.parse(readFileSync(report, "utf8"));
  return {
    errors: result.errors.map(({ message }) => message),
    outcomes: specsIn(result).map((spec) => ({
      id: spec.id,
      title: spec.title,
      outcome: outcomeOf(spec),
    })),
  };
};

const sayResults = (journeys) =>
  say(
    [
      "| Parcours | Ancien code | Nouveau code |",
      "|---|---|---|",
      ...journeys.map(
        ({ title, before, after }) =>
          `| ${title.replaceAll("|", "\\|")} | ${IN_FRENCH[before]} | ${IN_FRENCH[after]} |`,
      ),
    ].join("\n"),
  );

const playOldCode = async (files, app, temporary) => {
  await npm(["ci"], app, "L'ancien code ne s'installe pas.");
  await npm(["run", "verify:build"], app, "L'ancien code ne se construit pas.");
  const evidence = join(APP, "verify/.evidence-before");
  rmSync(evidence, { recursive: true, force: true });
  const { errors, outcomes } = await play(files, {
    build: join(app, BUILD),
    evidence,
    retries: RETRIES_ON_OLD_CODE,
    report: join(temporary, "before.json"),
  });
  const journeys = outcomes.map(({ outcome, ...journey }) => ({
    ...journey,
    before: outcome,
    after: "not run",
  }));
  if (journeys.some(({ before }) => before === "failed")) {
    return journeys;
  }
  sayResults(journeys);
  const hasPlayedAll =
    journeys.length > 0 && journeys.every(({ before }) => before === "passed");
  throw new Error(
    hasPlayedAll
      ? "Refusé : ces parcours réussissent déjà sur l'ancien code, donc ils ne prouvent pas le changement. Il en faut un qui échoue sur l'ancien code et réussit sur le nouveau."
      : `Les parcours n'ont pas pu démarrer sur l'ancien code : ce n'est pas une preuve.\n${errors.join("\n")}`,
  );
};

const playNewCode = async (files, journeys, temporary) => {
  await npm(
    ["run", "verify:build"],
    APP,
    "Le nouveau code ne se construit pas.",
  );
  const { errors, outcomes } = await play(files, {
    build: join(APP, BUILD),
    evidence: join(APP, "verify/.evidence"),
    retries: 0,
    report: join(temporary, "after.json"),
  });
  const played = journeys.map((journey) => ({
    ...journey,
    after: outcomes.find(({ id }) => id === journey.id)?.outcome ?? "not run",
  }));
  sayResults(played);
  if (played.some(({ after }) => after !== "passed")) {
    throw new Error(
      `Refusé : tous ces parcours doivent réussir sur le nouveau code.\n${errors.join("\n")}`,
    );
  }
};

const compare = async (oldCommit, files) => {
  const temporary = mkdtempSync(join(tmpdir(), "scan-tracker-"));
  const oldCheckout = join(temporary, "old");
  git(["worktree", "add", "--detach", oldCheckout, oldCommit]);
  try {
    const journeys = await playOldCode(
      files,
      join(oldCheckout, FOLDER),
      temporary,
    );
    await playNewCode(files, journeys, temporary);
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5 });
    git(["worktree", "remove", "--force", oldCheckout]);
  }
};

const prove = async () => {
  const oldCommit = mergeBaseWith(base);
  if (!changedSince(oldCommit).some(isExtensionCode)) {
    say("Rien à prouver : aucun commit ne change le code de l'extension.");
    return;
  }
  if (process.env.NO_VISIBLE_EFFECT === "true") {
    say(`Rien à prouver : Johan a mis le label « ${LABEL} ».`);
    return;
  }
  const files = changedSince(oldCommit, "--diff-filter=AM").filter((path) =>
    JOURNEY.test(path),
  );
  if (files.length === 0) {
    throw new Error(
      `Refusé : le code de l'extension change, mais aucun parcours ne le montre.
Ajoute ou modifie un parcours dans ${FOLDER}/verify/extension/ : il doit échouer sur l'ancien code et réussir sur le nouveau.
Si le lecteur ne voit aucune différence, demande à Johan de mettre le label « ${LABEL} ».`,
    );
  }
  if (isPlanOnly) {
    say(`À prouver avec : ${files.join(", ")}`);
    tellGithub(process.env.GITHUB_OUTPUT, "proof=needed\n");
    return;
  }
  if (git(["status", "--porcelain", "--", FOLDER])) {
    throw new Error(
      "Des changements ne sont pas commités. Commite-les : la preuve compare deux commits.",
    );
  }
  if (!existsSync(PLAYWRIGHT[0])) {
    throw new Error(`Playwright manque. Lance « npm ci » dans ${FOLDER}/.`);
  }
  await compare(oldCommit, files);
  say(
    "Prouvé : un parcours échoue sur l'ancien code, et tous réussissent sur le nouveau.",
  );
};

try {
  await prove();
} catch (error) {
  say(stopping.signal.aborted ? "Arrêté avant la fin." : error.message);
  process.exitCode = 1;
}
