"use client";

import { useState } from "react";
import { auth, db } from "@/lib/firebase";
import { collection, query, where, getDocs, updateDoc, doc, deleteDoc } from "firebase/firestore";

export default function SellerArrivalButton({ productId }) {
  const [loading, setLoading] = useState(false);

  const handleNotifyBuyers = async () => {
  if (!auth.currentUser) {
    alert("Please log in as a seller.");
    return;
  }

  try {
    setLoading(true);

    // Get all reminders for this product where sellerId matches the seller
    const remindersRef = collection(db, "arrivalReminders");
    const q = query(
      remindersRef,
      where("productId", "==", productId),
      where("sellerId", "==", auth.currentUser.uid)
    );

    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      alert("No reminders found for this product.");
      setLoading(false);
      return;
    }

    // Loop through reminders and update them, then delete
    for (const reminderDoc of querySnapshot.docs) {
      await updateDoc(doc(db, "arrivalReminders", reminderDoc.id), {
        notified: true,
        notifiedAt: new Date(),
        notificationMessage: `Product "${reminderDoc.data().productName}" is now available!`,
      });
      // Delete the reminder after notifying
      await deleteDoc(doc(db, "arrivalReminders", reminderDoc.id));
    }

    alert("All buyers have been notified and reminders removed.");
  } catch (error) {
    console.error("Error notifying buyers:", error);
    alert("Something went wrong.");
  } finally {
    setLoading(false);
  }
};

  return (
    <button
      onClick={handleNotifyBuyers}
      disabled={loading}
      className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
    >
      {loading ? "Notifying..." : "Arrival"}
    </button>
  );
}
