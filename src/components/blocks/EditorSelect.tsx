import { Children, isValidElement, useId, type ReactNode } from "react";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
/** Shared portaled editor dropdown; never clipped by the inspector or phone viewport. */
export function EditorSelect({
  value,
  onChange,
  children,
  className = "",
  disabled = false,
  "aria-label": label,
}: {
  value: string | number;
  onChange: (event: { target: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const id = useId();
  const options = Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)
    )
      return [];
    return [
      {
        value: String(child.props.value ?? ""),
        disabled: child.props.disabled ?? false,
        label: child.props.children,
      },
    ];
  });
  const empty = "__vellum_empty_" + id;
  return (
    <Select.Root
      value={String(value) || empty}
      onValueChange={(v) => onChange({ target: { value: v === empty ? "" : v } })}
      disabled={disabled}
    >
      <Select.Trigger className={`editor-select-trigger ${className}`} aria-label={label}>
        <Select.Value />
        <Select.Icon>
          <ChevronDown size={16} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="editor-select-content"
          data-editor-select-popup
          position="popper"
          sideOffset={6}
          collisionPadding={10}
        >
          <Select.ScrollUpButton className="editor-select-scroll">
            <ChevronUp size={15} />
          </Select.ScrollUpButton>
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value || empty}
                disabled={o.disabled}
                className="editor-select-option"
              >
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="editor-select-scroll">
            <ChevronDown size={15} />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
