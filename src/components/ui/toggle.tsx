import { cva, type VariantProps } from "class-variance-authority";
import { Toggle as TogglePrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "#/lib/utils";

const toggleVariants = cva(
	"inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs text-muted-foreground outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-card data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_4px_var(--control-shadow)] max-sm:px-2",
	{ variants: {}, defaultVariants: {} },
);

function Toggle({
	className,
	...props
}: ComponentProps<typeof TogglePrimitive.Root> &
	VariantProps<typeof toggleVariants>) {
	return (
		<TogglePrimitive.Root
			data-slot="toggle"
			data-pill
			className={cn(toggleVariants(), className)}
			{...props}
		/>
	);
}

export { Toggle, toggleVariants };
