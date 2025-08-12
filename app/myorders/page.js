"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

// Status tracker component
function BuyerOrderStatus({ order }) {
  const statusSteps = ["Pending", "Confirmed", "Out for Delivery", "Delivered"];
  const currentIdx = statusSteps.findIndex(
    (s) => s.toLowerCase() === order.status?.toLowerCase()
  );
  const lastUpdatedKey = order.status?.replace(/\s/g, "").toLowerCase();
  const lastUpdatedTimestamp =
    order.statusTimestamps?.[lastUpdatedKey]?.toDate?.().toLocaleString?.() ||
    "N/A";

  return (
    <div className="flex flex-col gap-2 mt-2">
      <div className="flex gap-2 items-center flex-wrap">
        {statusSteps.map((step, idx) => (
          <div key={step} className="flex items-center">
            <span
              className={`px-2 py-1 rounded text-xs whitespace-nowrap ${
                idx < currentIdx
                  ? "bg-green-500 text-white"
                  : idx === currentIdx
                  ? "bg-blue-500 text-white"
                  : "bg-gray-200 text-gray-500"
              }`}
            >
              {step}
            </span>
            {idx < statusSteps.length - 1 && (
              <span className="mx-1 text-gray-400">→</span>
            )}
          </div>
        ))}
      </div>
      <div className="text-xs text-gray-500">
        Last updated: {lastUpdatedTimestamp}
      </div>
    </div>
  );
}

export default function OrdersBuyerPage() {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelDialog, setCancelDialog] = useState({ open: false, orderId: "" });
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.push("/login");
        return;
      }
      const q = query(
        collection(db, "orders"),
        where("buyerId", "==", user.uid)
      );
      const unsubscribeOrders = onSnapshot(q, (snap) => {
        setOrders(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
        setLoading(false);
      });
      return unsubscribeOrders;
    });

    return () => unsubscribeAuth();
  }, [router]);

  // Cancel order function
  async function cancelOrder(orderId) {
    try {
      const orderRef = doc(db, "orders", orderId);
      await updateDoc(orderRef, { status: "cancelled" });

      setSuccessMessage("✅ Your order has been cancelled successfully.");
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (err) {
      setSuccessMessage("❌ Failed to cancel the order. Please try again.");
      setTimeout(() => setSuccessMessage(""), 4000);
      console.error(err);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-lg">
        Loading your orders...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-green-100 px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-6 text-blue-900">My Orders</h1>

        {successMessage && (
          <div className="mb-4 p-3 rounded bg-green-100 text-green-700 border border-green-300 shadow">
            {successMessage}
          </div>
        )}

        {orders.length === 0 && (
          <div className="text-gray-500">You have no orders yet.</div>
        )}

        {orders.map((order) => (
          <Card key={order.id} className="p-4 mb-4">
            <CardHeader>
              <div className="flex justify-between items-center">
                <span className="font-semibold">
                  Order #{order.id.slice(-6)}
                </span>
                <Badge variant="outline">{order.status}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-2">
                <div className="text-sm text-gray-700 mb-1">
                  Total: ₵{order.total}
                </div>
                <div className="text-sm text-gray-700 mb-1">
                  Items: {order.items?.map((i) => i.name).join(", ")}
                </div>

                {/* NEW — Show order placed date */}
                <div className="text-sm text-gray-500 mb-1">
                  Order Date:{" "}
                  {order.orderPlacedAt?.toDate
                    ? order.orderPlacedAt.toDate().toLocaleString()
                    : "N/A"}
                </div>

                {(order.productTitle || order.productImage) && (
                  <div className="mt-4 flex items-center gap-4">
                    {order.productImage && (
                      <img
                        src={order.productImage}
                        alt={order.productTitle || "Product"}
                        className="w-16 h-16 object-cover rounded border"
                      />
                    )}
                    <div>
                      <strong>Product:</strong> {order.productTitle}
                    </div>
                  </div>
                )}
              </div>

              <BuyerOrderStatus order={order} />

              {["Pending", "Confirmed"].includes(order.status) &&
                order.status !== "cancelled" && (
                  <Button
                    variant="destructive"
                    className="mt-4"
                    onClick={() =>
                      setCancelDialog({ open: true, orderId: order.id })
                    }
                  >
                    Cancel Order
                  </Button>
                )}

              {order.status === "cancelled" && (
                <div className="mt-4 text-red-500 font-semibold">
                  Order Cancelled
                </div>
              )}
            </CardContent>
          </Card>
        ))}

        <Button variant="secondary" onClick={() => router.push("/dashboard")}>
          ← Back to Dashboard
        </Button>
      </div>

      {/* Cancel confirmation dialog */}
      <Dialog
        open={cancelDialog.open}
        onOpenChange={(o) =>
          setCancelDialog({ open: o, orderId: cancelDialog.orderId })
        }
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Order</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            Are you sure you want to cancel this order? Once cancelled, it
            cannot be undone.
          </p>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setCancelDialog({ open: false, orderId: "" })}
            >
              Keep Order
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                cancelOrder(cancelDialog.orderId);
                setCancelDialog({ open: false, orderId: "" });
              }}
            >
              Yes, Cancel It
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
