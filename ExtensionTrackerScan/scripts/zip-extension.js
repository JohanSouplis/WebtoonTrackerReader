const fs = require("fs");
const path = require("path");
const AdmZip = require("adm-zip");

const manifestPath = path.join(
  __dirname,
  "../dist/extension-tracker-scan/browser/manifest.json"
);
if (!fs.existsSync(manifestPath)) {
  console.error("manifest.json introuvable. Vérifiez le chemin.");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
const version = manifest.version;

const zip = new AdmZip();
const sourceDir = path.join(
  __dirname,
  "../dist/extension-tracker-scan/browser"
);

const scripts = fs
  .readdirSync(sourceDir, { recursive: true })
  .filter((file) => file.endsWith(".js"))
  .map((file) => fs.readFileSync(path.join(sourceDir, file), "utf-8"));
if (scripts.some((script) => script.includes("relay.invalid"))) {
  console.error(
    "Le relais Discord n'est pas configuré. Mettez son origine dans RELAY_ORIGIN (src/app/core/gateways/discord-relay.ts), puis relancez npm run build.",
  );
  process.exit(1);
}
if (scripts.some((script) => script.includes("discord.com/api/webhooks"))) {
  console.error(
    "L'extension contient une adresse de webhook Discord, que tout le monde pourrait lire. Retirez-la, puis relancez npm run build.",
  );
  process.exit(1);
}

zip.addLocalFolder(sourceDir);

const outputFileName = `Extension_${version}.zip`;
const outputPath = path.join(__dirname, "../", outputFileName);

zip.writeZip(outputPath);
console.log(`Archive créée à la racine du projet : ${outputFileName}`);
