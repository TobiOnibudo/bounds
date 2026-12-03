import { FieldSelect } from "@/components/field-select";

const actions = [
  { value: "buy", label: "Buy" },
  { value: "sell", label: "Sell" },
] as const;

export function TradeActionSelect({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  return (
    <FieldSelect
      label="Action"
      name="action"
      defaultValue="buy"
      options={actions}
      disabled={disabled}
    />
  );
}
