/**
 * Runs notifications and events after a transaction has committed. The data is already saved,
 * so a failure here is logged and must not turn a successful request into an error.
 */
export async function afterCommit(...tasks: (() => unknown)[]) {
  for (const task of tasks) {
    try {
      await task();
    } catch (error) {
      console.error('After-commit task failed:', error);
    }
  }
}
