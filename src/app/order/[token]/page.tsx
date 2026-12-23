import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Receipt from "@/components/checkout/Receipt";
import { isSupabaseConfigured } from "@/lib/config";
import { adminClient } from "@/lib/supabase/admin";
import type { Order } from "@/lib/types";

export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const { data, error } = await adminClient().from("orders").select("*, order_items(*)").eq("access_token", token).maybeSingle();
  if (error) throw new Error("Could not load the order.");
  if (!data) notFound();
  const order = data as Order;
  return (
    <div className="wrap max-w-3xl py-10">
      <h1 className="heading">Thank you, {order.full_name.split(" ")[0]}</h1>
      <p className="mt-2 text-neutral-500">Your order has been received. Keep this page or note the reference.</p>
      <Receipt order={order} />
    </div>
  );
}
