import React from 'react';
import { BadgeCheck } from 'lucide-react';

interface VerifiedBadgeProps {
  isVerified?: boolean;
  badgeType?: 'blue' | 'gold' | 'silver' | string;
  size?: number;
  className?: string;
}

export default function VerifiedBadge({
  isVerified,
  badgeType = 'blue',
  size = 15,
  className = '',
}: VerifiedBadgeProps) {
  if (!isVerified) return null;

  const colorClass =
    badgeType === 'gold'
      ? 'text-amber-500'
      : badgeType === 'silver'
      ? 'text-slate-400 dark:text-slate-300'
      : 'text-[#1769FF]';

  const label =
    badgeType === 'gold'
      ? 'Verified organization'
      : badgeType === 'silver'
      ? 'Verified official account'
      : 'Verified account';

  return (
    <BadgeCheck
      size={size}
      className={`${colorClass} shrink-0 ${className}`.trim()}
      aria-label={label}
    />
  );
}
