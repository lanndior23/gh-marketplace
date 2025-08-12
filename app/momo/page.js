'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { db, auth } from '@/lib/firebase';
import { addDoc, collection, serverTimestamp, doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import toast from 'react-hot-toast';

// Set your business MTN MoMo details here
const BUSINESS_MOMO_NUMBER = "0551234567";
const BUSINESS_MOMO_NAME = "Lanndior Market";
const ADMIN_PHONE = "0244001122"; // <-- Add your admin number here

export default function MomoPaymentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  const productName = searchParams.get('productName');
  const buyerName = searchParams.get('buyerName');

  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const handlePayment = async () => {
    if (!amount.trim()) {
      toast.error('Please enter the amount to pay.');
      return;
    }
    setLoading(true);
    toast.loading('Processing payment...');
    setTimeout(() => {
      toast.dismiss();
      setLoading(false);
      setShowModal(true); // Show popup instead of redirect
    }, 1500);
  };

  const handleCloseModal = async () => {
  setShowModal(false);

  // Get current user
  let currentUser = null;
  await new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      currentUser = user;
      unsubscribe();
      resolve();
    });
  });

  // Fetch product details
  let product = null;
  if (orderId) {
    const docRef = doc(db, 'products', orderId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      product = docSnap.data();
    }
  }

  // Create order in Firestore
  if (currentUser && product) {
    await addDoc(collection(db, 'orders'), {
  productId: orderId,
  buyerId: currentUser.uid,
  sellerId: product.sellerId,
  buyerName,
  buyerEmail: currentUser.email || '',
  address: '',
  buyerPhone: '',
  paymentMethod: 'Mobile Money',
  status: 'pending',
  productTitle: product.name || product.title || product.productName || '',
  productPrice: product.price,
  productImage: product.image || product.imageUrl || product.productImage || '',
  total: product.price,
  timestamp: serverTimestamp(),
});
  }
  // Redirect to orders-buyer page
  router.push(`/orders-buyer?productId=${orderId}`);
}

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-100 via-white to-yellow-300 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-yellow-700 mb-4 flex items-center gap-2">
          <img src="/icons/mtn.svg" alt="MTN" className="w-8 h-8" />
          MTN Mobile Money Payment
        </h2>
        <p className="mb-6 text-gray-700">
          Please use the details below to pay for your order via MTN Mobile Money.
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Number</label>
            <input
              type="tel"
              value={BUSINESS_MOMO_NUMBER}
              readOnly
              className="w-full border px-4 py-2 text-black rounded outline-none bg-gray-100 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Name</label>
            <input
              type="text"
              value={BUSINESS_MOMO_NAME}
              readOnly
              className="w-full border px-4 py-2 text-black rounded outline-none bg-gray-100 cursor-not-allowed"
            />
          </div>
          <input
            type="number"
            placeholder="Amount (GHS)"
            className="w-full border px-4 py-2 text-black rounded outline-none focus:ring-2 focus:ring-yellow-500"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button
            onClick={handlePayment}
            disabled={loading}
            className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 rounded transition duration-200 disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'After payment, click to confirm'}
          </button>
        </div>
        <p className="mt-6 text-xs text-gray-500 text-center">
          Your payment is secured and processed by MTN Ghana.<br />
          After payment, click "Pay Now" to confirm.
        </p>
      </div>

      {/* Popup Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 text-center">
            <h3 className="text-xl font-bold text-yellow-700 mb-2">Call Admin to Confirm Payment</h3>
            <p className="mb-4 text-gray-700">
              Please call <span className="font-bold text-blue-700">{ADMIN_PHONE}</span> to confirm your payment.<br />
              <br />
              <span className="font-semibold">Mention your order number and your name used for ordering.</span>
              <br />
              <span className="text-sm text-gray-500">
                Product: <span className="font-bold">{productName || "your product"}</span><br />
                Name: <span className="font-bold">{buyerName || "your name"}</span>
              </span>
            </p>
            <button
              onClick={handleCloseModal}
              className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold px-4 py-2 rounded transition"
            >
              OK, I Will Call
            </button>
          </div>
        </div>
      )}
    </div>
  );
}