import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { twMerge } from 'tailwind-merge';

const buttonVariants = cva('v-btn', {
  variants: { variant: { default: 'v-primary', outline: 'v-outline' } },
  defaultVariants: { variant: 'default' },
});

// shadcn/ui Radix Button, trimmed to variants in use.
export function Button({ className, variant = 'default', asChild = false, ...props }: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp data-slot="button" data-variant={variant} className={twMerge(buttonVariants({ variant }), className)} {...props} />;
}
