import React from 'react';

export function PaperPlane({ size = 24, className = '', color = 'currentColor', strokeWidth = 2 }: { size?: number, className?: string, color?: string, strokeWidth?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m22 2-7 20-4-9-9-4Z" />
    </svg>
  );
}
