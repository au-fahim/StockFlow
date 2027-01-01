import { errorMessage } from '@/libs/api';

interface ErrorStateProps {
  error: unknown;
  onRetry: () => void;
  className?: string;
}

/** Shown in place of data that could not be loaded. */
export default function ErrorState({ error, onRetry, className = '' }: ErrorStateProps) {
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-sm ${className}`}>
      <p className="min-w-0 break-words">{errorMessage(error)}</p>
      <button type="button" onClick={onRetry} className="min-h-11 font-semibold underline">Try again</button>
    </div>
  );
}
