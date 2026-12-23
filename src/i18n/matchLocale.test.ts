import { matchLocale } from "./index";

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(matchLocale(["fr-FR"]) === "fr", "french");
assert(matchLocale(["en-GB"]) === "en", "english");
assert(matchLocale(["es-MX"]) === "es", "spanish");
assert(matchLocale(["de-DE"]) === "de", "german");
assert(matchLocale(["it-IT"]) === "it", "italian");
assert(matchLocale(["pt-BR"]) === "pt", "portuguese");
assert(matchLocale(["nb-NO"]) === "no", "norwegian bokmal");
assert(matchLocale(["ja-JP"]) === "en", "unsupported defaults to english");
assert(matchLocale(["ja-JP", "fr-FR"]) === "fr", "falls through to next preferred language");
assert(matchLocale([]) === "en", "empty defaults to english");

console.log("matchLocale tests ok");
