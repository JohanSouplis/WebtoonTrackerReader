import { text } from "node:stream/consumers";
import { refusalOf, startVerification, workingTree } from "./verification.mjs";

const stopHook = async () => {
  const { stop_hook_active } = JSON.parse(await text(process.stdin));
  if (stop_hook_active) {
    return;
  }
  const reason = refusalOf("HEAD", workingTree());
  if (reason) {
    console.log(JSON.stringify({ decision: "block", reason }));
  }
};

const prePush = async () => {
  const refusals = (await text(process.stdin))
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split(" "))
    .filter(
      ([, commit, remoteRef]) =>
        remoteRef.startsWith("refs/heads/") && !/^0+$/.test(commit),
    )
    .map(([, commit]) => refusalOf(commit))
    .filter(Boolean);
  if (refusals.length > 0) {
    console.error(`Push refusé. ${refusals[0]}`);
    process.exitCode = 1;
  }
};

const CALLERS = {
  "--start": startVerification,
  "--stop-hook": stopHook,
  "--pre-push": prePush,
};

try {
  await CALLERS[process.argv[2]]();
} catch (error) {
  console.error(
    `Impossible de savoir si l'extension a été vérifiée : ${error.message}`,
  );
  process.exitCode = 1;
}
