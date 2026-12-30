import { toast } from 'sonner';

// Problems stay until they are closed, solved by a later success, or left behind on another page.
const problems = new Map<string, number>();

export const clearProblems = (olderThanMs = 0) => {
  const limit = Date.now() - olderThanMs;
  problems.forEach((shownAt, message) => {
    if (shownAt > limit) return;
    toast.dismiss(message);
    problems.delete(message);
  });
};

const problem = (kind: 'warning' | 'error') => (message: string) => {
  problems.set(message, Date.now());
  toast[kind](message, { id: message, duration: Infinity, onDismiss: () => problems.delete(message) });
};

// The message is also the id, so repeating an action refreshes its toast instead of stacking copies.
export const notify = {
  success: (message: string) => {
    clearProblems();
    toast.success(message, { id: message });
  },
  info: (message: string) => void toast.info(message, { id: message }),
  warning: problem('warning'),
  error: problem('error'),
};
