import { Toggle } from "#/components/ui/toggle";
import { cn } from "#/lib/utils";

export interface SegmentedOption<T extends string> {
	id: T;
	label: string;
	disabled?: boolean;
}

/**
 * Single-choice control built from shadcn Toggles. Keeps the one-button-pressed
 * semantics (`aria-pressed`) the dashboard already exposes.
 */
export function Segmented<T extends string>({
	label,
	options,
	value,
	onValueChange,
	className,
}: {
	label: string;
	options: readonly SegmentedOption<T>[];
	value: T;
	onValueChange: (value: T) => void;
	className?: string;
}) {
	return (
		<fieldset
			data-pill
			aria-label={label}
			className={cn(
				"m-0 inline-flex min-w-0 shrink-0 rounded-full border-0 bg-muted p-[3px]",
				className,
			)}
		>
			{options.map((option) => (
				<Toggle
					key={option.id}
					pressed={value === option.id}
					disabled={option.disabled}
					onPressedChange={() => onValueChange(option.id)}
				>
					{option.label}
				</Toggle>
			))}
		</fieldset>
	);
}
