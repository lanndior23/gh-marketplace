"use client";

import { useState } from "react";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";

export default function BuyerRemindButton({ productId, productName, onRemindSet }) {
  const [loading, setLoading] = useState(false);

  const handleRemindMe = async () => {
    const user = auth.currentUser;
    if (!user) {
      alert("Please log in to set a reminder.");
      return;
    }

    try {
      setLoading(true);

      // Get product info
      const productRef = doc(db, "products", productId);
      const productSnap = await getDoc(productRef);

      if (!productSnap.exists()) {
        alert("Product not found.");
        setLoading(false);
        return;
      }

      const productData = productSnap.data();

      if (!productData.sellerId) {
        alert("Seller information missing for this product.");
        setLoading(false);
        return;
      }

      // Save reminder with buyer info
       await addDoc(collection(db, "arrivalReminders"), {
        buyerId: user.uid,
        buyerName: user.displayName || "",
        buyerEmail: user.email || "",
        sellerId: productData.sellerId,
        productId,
        productName: productName || productData.name || "",
        message: "Notify me when available",
        notified: false,
        createdAt: serverTimestamp(),
        notificationMessage: `${user.displayName || user.email} wants to be notified when "${productName || productData.name}" is available.`,
      });

      alert(`You will be reminded when "${productName}" is back in stock.`);
      if (onRemindSet) onRemindSet();
    } catch (error) {
      console.error("Error adding reminder:", error);
      alert("Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleRemindMe}
      disabled={loading}
      className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600 disabled:opacity-50"
    >
      {loading ? "Setting..." : "Remind Me"}
    </button>
  );
}
