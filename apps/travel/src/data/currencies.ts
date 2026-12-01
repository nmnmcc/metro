export interface Currency {
  readonly code: string;
  readonly name: string;
  /** Units of this currency for one US dollar. */
  readonly perDollar: number;
}

const list: readonly Currency[] = [
  { code: "USD", name: "US dollar", perDollar: 1 },
  { code: "EUR", name: "Euro", perDollar: 0.92 },
  { code: "GBP", name: "British pound", perDollar: 0.79 },
  { code: "JPY", name: "Japanese yen", perDollar: 151.4 },
  { code: "CAD", name: "Canadian dollar", perDollar: 1.37 },
  { code: "AUD", name: "Australian dollar", perDollar: 1.53 },
  { code: "CHF", name: "Swiss franc", perDollar: 0.9 },
  { code: "CNY", name: "Chinese yuan", perDollar: 7.21 },
  { code: "DKK", name: "Danish krone", perDollar: 6.87 },
  { code: "CZK", name: "Czech koruna", perDollar: 23.1 },
  { code: "ISK", name: "Icelandic króna", perDollar: 138 },
  { code: "MAD", name: "Moroccan dirham", perDollar: 10.05 },
  { code: "ZAR", name: "South African rand", perDollar: 18.4 },
  { code: "TZS", name: "Tanzanian shilling", perDollar: 2590 },
  { code: "KES", name: "Kenyan shilling", perDollar: 129 },
  { code: "HKD", name: "Hong Kong dollar", perDollar: 7.82 },
  { code: "SGD", name: "Singapore dollar", perDollar: 1.35 },
  { code: "IDR", name: "Indonesian rupiah", perDollar: 15820 },
  { code: "VND", name: "Vietnamese dong", perDollar: 25400 },
  { code: "THB", name: "Thai baht", perDollar: 36.2 },
  { code: "AED", name: "UAE dirham", perDollar: 3.67 },
  { code: "JOD", name: "Jordanian dinar", perDollar: 0.71 },
  { code: "TRY", name: "Turkish lira", perDollar: 32.4 },
  { code: "OMR", name: "Omani rial", perDollar: 0.385 },
  { code: "MXN", name: "Mexican peso", perDollar: 17.1 },
  { code: "NZD", name: "New Zealand dollar", perDollar: 1.66 },
  { code: "FJD", name: "Fijian dollar", perDollar: 2.25 },
  { code: "PEN", name: "Peruvian sol", perDollar: 3.74 },
  { code: "BRL", name: "Brazilian real", perDollar: 5.02 },
  { code: "CLP", name: "Chilean peso", perDollar: 938 },
  { code: "ARS", name: "Argentine peso", perDollar: 872 },
  { code: "BSD", name: "Bahamian dollar", perDollar: 1 },
  { code: "XCD", name: "East Caribbean dollar", perDollar: 2.7 },
  { code: "JMD", name: "Jamaican dollar", perDollar: 156 },
];

export const currencies: ReadonlyMap<string, Currency> = new Map(list.map((item) => [item.code, item]));

/** Currencies offered in Settings for showing prices. */
export const displayCurrencies: readonly Currency[] = list.slice(0, 8);

export function currency(code: string): Currency {
  return currencies.get(code) ?? list[0] ?? { code: "USD", name: "US dollar", perDollar: 1 };
}

export function convert(amount: number, from: string, to: string): number {
  return (amount / currency(from).perDollar) * currency(to).perDollar;
}
