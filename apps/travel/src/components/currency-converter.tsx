import { IconButton, Select, TextField } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement } from "react";

import { convert, currencies } from "../data/currencies.js";

const options = [...currencies.values()].map((item) => ({ value: item.code, label: `${item.code} – ${item.name}` }));
const decimal = /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/u;
const rate = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 5 });

function format(value: number, code: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(value);
}

export function CurrencyConverter({ local, home }: { local: string; home: string }): ReactElement {
  const [amount, setAmount] = useState("100");
  const [source, setSource] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const defaultFrom = home === local ? (local === "USD" ? "EUR" : "USD") : home;
  const from = source ?? defaultFrom;
  const to = target ?? local;
  const input = amount.trim();
  const value = Number(input.replaceAll(",", ""));
  const converted = convert(value, from, to);
  const valid = decimal.test(input) && Number.isFinite(value) && Number.isFinite(converted);
  return (
    <div className="travel-converter">
      <TextField
        label="Amount"
        inputMode="decimal"
        value={amount}
        onValueChange={setAmount}
        error={valid ? undefined : "Enter a number, such as 25 or 12.50."}
      />
      <div className="travel-converter-pair">
        <Select label="From" value={from} onValueChange={setSource} options={options} />
        <IconButton
          icon="sync"
          label="Swap currencies"
          title="Swap currencies"
          onClick={() => {
            setSource(to);
            setTarget(from);
          }}
        />
        <Select label="To" value={to} onValueChange={setTarget} options={options} />
      </div>
      <output className="travel-converter-result" aria-live="polite">
        {valid ? (
          <>
            <span className="travel-converter-from">{`${format(value, from)} =`}</span>
            <span className="travel-converter-to">{format(converted, to)}</span>
          </>
        ) : (
          "—"
        )}
      </output>
      <p className="travel-converter-note">{`1 ${from} = ${rate.format(convert(1, from, to))} ${to}. Rates are approximate.`}</p>
    </div>
  );
}
