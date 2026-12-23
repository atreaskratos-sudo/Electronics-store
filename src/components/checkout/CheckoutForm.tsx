"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { placeOrder } from "@/app/checkout/actions";
import { formatTTD, salePrice } from "@/lib/format";
import { paymentLabels, type PaymentMethod, type Product, type Settings } from "@/lib/types";
import { useCartLines } from "../cart/useCartLines";
import ProductImage from "../products/ProductImage";
import { useStore } from "../StoreProvider";
import CardFields, {
  emptyCard,
  saveCardRecord,
  validateCard,
} from "./CardFields";

export default function CheckoutForm({ products, settings }: { products: Product[]; settings: Settings }) {
  const router = useRouter();
  const { ready, clear } = useStore();
  const { lines, subtotal, savings, valid } = useCartLines(products);
  const delivery = settings.delivery.filter((d) => d.enabled);
  const methods = settings.payments.card ? (["card"] as const) : [];
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", address: "", city: "", notes: "", deliveryId: delivery[0]?.id ?? "" });
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [card, setCard] = useState(emptyCard);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fee = delivery.find((d) => d.id === form.deliveryId)?.feeCents ?? 0;
  const needsAddress = true;

  if (!ready) return <p className="mt-6 text-neutral-500">Loading…</p>;
  if (!valid) return <p className="mt-6">Your cart needs attention. <Link href="/cart" className="underline">Go to cart</Link></p>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    let savedCardRecord = null;
    if (method === "card") {
      const problem = validateCard(card);
      if (problem) return setError(problem);
      savedCardRecord = saveCardRecord(card);
    }
    setBusy(true);
    try {
      const result = await placeOrder({
        ...form,
        method,
        items: lines.map((l) => ({ id: l.id, quantity: l.quantity })),
      });
      if ("error" in result) {
        setError(result.error);
        setBusy(false);
        return;
      }
      setCard(emptyCard);
      if ("demoOrder" in result) {
        sessionStorage.setItem(
          "demoOrder",
          JSON.stringify({ ...result.demoOrder, cardRecord: savedCardRecord })
        );
        router.push("/order/demo");
      } else {
        if (savedCardRecord) {
          sessionStorage.setItem("lastSavedCard", JSON.stringify(savedCardRecord));
        }
        router.push(result.redirect);
      }
      clear();
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setBusy(false);
    }
  }

  const input = (key: keyof typeof form, title: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="label">{title}
      <input className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </label>
  );

  return (
    <form onSubmit={submit} className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-6">
        <section className="panel grid gap-3 sm:grid-cols-2">
          <h2 className="text-lg font-semibold sm:col-span-2">Your details</h2>
          {input("fullName", "Full name", { required: true, autoComplete: "name" })}
          {input("email", "Email", { required: true, type: "email", autoComplete: "email" })}
          {input("phone", "Phone", { required: true, type: "tel", autoComplete: "tel", placeholder: "(868) 555-1234" })}
          <label className="label">Delivery option
            <select className="field" value={form.deliveryId} onChange={(e) => setForm({ ...form, deliveryId: e.target.value })}>
              {delivery.map((d) => <option key={d.id} value={d.id}>{d.label} ({d.feeCents ? formatTTD(d.feeCents) : "free"})</option>)}
            </select>
          </label>
          {needsAddress && <>
            {input("address", "Delivery address", { required: true, autoComplete: "street-address", placeholder: "Street, house number, landmark" })}
            {input("city", "City or town", { required: true, autoComplete: "address-level2" })}
            <p className="text-sm text-neutral-500 sm:col-span-2">Country: Trinidad and Tobago</p>
          </>}
          <label className="label sm:col-span-2">Order notes (optional)
            <textarea className="field" rows={3} maxLength={500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
        </section>
        <section className="panel">
          <h2 className="mb-3 text-lg font-semibold">Payment</h2>
          {methods.length === 0 && <p className="text-sm">No payment method is available. Please contact us.</p>}
          {methods.map((m) => (
            <label key={m} className="mb-2 flex cursor-pointer items-center gap-3 rounded-xl border border-neutral-200 p-3 text-sm font-medium has-checked:border-neutral-900">
              <input type="radio" name="method" checked={method === m} onChange={() => { setMethod(m); setError(""); }} className="accent-neutral-900" />
              {paymentLabels[m].replace(/\s*\(test mode\)/i, "")}
            </label>
          ))}
          {method === "card" && <CardFields card={card} onChange={setCard} />}
        </section>
      </div>
      <aside className="panel space-y-3 text-sm lg:sticky lg:top-20">
        <h2 className="text-lg font-semibold">Order summary</h2>
        <ul className="space-y-3">
          {lines.map(({ product: p, quantity }) => (
            <li key={p.id} className="flex gap-3">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-neutral-50"><ProductImage src={p.images[0]} name={p.name} sizes="56px" /></div>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{p.name}</p>
                <p className="text-xs text-neutral-500">{quantity} × {formatTTD(salePrice(p))}{p.discountPercent > 0 && ` (${p.discountPercent}% off)`}</p>
              </div>
              <span>{formatTTD(salePrice(p) * quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t pt-3">
          {savings > 0 && <div className="flex justify-between text-emerald-700"><dt>You save</dt><dd>{formatTTD(savings)}</dd></div>}
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatTTD(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{fee ? formatTTD(fee) : "Free"}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatTTD(subtotal + fee)}</dd></div>
          {settings.vatRegistered && <p className="text-xs text-neutral-500">Prices include VAT at 12.5%.</p>}
        </dl>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        <button type="submit" className="btn btn-dark w-full" disabled={busy || !methods.length}>
          {busy ? <><Loader2 className="size-4 animate-spin" /> Placing order…</> : "Place order"}
        </button>
        <p className="text-xs text-neutral-500">By ordering you accept our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>
      </aside>
    </form>
  );
}
