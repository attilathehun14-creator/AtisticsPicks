import { cn } from '@/lib/utils';
import { cva } from 'class-variance-authority';
import React from 'react';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground hover:bg-primary/80',
        secondary:
          'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        destructive:
          'border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80',
        outline: 'text-foreground',
        success: 'border-transparent bg-green-500/15 text-green-400 hover:bg-green-500/25 border-green-500/20',
        whatsapp: 'border-transparent bg-green-600 text-white hover:bg-green-700 text-[10px]',
        delux: 'border-transparent bg-red-600 text-white hover:bg-red-700 text-[10px]',
        free: 'border-transparent bg-blue-600 text-white hover:bg-blue-700 text-[10px]',
        signature: 'border-transparent bg-yellow-500 text-black hover:bg-yellow-600 text-[10px] font-bold',
        whatsappSpecialRoll: 'border-transparent bg-orange-500 text-white hover:bg-orange-600 text-[10px] font-bold',
        whatsappSpecial: 'border-transparent bg-[#008080] text-white hover:bg-[#006666] text-[10px] font-bold',
        freeCategory: 'border-transparent bg-[#006400] text-white hover:bg-[#004f00] text-[10px] font-bold',
        monthly: 'border-transparent bg-blue-600 text-white hover:bg-blue-700 text-[10px] font-bold',
        nbaWhatsappSpecial: 'border-transparent bg-orange-600 text-white hover:bg-orange-700 text-[10px] font-bold',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

function Badge({ className, variant, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };