'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';

export default function OrderConfirmationPage() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');
  const total = searchParams.get('total');
  const productIds = searchParams.get('productIds');
  const fullName = searchParams.get('fullName');
  const phone = searchParams.get('phone');
  const address = searchParams.get('address');
  const paymentMethod = searchParams.get('paymentMethod');
  const router = useRouter();

  const [order, setOrder] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push('/login');
      } else {
        setUser(currentUser);
      }
    });
    return () => unsubscribe();
  }, [router]);

  // Fetch order or products for cart
  useEffect(() => {
    if (user && orderId) {
      const fetchOrder = async () => {
        try {
          setLoading(true);
          const docRef = doc(db, 'orders', orderId);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setOrder({ id: docSnap.id, ...docSnap.data() });
          } else {
            alert('Order not found');
            router.push('/dashboard');
          }
        } catch (err) {
          console.error('❌ Error fetching order:', err.message);
          alert('You do not have permission to view this order.');
          router.push('/dashboard');
        } finally {
          setTimeout(() => setLoading(false), 800);
        }
      };
      fetchOrder();
    } else if (user && productIds) {
      // Fetch all products in cart for confirmation
      const ids = productIds.split(',').filter(Boolean);
      const fetchProducts = async () => {
        try {
          setLoading(true);
          const productPromises = ids.map(id => getDoc(doc(db, 'products', id)));
          const productSnaps = await Promise.all(productPromises);
          const productsData = productSnaps
            .filter(snap => snap.exists())
            .map(snap => ({ id: snap.id, ...snap.data() }));
          setProducts(productsData);
        } catch (err) {
          setProducts([]);
        } finally {
          setTimeout(() => setLoading(false), 800);
        }
      };
      fetchProducts();
    } else if (user && total) {
      setLoading(false);
    }
  }, [user, orderId, productIds, total, router]);

  // Show spinner while loading
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-green-100 flex flex-col items-center justify-center px-4 py-6">
        <div className="w-14 h-14 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-lg font-semibold text-gray-700">Placing your order...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-xl w-full bg-white p-6 rounded-xl shadow-md text-center">
        <div className="text-green-600 text-5xl mb-3">✅</div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Order Placed Successfully!</h1>
        <p className="text-gray-600 mb-6">
          Thank you for your purchase. A seller will contact you shortly to confirm delivery.
        </p>

        {/* Single order details */}
        {order && (
          <div className="text-left text-sm bg-gray-100 text-black rounded-lg p-4 mb-6">
            <p><strong>Product:</strong> {order?.productTitle}</p>
            <p><strong>Price:</strong> GHS {order?.productPrice}</p>
            <p><strong>Phone:</strong> {order?.buyerPhone}</p>
            <p><strong>Address:</strong> {order?.address}</p>
            <p><strong>Payment:</strong> {order?.paymentMethod}</p>
            <p><strong>Color:</strong> {order?.color}</p>
            <p><strong>Status:</strong> {order?.status}</p>
          </div>
        )}

        {/* Multiple products order details */}
        {!order && products.length > 0 && (
          <div className="text-left text-sm bg-gray-100 text-black rounded-lg p-4 mb-6">
            <p className="font-bold mb-2">Products Ordered:</p>
            <ul className="mb-2">
              {products.map(prod => (
                <li key={prod.id} className="mb-1">
                  <span className="font-semibold">{prod.name || prod.title}</span>
                  {prod.price && <> - GHS {prod.price}</>}
                </li>
              ))}
            </ul>
            <p><strong>Buyer:</strong> {fullName}</p>
            <p><strong>Phone:</strong> {phone}</p>
            <p><strong>Address:</strong> {address}</p>
            <p><strong>Payment:</strong> {paymentMethod === 'momo' ? 'MoMo' : 'Cash on Delivery'}</p>
            <p className="font-bold mt-2">Total: <span className="text-green-700">GHS {parseFloat(total).toFixed(2)}</span></p>
          </div>
        )}

        {/* Cart total for multiple orders (fallback) */}
        {!order && products.length === 0 && total && (
          <div className="text-left text-lg bg-gray-100 text-black rounded-lg p-4 mb-6 font-bold">
            <p>Total for all products: <span className="text-green-700">GHS {parseFloat(total).toFixed(2)}</span></p>
          </div>
        )}

        <div className="flex justify-center gap-4">
          <button
            onClick={() => router.push('/dashboard')}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-md transition"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
