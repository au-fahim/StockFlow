"use client";

import { LazyMotion, MotionConfig } from 'framer-motion';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Notifications from '@/components/ui/Notifications';

// Animation features are code-split and fetched after the page is interactive.
const loadMotionFeatures = () => import('@/libs/motion-features').then((mod) => mod.default);

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    // strict: throws if any component imports the full `motion` instead of the lightweight `m`.
    <LazyMotion features={loadMotionFeatures} strict>
      {/* "user" honours the OS reduce-motion setting for every framer-motion animation. */}
      <MotionConfig reducedMotion="user">
        {children}
        <Notifications />
        <ConfirmDialog />
      </MotionConfig>
    </LazyMotion>
  );
}
