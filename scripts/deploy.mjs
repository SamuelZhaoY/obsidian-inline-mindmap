// Copies the built plugin into a local vault for testing.
// The vault path comes from the OBSIDIAN_VAULT environment variable, or from a
// git-ignored `.vault-path` file in the project root (one line: the vault folder).
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));

let vault = process.env.OBSIDIAN_VAULT;
const pathFile = join(root, ".vault-path");
if (!vault && existsSync(pathFile)) {
	vault = readFileSync(pathFile, "utf8").trim();
}
if (!vault) {
	console.error("Set OBSIDIAN_VAULT or create a .vault-path file with the vault folder.");
	process.exit(1);
}
if (!existsSync(join(vault, ".obsidian"))) {
	console.error(`Not an Obsidian vault (no .obsidian folder): ${vault}`);
	process.exit(1);
}

const target = join(vault, ".obsidian", "plugins", manifest.id);
mkdirSync(target, { recursive: true });
for (const file of ["main.js", "manifest.json", "styles.css"]) {
	copyFileSync(join(root, file), join(target, file));
}
console.log(`Deployed ${manifest.id} ${manifest.version} to ${target}`);
