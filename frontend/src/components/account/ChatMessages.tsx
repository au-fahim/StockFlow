'use client';

import { useEffect, useRef } from 'react';
import ErrorState from '@/components/shared/ErrorState';
import type { ChatLine } from '@/types/assistant.type';

interface ChatMessagesProps {
  lines: ChatLine[];
  waiting: boolean;
  problem: unknown;
  onRetry: () => void;
}

export default function ChatMessages({ lines, waiting, problem, onRetry }: ChatMessagesProps) {
  const list = useRef<HTMLDivElement>(null);

  // The newest message is at the bottom, which a long chat pushes out of sight.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lines, waiting, problem]);

  return (
    <div ref={list} className="flex-1 space-y-2 overflow-auto text-sm" aria-live="polite">
      {lines.length === 0 && <p className="text-muted">Ask about a product price, stock, returns or your order.</p>}
      {lines.map(({ mine, text }, index) => (
        // Messages are only added at the end, so the position is a stable key.
        <p key={index} className={`whitespace-pre-line break-words rounded-2xl px-3 py-2 ${mine ? 'ml-8 bg-ink text-surface' : 'mr-8 bg-well'}`}>{text}</p>
      ))}
      {waiting && <p className="text-muted">Typing…</p>}
      {Boolean(problem) && <ErrorState error={problem} onRetry={onRetry} className="mr-8 rounded-2xl bg-well px-3 py-1" />}
    </div>
  );
}
