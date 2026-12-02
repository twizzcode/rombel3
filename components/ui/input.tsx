import type { ComponentProps } from 'react';
import { twMerge } from 'tailwind-merge';

// shadcn/ui Input with Votify theme and native focus outline.
export function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return <input type={type} data-slot="input" className={twMerge('v-field min-w-0 disabled:opacity-50', className)} {...props} />;
}
