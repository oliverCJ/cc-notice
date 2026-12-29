import { useId, type ComponentPropsWithoutRef } from 'react';
import { RotateCcw, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// 弹出层使用应用主题，避免 WebView 的原生菜单覆盖深色背景和选中态。
export function PetSelect<T extends string>({
  label,
  options,
  value,
  onSelect,
  disabled = false,
  compact = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onSelect: (value: T) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const selected = options.find((o) => o.value === value);
  return (
    <div className="grid min-w-0 gap-1.5">
      {!compact && <span className="text-xs font-medium text-muted-foreground">{label}</span>}
      <Select
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          const option = options.find((o) => o.value === next);
          if (option) onSelect(option.value);
        }}
      >
        <SelectTrigger
          aria-label={label}
          title={selected?.label}
          className="h-10 min-w-0 gap-2 rounded-xl border-border bg-muted/50 px-3 text-left text-xs font-medium text-foreground shadow-none hover:bg-muted focus:ring-teal-600/60 data-[state=open]:border-teal-600 dark:focus:ring-teal-400/60 [&>span]:truncate [&>svg]:shrink-0"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          align="start"
          collisionPadding={12}
          className="w-[var(--radix-select-trigger-width)] max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-0 rounded-xl border-border bg-popover shadow-lg"
        >
          {options.map((o) => (
            <SelectItem
              key={o.value}
              value={o.value}
              className="cursor-pointer rounded-lg py-2 pl-3 text-xs leading-snug focus:bg-muted focus:text-foreground data-[state=checked]:bg-teal-500/15 data-[state=checked]:font-medium data-[state=checked]:text-teal-800 dark:data-[state=checked]:text-teal-200 [&>span:last-child]:break-words"
            >
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

type RangeProps = Pick<
  ComponentPropsWithoutRef<'input'>,
  'min' | 'max' | 'step' | 'value' | 'disabled' | 'onChange' | 'onPointerUp' | 'onKeyUp'
>;
// 仅共享布局和键盘可访问性，桌面大小的保存时机仍由调用方控制。
export function PetRange({
  icon: Icon,
  label,
  display,
  resetLabel,
  onReset,
  ...range
}: RangeProps & {
  icon: LucideIcon;
  label: string;
  display: string;
  resetLabel: string;
  onReset: () => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <label htmlFor={id} className="shrink-0 text-xs font-medium">
        {label}
      </label>
      <input
        type="range"
        id={id}
        aria-valuetext={display}
        {...range}
        className="min-w-12 flex-1 cursor-pointer accent-teal-700 disabled:cursor-not-allowed dark:accent-teal-400"
      />
      <output
        htmlFor={id}
        className="min-w-10 whitespace-nowrap text-right text-xs font-medium tabular-nums"
      >
        {display}
      </output>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        aria-label={resetLabel}
        title={resetLabel}
        disabled={range.disabled}
        onClick={onReset}
      >
        <RotateCcw size={14} />
      </Button>
    </div>
  );
}
