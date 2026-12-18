import type { ReactNode } from 'react';

export function GlassBar({ children }: { children: ReactNode }) {
  return <div className="glass-bar">{children}</div>;
}
