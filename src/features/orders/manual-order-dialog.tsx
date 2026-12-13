"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import { fetchProducts } from "@/services/catalog.service";
import { createAdminManualOrder } from "@/services/orders.service";
import { fetchAdminStoreSettings } from "@/services/settings.service";
import type { DeliveryZone, PaymentMethod } from "@/types/api";

interface ManualOrderItemDraft {
  variantId: string;
  quantity: number;
}

export function ManualOrderDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const [productSearch, setProductSearch] = useState("");
  const [selectedVariantMeta, setSelectedVariantMeta] = useState<
    Record<string, { id: string; label: string; price: number }>
  >({});
  const productsQuery = useQuery({
    queryKey: ["admin", "products", "manual-order-picker", productSearch],
    queryFn: () =>
      fetchProducts({
        status: "ACTIVE",
        limit: 50,
        search: productSearch.trim() || undefined,
      }),
    enabled: open,
  });

  const storeSettingsQuery = useQuery({
    queryKey: ["admin", "store-settings"],
    queryFn: fetchAdminStoreSettings,
    enabled: open,
    staleTime: 60_000,
  });

  const searchedVariants = (productsQuery.data?.items ?? [])
    .filter((p) => p.status === "ACTIVE")
    .flatMap((p) =>
      p.variants
        .filter((v) => v.isActive)
        .map((v) => ({
          id: v.id,
          label: `${p.name} — ${v.name} [${v.sku}] (${formatBdt(v.price)}) · Stock: ${v.inventory?.availableQuantity ?? 0}`,
          price: Number(v.price),
        })),
    );

  const mergedVariantMap = new Map<
    string,
    { id: string; label: string; price: number }
  >(Object.entries(selectedVariantMeta));
  for (const variant of searchedVariants) {
    mergedVariantMap.set(variant.id, variant);
  }
  const allVariants = Array.from(mergedVariantMap.values());

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [division, setDivision] = useState("Dhaka");
  const [district, setDistrict] = useState("Dhaka");
  const [area, setArea] = useState("");
  const [street, setStreet] = useState("");
  const [deliveryZone, setDeliveryZone] =
    useState<DeliveryZone>("INSIDE_DHAKA");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [markAsPaid, setMarkAsPaid] = useState(false);
  const [customerTxRef, setCustomerTxRef] = useState("");
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [discountAmount, setDiscountAmount] = useState("0");
  const [internalNote, setInternalNote] = useState("Phone / Facebook Page Order");
  const [items, setItems] = useState<ManualOrderItemDraft[]>([
    { variantId: "", quantity: 1 },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validItems = items.filter((i) => i.variantId && i.quantity > 0);
    if (validItems.length === 0) {
      setError("Please select at least one product variant.");
      return;
    }

    setSubmitting(true);
    try {
      await createAdminManualOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        deliveryZone,
        shippingAddress: {
          division: division.trim(),
          district: district.trim(),
          area: area.trim() || undefined,
          street: street.trim(),
        },
        paymentMethod,
        markAsPaid,
        customerTransactionRef: customerTxRef.trim() || undefined,
        freeDelivery,
        discountAmount: Number(discountAmount || 0),
        initialStatus: "CONFIRMED",
        internalNote: internalNote.trim() || undefined,
        items: validItems,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-payments"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      ]);

      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
      setArea("");
      setStreet("");
      setCustomerTxRef("");
      setDiscountAmount("0");
      setItems([{ variantId: "", quantity: 1 }]);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to create manual order.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create Manual / Phone / Inbox Order"
      description="Enter Facebook, WhatsApp, or Phone orders directly to reserve stock and sync P&L."
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="moName">Customer Name</Label>
            <Input
              id="moName"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Karim Ahmed"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moPhone">BD Mobile</Label>
            <Input
              id="moPhone"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="017XXXXXXXX"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moEmail">Email (for receipt)</Label>
            <Input
              id="moEmail"
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="buyer@gmail.com"
            />
          </div>
        </div>

        {/* Order Items */}
        <div className="space-y-2 rounded-xl border border-border bg-surface-muted/40 p-3">
          <div className="flex items-center justify-between">
            <Label>Order Items</Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setItems((prev) => [...prev, { variantId: "", quantity: 1 }])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Item</span>
            </Button>
          </div>

          <Input
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder="Filter active products by name or SKU..."
            className="h-8 text-xs"
          />

          {items.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <div className="flex-1">
                <Select
                    aria-label="Select product variant"
                    value={row.variantId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const picked = mergedVariantMap.get(nextId);
                      if (picked) {
                        setSelectedVariantMeta((prev) => ({
                          ...prev,
                          [nextId]: picked,
                        }));
                      }
                      setItems((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, variantId: nextId } : item,
                        ),
                      );
                    }}
                  >
                    <option value="">
                      {productsQuery.isFetching
                        ? "Loading active products..."
                        : allVariants.length === 0
                          ? "No matching active variants found"
                          : "Select product variant..."}
                    </option>
                    {allVariants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
              </div>
              <Input
                type="number"
                min={1}
                max={100}
                value={row.quantity}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((item, i) =>
                      i === idx
                        ? { ...item, quantity: Number(e.target.value) || 1 }
                        : item,
                    ),
                  )
                }
                className="w-20 font-mono"
              />
              {items.length > 1 && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove item row"
                  onClick={() =>
                    setItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              )}
            </div>
          ))}
        </div>

        {/* Address */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="moZone">Delivery Zone</Label>
            <Select
              id="moZone"
              value={deliveryZone}
              onChange={(e) => setDeliveryZone(e.target.value as DeliveryZone)}
            >
              <option value="INSIDE_DHAKA">Inside Dhaka</option>
              <option value="OUTSIDE_DHAKA">Outside Dhaka</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moDiv">Division</Label>
            <Input
              id="moDiv"
              required
              value={division}
              onChange={(e) => setDivision(e.target.value)}
              placeholder="e.g. Dhaka"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moDist">District</Label>
            <Input
              id="moDist"
              required
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="e.g. Dhaka"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="moArea">Area / Thana (optional)</Label>
            <Input
              id="moArea"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Mirpur-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moStreet">Full Street Address</Label>
            <Input
              id="moStreet"
              required
              minLength={4}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="House 14, Road 6, Block C"
            />
          </div>
        </div>

        {/* Payment & Discounts */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="moPay">Payment Method</Label>
            <Select
              id="moPay"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
            >
              <option value="COD">Cash on Delivery</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moTx">TrxID (if received)</Label>
            <Input
              id="moTx"
              value={customerTxRef}
              onChange={(e) => setCustomerTxRef(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="moDisc">Custom Discount (৳)</Label>
            <Input
              id="moDisc"
              type="number"
              min={0}
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-medium text-foreground">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={freeDelivery}
              onChange={(e) => setFreeDelivery(e.target.checked)}
              className="accent-brand"
            />
            Free Delivery Override (৳0)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={markAsPaid}
              onChange={(e) => setMarkAsPaid(e.target.checked)}
              className="accent-brand"
            />
            Mark Payment as Already Paid
          </label>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="moNote">Internal Note / Order Source</Label>
          <Input
            id="moNote"
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            placeholder="e.g. Facebook Page DM / Phone call confirmation"
          />
        </div>

        {(() => {
          const variantPriceMap = new Map(
            allVariants.map((v) => [v.id, v.price]),
          );
          const subtotal = items.reduce(
            (sum, row) =>
              sum + (variantPriceMap.get(row.variantId) ?? 0) * (row.quantity || 0),
            0,
          );
          const insideFee = Number(
            storeSettingsQuery.data?.insideDhakaDeliveryCharge ?? 60,
          );
          const outsideFee = Number(
            storeSettingsQuery.data?.outsideDhakaDeliveryCharge ?? 120,
          );
          const estDelivery = freeDelivery
            ? 0
            : deliveryZone === "INSIDE_DHAKA"
              ? insideFee
              : outsideFee;
          const discount = Math.min(
            subtotal,
            Math.max(0, Number(discountAmount || 0)),
          );
          const estTotal = Math.max(0, subtotal + estDelivery - discount);
          return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                <span>
                  Subtotal:{" "}
                  <strong className="text-foreground">
                    {formatBdt(subtotal)}
                  </strong>
                </span>
                <span>
                  Est. Delivery:{" "}
                  <strong className="text-foreground">
                    {formatBdt(estDelivery)}
                  </strong>
                </span>
                {discount > 0 && (
                  <span>
                    Discount:{" "}
                    <strong className="text-emerald-700">
                      -{formatBdt(discount)}
                    </strong>
                  </span>
                )}
              </div>
              <span className="text-sm font-bold text-foreground">
                Est. Payable: {formatBdt(estTotal)}
              </span>
            </div>
          );
        })()}

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setError(null);
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={submitting}
            loadingText="Creating Order..."
          >
            Confirm & Place Order
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
