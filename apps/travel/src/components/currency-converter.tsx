import { IconButton, Select, TextField } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement } from "react";

import { convert, currencies } from "../data/currencies.js";

const options = [...currencies.values()].map((item) => ({ value: item.code, label: `${item.code} – ${item.name}` }));

function format(value: number, code: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 2 }).format(value);
}

export function CurrencyConverter({ local, home }: { local: string; home: string }): ReactElement {
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState(home === local ? "EUR" : home);
  const [to, setTo] = useState(local);
  const value = Number(amount.replaceAll(",", "").trim());
  const valid = amount.trim() !== "" && Number.isFinite(value) && value >= 0;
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
        <Select label="From" value={from} onValueChange={(code) => setFrom(code ?? from)} options={options} />
        <IconButton
          icon="sync"
          label="Swap currencies"
          title="Swap currencies"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
        />
        <Select label="To" value={to} onValueChange={(code) => setTo(code ?? to)} options={options} />
      </div>
      <output className="travel-converter-result" aria-live="polite">
        {valid ? (
          <>
            <span className="travel-converter-from">{`${format(value, from)} =`}</span>
            <span className="travel-converter-to">{format(convert(value, from, to), to)}</span>
          </>
        ) : (
          "—"
        )}
      </output>
      <p className="travel-converter-note">{`1 ${from} = ${convert(1, from, to).toFixed(4)} ${to}. Rates are approximate.`}</p>
    </div>
  );
}
