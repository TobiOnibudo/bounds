"use client";

import { useId } from "react";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

export function TradeActionSelect({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const id = useId();

  return (
    <div className="field-label">
      <label htmlFor={id}>Action</label>
      <Select.Root
        name="action"
        defaultValue="buy"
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
            <Select.Viewport className="action-select-options">
              {(["buy", "sell"] as const).map((action) => (
                <Select.Item
                  className="action-select-option"
                  key={action}
                  value={action}
                >
                  <Select.ItemText>
                    {action === "buy" ? "Buy" : "Sell"}
                  </Select.ItemText>
                  <Select.ItemIndicator>
                    <Check aria-hidden="true" size={16} strokeWidth={2} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
