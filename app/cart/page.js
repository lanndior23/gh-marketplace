'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

export default function CartPage() {
  const [cartItems, setCartItems] = useState([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [formError, setFormError] = useState('');
  const [user, setUser] = useState(null);
  const router = useRouter();

  useEffect(() => {
    const cart = JSON.parse(localStorage.getItem('cart')) || [];
    setCartItems(cart);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleRemove = (id) => {
    const updated = cartItems.filter(item => item.id !== id);
    setCartItems(updated);
    localStorage.setItem('cart', JSON.stringify(updated));
  };

  const handleOrder = (productId) => {
    // Redirect to buyer order page
    router.push(`/orders-buyer?productId=${productId}`);
  };

  // Calculate total price
  const totalPrice = cartItems.reduce((sum, item) => sum + parseFloat(item.price || 0), 0);

  // Place order for all items
  const handlePlaceOrder = async () => {
    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      setFormError('Please fill in all required fields.');
      return;
    }
    if (!user) {
      setFormError('You must be logged in to place an order.');
      return;
    }
    setFormError('');

    // MoMo payment redirect
    if (paymentMethod === 'momo') {
      // You can pass cart info to the momo page for payment processing
      router.push(
        `/momo?productIds=${cartItems.map(item => item.id).join(',')}&total=${totalPrice}&fullName=${encodeURIComponent(fullName)}&phone=${encodeURIComponent(phone)}&address=${encodeURIComponent(address)}`
      );
      return;
    }

    // Place each product as a separate order for the seller dashboard
    try {
      for (const item of cartItems) {
        await addDoc(collection(db, 'orders'), {
          productId: item.id,
          buyerId: user.uid,
          sellerId: item.sellerId,
          buyerName: fullName,
          buyerPhone: phone,
          buyerEmail: user.email || '',
          address,
          paymentMethod: 'Cash on Delivery',
          status: 'pending',
          orderPlacedAt: serverTimestamp(),
          productTitle: item.name || item.title || '',
          productPrice: item.price,
          productImage: item.images && item.images.length > 0 ? item.images[0] : item.image || "",
          total: item.price,
          timestamp: serverTimestamp(),
          color: item.color || '',
        });
      }
      // Clear cart after placing order
      setCartItems([]);
      localStorage.removeItem('cart');
      // Redirect to order-confirmation page with summary info
      const productIds = cartItems.map(item => item.id).join(',');
      router.push(
        `/order-confirmation?page=order-confirmation&productIds=${productIds}&total=${totalPrice}&fullName=${encodeURIComponent(fullName)}&phone=${encodeURIComponent(phone)}&address=${encodeURIComponent(address)}&paymentMethod=${encodeURIComponent(paymentMethod)}`
      );
    } catch (err) {
      setFormError('Failed to place order. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br text-black from-blue-100 via-white to-green-100 px-4 py-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-6 text-center">My Cart</h1>
        {cartItems.length === 0 ? (
          <p className="text-center text-gray-600">Your cart is empty.</p>
        ) : (
          <>
            <div className="space-y-6">
              {cartItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white shadow rounded-lg p-4 flex items-center justify-between"
                >
                  <div className="flex gap-4 items-center">
                    <img
                      src={
                        item.images && item.images.length > 0
                          ? item.images[0]
                          : item.image || '/default-img.png'
                      }
                      alt={item.name || item.title || 'Product'}
                      className="w-20 h-20 object-cover rounded"
                    />
                    <div>
                      <h2 className="font-semibold text-black text-lg">{item.name || item.title}</h2>
                      <p className="text-gray-500">GHS {item.price}</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      className="bg-green-600 text-white px-4 py-1 rounded hover:bg-green-700"
                      onClick={() => handleOrder(item.id)}
                    >
                      Order
                    </button>
                    <button
                      className="bg-red-500 text-white px-4 py-1 rounded hover:bg-red-600"
                      onClick={() => handleRemove(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {/* Cart Total and Place Order Form */}
            <form
              className="mt-8 flex flex-col items-center gap-4"
              onSubmit={e => {
                e.preventDefault();
                handlePlaceOrder();
              }}
            >
              <div className="text-xl font-bold text-green-700">
                Total: GHS {totalPrice.toFixed(2)}
              </div>
              <div className="w-full max-w-md flex flex-col gap-3">
                <input
                  type="text"
                  placeholder="Full Name"
                  className="border rounded px-3 py-2 w-full"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  className="border rounded px-3 py-2 w-full"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder="Delivery Address"
                  className="border rounded px-3 py-2 w-full"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  required
                />
                <div className="flex gap-4">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      className="mr-2"
                    />
                    Cash on Delivery
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="momo"
                      checked={paymentMethod === 'momo'}
                      onChange={() => setPaymentMethod('momo')}
                      className="mr-2"
                    />
                    MoMo
                  </label>
                </div>
                {formError && (
                  <div className="text-red-600 text-sm">{formError}</div>
                )}
              </div>
              <button
                type="submit"
                className="bg-blue-600 text-white px-6 py-2 rounded font-bold hover:bg-blue-700"
              >
                Place Order
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
