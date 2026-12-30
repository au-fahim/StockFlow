/** Attributes are free-form JSON; people edit them as "Name: value" lines. */
export const formatAttributes = (attributes: Record<string, unknown> | null | undefined, separator = ', ') =>
  Object.entries(attributes ?? {})
    .map(([name, value]) => `${name}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(separator);

const parseValue = (value: string): unknown => {
  // Keep plain text as text; only restore lists and objects written by formatAttributes.
  if (!/^[[{]/.test(value)) return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

export const parseAttributes = (input: string): Record<string, unknown> | null => {
  const lines = input.split('\n').map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return null;
  return Object.fromEntries(
    lines.map((line) => {
      const colon = line.indexOf(':');
      if (colon < 1) throw new Error(`Write the attribute “${line}” as Name: value.`);
      return [line.slice(0, colon).trim(), parseValue(line.slice(colon + 1).trim())];
    }),
  );
};
