/**
 * Compares the texts of the game in both languages with the code.
 *
 *   yarn translations:check
 *
 * Fails when a text is missing. A text that nobody seems to use is only shown.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const LANGUAGES = ["uk", "en"];
/** The servers answer with the keys of the texts. */
const CODE = ["client/src", "server/src", "online_server/src"];

const PLURAL = /_(zero|one|two|few|many|other)$/;

const flatten = (texts, prefix = "") =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? flatten(value, `${prefix}${key}.`)
      : [`${prefix}${key}`.replace(PLURAL, "")],
  );

const readKeys = (language) => {
  const file = `client/public/locales/${language}/translation.json`;
  return new Set(
    flatten(JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"))),
  );
};

const readCode = (folder) =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) return readCode(file);
    return /\.tsx?$/.test(entry.name) && !/\.spec\.ts$/.test(entry.name)
      ? [fs.readFileSync(file, "utf8")]
      : [];
  });

const findAll = (text, pattern) =>
  [...text.matchAll(pattern)].map(([, found]) => found);

const code = CODE.flatMap((folder) => readCode(path.join(ROOT, folder))).join(
  "\n",
);
const literals = new Set(findAll(code, /["'`]([\w.-]+)["'`]/g));
const asked = findAll(code, /(?<!\w)t\(\s*["'`]([\w.-]+)["'`]/g);

/** `fish.${id}.name` may be any key that begins and ends like this. */
const patterns = findAll(code, /`((?:[\w.-]|\$\{[^{}]*\})+)`/g)
  .map((template) => template.split(/\$\{[^{}]*\}/))
  .filter((parts) => parts.length > 1 && parts.join("").length > 1)
  .map(
    (parts) =>
      new RegExp(`^${parts.map((p) => p.replace(/\./g, "\\.")).join(".+")}$`),
  );

const keys = Object.fromEntries(LANGUAGES.map((l) => [l, readKeys(l)]));
const allKeys = new Set(LANGUAGES.flatMap((l) => [...keys[l]]));

const missing = [...new Set([...allKeys, ...asked])].flatMap((key) =>
  LANGUAGES.filter((l) => !keys[l].has(key)).map((l) => `${l}: ${key}`),
);
const unused = [...allKeys].filter(
  (key) => !literals.has(key) && !patterns.some((p) => p.test(key)),
);

const report = (title, list) => {
  console.log(`${title}: ${list.length}`);
  for (const line of list.sort()) console.log(`  ${line}`);
};
report("Missing texts", missing);
report("Texts nobody seems to use", unused);

process.exitCode = missing.length > 0 ? 1 : 0;
