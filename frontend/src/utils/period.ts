const DAY_MS = 86_400_000;

/** The last days up to today. The server counts days in UTC. */
export const lastDays = (days: number) => {
  const day = (ago: number) => new Date(Date.now() - ago * DAY_MS).toISOString().slice(0, 10);
  return { from: day(days - 1), to: day(0) };
};
