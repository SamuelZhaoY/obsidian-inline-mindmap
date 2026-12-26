// Lints the plugin with the rules the Obsidian community directory's scanner uses.
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
	// Build output and Node build scripts are not plugin code.
	globalIgnores(["node_modules", "main.js", "esbuild.config.mjs", "scripts"]),
	...obsidianmd.configs.recommended,
	{
		languageOptions: {
			parserOptions: {
				projectService: {
					allowDefaultProject: ["eslint.config.mjs"],
				},
			},
		},
	},
	{
		// node:test's test() returns a promise that the test runner awaits itself.
		files: ["tests/**/*.ts"],
		rules: {
			"@typescript-eslint/no-floating-promises": [
				"error",
				{ allowForKnownSafeCalls: [{ from: "package", package: "node:test", name: ["test"] }] },
			],
		},
	},
]);
