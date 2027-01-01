interface SavedForm<Values> {
  state: { values: Values };
  reset: (values?: Values, options?: { keepDefaultValues?: boolean }) => void;
}

/** Resets a form once its `sent` values are saved, unless the person has already typed something new. */
export const resetAfterSave = <Values>(form: SavedForm<Values>, sent: Values, next?: Values, options?: { keepDefaultValues?: boolean }) => {
  if (form.state.values === sent) form.reset(next, options);
};
