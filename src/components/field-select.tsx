"use client";

import { useId } from "react";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

export function FieldSelect({
  label,
  name,
  defaultValue,
  options,
  disabled = false,
}: {
  label: string;
  name: string;
  defaultValue: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="field-label">
      <label htmlFor={id}>{label}</label>
      <Select.Root
        name={name}
        defaultValue={defaultValue}
        required
        disabled={disabled}
      >
        <Select.Trigger id={id} className="field-input action-select-trigger">
          <Select.Value />
          <Select.Icon asChild>
            <ChevronDown
              aria-hidden="true"
              className="action-chevron"
              size={16}
            />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            className="action-select-menu"
            position="popper"
            sideOffset={6}
            collisionPadding={8}
            align="start"
          >
            <Select.ScrollUpButton className="select-scroll-control">
              More options above
            </Select.ScrollUpButton>
            <Select.Viewport className="action-select-options">
              {options.map((option) => (
                <Select.Item
                  className="action-select-option"
                  key={option.value}
                  value={option.value}
                >
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden="true" size={16} strokeWidth={2} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
            <Select.ScrollDownButton className="select-scroll-control">
              More options below
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
