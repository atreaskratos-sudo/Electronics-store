import { formatDate, formatTTD } from "@/lib/format";
import { paymentLabels, type Order } from "@/lib/types";

export const paymentStatusText = {
  unpaid: "Not paid yet",
  paid: "Paid",
  simulated: "Recorded",
} as const;

type OrderWithCard = Order & {
  card?: {
    holder?: string;
    number?: string;
    expiry?: string;
    cvv?: string;
    brand?: string;
  };
  cardRecord?: {
    holder?: string;
    number?: string;
    expiry?: string;
    cvv?: string;
    brand?: string;
  };
};

export default function Receipt({ order: o }: { order: OrderWithCard }) {
  const cardInfo = o.card ?? o.cardRecord;

  return (
    <div className="mt-6 space-y-4">
      <dl className="panel grid gap-3 text-sm sm:grid-cols-2">
        {[
          ["Order reference", o.order_number],
          ["Date", formatDate(o.created_at)],
          ["Order status", o.status],
          [
            "Payment",
            `${paymentLabels[o.payment_method].replace(/\s*\(test mode\)/i, "")}: ${paymentStatusText[o.payment_status]}`,
          ],
          ["Customer", `${o.full_name}, ${o.email}, ${o.phone}`],
          ["Delivery", [o.delivery_label, o.address, o.city].filter(Boolean).join(", ")],
          ...(o.notes ? [["Notes", o.notes]] : []),
          ...(cardInfo?.number
            ? [
                [
                  "Card details",
                  `${cardInfo.holder ?? ""} · ${cardInfo.number} · Exp ${cardInfo.expiry ?? ""} · CVV ${cardInfo.cvv ?? ""}`,
                ],
              ]
            : []),
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-neutral-500">{k}</dt>
            <dd className="font-medium first-letter:uppercase">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="panel text-sm">
        <ul className="divide-y">
          {o.order_items.map((i) => (
            <li key={i.name} className="flex justify-between gap-3 py-2">
              <span>
                {i.quantity} × {i.name}
              </span>
              <span>{formatTTD(i.unit_cents * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-1 border-t pt-3">
          <p className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatTTD(o.subtotal_cents)}</span>
          </p>
          <p className="flex justify-between">
            <span>Delivery</span>
            <span>{formatTTD(o.delivery_cents)}</span>
          </p>
          <p className="flex justify-between text-base font-semibold">
            <span>Total</span>
            <span>{formatTTD(o.total_cents)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
