/** Text that would not survive a line-based edit is written as JSON, like every non-text value. */
const formatValue = (value: unknown) =>
  typeof value === 'string' && !/^[[{"]|[\r\n]/.test(value) ? value : JSON.stringify(value);

const formatLine = ([name, value]: [string, unknown]) => `${name}: ${formatValue(value)}`;

/** Attributes are free-form JSON; people edit them as "Name: value" lines. */
export const formatAttributes = (attributes: Record<string, unknown> | null | undefined, separator = ', ') =>
  Object.entries(attributes ?? {}).map(formatLine).join(separator);

const parseValue = (value: string): unknown => {
  // Keep plain text as text; only restore lists, objects and quoted text written by formatAttributes.
  if (!/^[[{"]/.test(value)) return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

/** Lines that were not edited keep their original value, so numbers, null and booleans are not turned into text. */
export const parseAttributes = (input: string, original?: Record<string, unknown> | null): Record<string, unknown> | null => {
  const lines = input.split('\n').map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return null;
  const unchanged = new Map(Object.entries(original ?? {}).map((entry) => [formatLine(entry).trim(), entry]));
  return Object.fromEntries(
    lines.map((line) => {
      const kept = unchanged.get(line);
      if (kept) return kept;
      const colon = line.indexOf(':');
      if (colon < 1) throw new Error(`Write the attribute “${line}” as Name: value.`);
      return [line.slice(0, colon).trim(), parseValue(line.slice(colon + 1).trim())];
    }),
  );
};
