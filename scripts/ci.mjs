import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
// No production credentials, live provider calls or persistent state in CI.
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  SystemRoot: process.env.SystemRoot,
  DB_FILE: ":memory:",
  LOCAL_AI: "off",
};
const files = readdirSync("tests")
  .filter((n) => n.endsWith(".test.mjs"))
  .map((n) => "tests/" + n);
const result = spawnSync(process.execPath, ["--test", ...files], {
  stdio: "inherit",
  env,
});
process.exitCode = result.status ?? 1;
