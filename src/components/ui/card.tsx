import type { ComponentProps } from "react";
import { cn } from "#/lib/utils";

/** Surface used by every card; padding and layout stay with the caller. */
function Card({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="card"
			className={cn(
				"rounded-lg border border-border bg-card text-card-foreground shadow-[var(--shadow)]",
				className,
			)}
			{...props}
		/>
	);
}

export { Card };
