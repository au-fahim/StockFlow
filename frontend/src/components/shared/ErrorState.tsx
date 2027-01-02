import { errorMessage } from '@/libs/api';

interface ErrorStateProps {
  error: unknown;
  /** Replaces the message of the error when that alone does not say what is missing. */
  message?: string;
  onRetry: () => void;
  className?: string;
}

/** Shown in place of data that could not be loaded. */
export default function ErrorState({ error, message, onRetry, className = '' }: ErrorStateProps) {
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-sm ${className}`}>
      <p className="min-w-0 break-words">{message ?? errorMessage(error)}</p>
      <button type="button" onClick={onRetry} className="min-h-11 font-semibold underline">Try again</button>
    </div>
  );
}
