'use client';

import { Glass } from '@samasante/liquid-glass';

export function GlassBar({ children }: { children: React.ReactNode }) {
  return <Glass className="glass-bar">{children}</Glass>;
}
