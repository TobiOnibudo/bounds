import Decimal from "decimal.js";

export function dollarsToCents(dollars: number | string): number {
  const cents = new Decimal(dollars)
    .mul(100)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    .toNumber();

  if (!Number.isSafeInteger(cents)) {
    throw new Error("Money value is outside the supported safe integer range");
  }

  return cents;
}

export function multiplyMoney(quantity: string, priceCents: number): number {
  const value = new Decimal(quantity)
    .mul(priceCents)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    .toNumber();

  if (!Number.isSafeInteger(value)) {
    throw new Error(
      "Position value is outside the supported safe integer range",
    );
  }

  return value;
}

export function divideMoney(notionalCents: number, priceCents: number): string {
  if (priceCents <= 0) {
    throw new Error("Price must be positive");
  }

  return new Decimal(notionalCents)
    .div(priceCents)
    .toDecimalPlaces(8, Decimal.ROUND_DOWN)
    .toFixed(8);
}
