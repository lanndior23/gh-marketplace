"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db, auth } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
  deleteDoc,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Button } from "@/components/ui/button";

// Status badge renderer
function renderStatusBadge(status) {
  const colorMap = {
    pending: "bg-yellow-100 text-yellow-800",
    confirmed: "bg-blue-100 text-blue-800",
    "out for delivery": "bg-purple-100 text-purple-800",
    delivered: "bg-green-100 text-green-800",
    "out of stock": "bg-red-100 text-red-800",
  };
  const safeStatus = status ? status.toLowerCase() : "pending";
  return (
    <span
      className={`px-2 py-1 rounded text-xs font-semibold ${
        colorMap[safeStatus] || "bg-gray-100 text-gray-800"
      }`}
    >
      {safeStatus.charAt(0).toUpperCase() + safeStatus.slice(1)}
    </span>
  );
}

// Status update component
function SellerOrderStatus({ order }) {
  const [updating, setUpdating] = useState(false);
  const statusOptions = [
    "Pending",
    "Confirmed",
    "Out for Delivery",
    "Delivered",
  ];

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      const orderRef = doc(db, "orders", order.id);
      await updateDoc(orderRef, {
        status: newStatus,
        [`statusTimestamps.${newStatus.replace(/\s/g, "").toLowerCase()}`]:
          serverTimestamp(),
      });
      // Optional: Show success toast
    } catch (err) {
      console.error("Failed to update status:", err);
      // Optional: Show error toast
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="flex gap-2 flex-wrap mt-2">
      {statusOptions.map((status) => (
        <Button
          key={status}
          size="sm"
          variant={order.status === status ? "primary" : "outline"}
          disabled={order.status === status || updating}
          onClick={() => handleStatusChange(status)}
        >
          {status}
        </Button>
      ))}
    </div>
  );
}

export default function SellerOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmOrderId, setConfirmOrderId] = useState(null);
  const [markingOutOfStockId, setMarkingOutOfStockId] = useState(null);

  useEffect(() => {
    // Track auth and orders
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        const q = query(
          collection(db, "orders"),
          where("sellerId", "==", user.uid)
        );
        const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
          const orderData = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          setOrders(orderData);
          setLoading(false);
        });
        return unsubscribeSnapshot;
      } else {
        router.push("/login");
      }
    });

    // Cleanup
    return () => {
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [router]);

  const handleDeleteOrder = async (orderId) => {
    setDeletingId(orderId);
    try {
      await deleteDoc(doc(db, "orders", orderId));
      // Optional: Show success toast
    } catch (error) {
      console.error("Failed to delete order:", error);
      // Optional: Show error toast
    } finally {
      setDeletingId(null);
      setConfirmOrderId(null);
    }
  };

  // Mark order as out of stock
  const handleOutOfStock = async (orderId) => {
    setMarkingOutOfStockId(orderId);
    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: "Out of Stock",
        [`statusTimestamps.outofstock`]: serverTimestamp(),
      });
      // Optional: Show success toast or notification
    } catch (err) {
      console.error("Failed to mark as out of stock:", err);
      // Optional: Show error toast
    } finally {
      setMarkingOutOfStockId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-10">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-gray-600 font-medium">Loading orders...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-blue-100 to-green-100 px-4 py-8">
      <div className="max-w-5xl mx-auto">
        <h2 className="text-3xl font-bold mb-6 text-black">📦 Seller Orders</h2>

        {orders.length === 0 && (
          <div className="text-gray-500">No orders found.</div>
        )}

        {orders.map((order) => (
  <div
    key={order.id}
    className="bg-white text-black p-6 rounded-xl shadow-md mb-6 border border-gray-200"
  >
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
      <p>
        <strong>Order #:</strong> {order.id.slice(-6)}
      </p>
      <p>
        <strong>Buyer:</strong> {order.buyerName}
      </p>
      <p>
        <strong>Phone:</strong> {order.buyerPhone}
      </p>
      <p>
        <strong>Email:</strong> {order.buyerEmail}
      </p>
      <p>
        <strong>Address:</strong> {order.address}
      </p>
      <p>
        <strong>Status:</strong> {renderStatusBadge(order.status)}
      </p>
      <p>
        <strong>Payment:</strong> {order.paymentMethod}
      </p>
      <p>
        <strong>Total:</strong> GHS {order.total}
      </p>
      {/* Show color if ordered */}
      {order.color && (
        <p>
          <strong>Color:</strong>{" "}
          <span className="inline-flex items-center gap-2">
            {order.color}
            <span
              className="w-4 h-4 rounded-full border border-gray-300 inline-block"
              style={{ backgroundColor: order.color }}
              title={order.color}
            />
          </span>
        </p>
      )}
      <p>
        <strong>Placed At:</strong>{" "}
        {order.orderPlacedAt?.toDate
          ? order.orderPlacedAt.toDate().toLocaleString()
          : "—"}
      </p>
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

            <div className="mt-4 flex flex-wrap gap-3 items-center">
              <SellerOrderStatus order={order} />
              <Button
                variant="destructive"
                size="sm"
                className="ml-auto"
                onClick={() => setConfirmOrderId(order.id)}
                disabled={deletingId === order.id}
              >
                {deletingId === order.id ? "Deleting..." : "Delete"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOutOfStock(order.id)}
                disabled={markingOutOfStockId === order.id || order.status === "Out of Stock"}
              >
                {markingOutOfStockId === order.id ? "Marking..." : "Out of Stock"}
              </Button>
            </div>
          </div>
        ))}

        {/* Custom confirmation dialog */}
        {confirmOrderId && (
          <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-lg p-6 max-w-sm w-full">
              <h3 className="text-lg font-semibold mb-2 text-red-700">
                Delete Order
              </h3>
              <p className="mb-4 text-gray-700">
                Are you sure you want to permanently delete this order? This
                action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setConfirmOrderId(null)}
                  disabled={deletingId === confirmOrderId}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleDeleteOrder(confirmOrderId)}
                  disabled={deletingId === confirmOrderId}
                >
                  {deletingId === confirmOrderId ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
