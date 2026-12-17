/** `--key value` pairs from a CLI argument list. A flag with no value reads as "true". */
export function readFlags(argv: readonly string[]): Record<string, string> {
  const raw: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token?.startsWith("--")) continue;
    const key = token.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      raw[key] = "true";
    } else {
      raw[key] = value;
      i += 1;
    }
  }
  return raw;
}
