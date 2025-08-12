'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import toast from 'react-hot-toast';

function ImageSlider({ images }) {
  const [idx, setIdx] = useState(0);

  if (!images || images.length === 0) {
    return (
      <div className="flex items-center justify-center bg-gray-200 rounded" style={{ width: 'auto', height: 'auto' }}>
        No Image
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded"
      style={{
        width: 'auto',
        height: 'auto',
        display: 'inline-block',
      }}
    >
      <img
        src={images[idx]}
        alt="Product"
        className="block object-cover transition-all duration-300"
        style={{
          width: '100%',
          height: 'auto',
          maxWidth: '400px',
          maxHeight: '400px',
        }}
      />
      <button
        type="button"
        className="absolute left-1 top-1/2 -translate-y-1/2 bg-white bg-opacity-70 rounded-full px-1 text-xs"
        onClick={() => setIdx((idx - 1 + images.length) % images.length)}
        aria-label="Previous"
      >
        ◀
      </button>
      <button
        type="button"
        className="absolute right-1 top-1/2 -translate-y-1/2 bg-white bg-opacity-70 rounded-full px-1 text-xs"
        onClick={() => setIdx((idx + 1) % images.length)}
        aria-label="Next"
      >
        ▶
      </button>
      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1">
        {images.map((_, i) => (
          <span
            key={i}
            className={`w-2 h-2 rounded-full ${i === idx ? "bg-blue-600" : "bg-gray-300"}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function OrderPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const productId = searchParams.get('productId');

  // Add this block to handle MoMo payment completion redirect
  useEffect(() => {
    if (searchParams.get('momoSuccess') === 'true') {
      // Optionally show a toast or message here
      toast.success('✅ MoMo payment successful!');
      // Redirect to orders-buyer page after short delay
      setTimeout(() => {
        router.replace('/orders-buyer');
      }, 1500);
    }
  }, [searchParams, router]);

  const [product, setProduct] = useState(null);
  const [user, setUser] = useState(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [loading, setLoading] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');

  // ✅ Check auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) router.push('/login');
      else setUser(currentUser);
    });
    return () => unsubscribe();
  }, [router]);

  // ✅ Fetch product
  useEffect(() => {
    const fetchProduct = async () => {
      if (!productId) return;
      const docRef = doc(db, 'products', productId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setProduct(docSnap.data());
        // Set default color if available
        if (docSnap.data().colors && docSnap.data().colors.length > 0) {
          setSelectedColor(docSnap.data().colors[0]);
        }
      } else {
        toast.error('❌ Product not found.');
        router.push('/');
      }
    };
    fetchProduct();
  }, [productId, router]);

  // ✅ Handle order
  const handleOrder = async () => {
    if (!fullName.trim() || !phone.trim() || !address.trim()) {
      toast.error('⚠️ All fields are required. Please complete the form before proceeding.');
      return;
    }

    if (product?.colors?.length > 0 && !selectedColor) {
      toast.error('⚠️ Please select a color.');
      return;
    }

    if (!product || !product.sellerId || !user) {
      toast.error('⚠️ Missing product or user data.');
      return;
    }

    if (paymentMethod === 'momo') {
      // Redirect to MoMo payment page with details
      router.push(
        `/momo?orderId=${productId}&productName=${encodeURIComponent(product.name || product.title || '')}&buyerName=${encodeURIComponent(fullName)}${selectedColor ? `&color=${encodeURIComponent(selectedColor)}` : ''}`
      );
      return;
    }

    // Normal order placement for Cash on Delivery
    setLoading(true);
    toast.loading('⏳ Finalizing your order...');
    try {
      const docRef = await addDoc(collection(db, 'orders'), {
        productId,
        buyerId: user.uid,
        sellerId: product.sellerId,
        buyerName: fullName,
        buyerPhone: phone,
        buyerEmail: user.email || '',
        address,
        paymentMethod: 'Cash on Delivery',
        status: 'pending',
        orderPlacedAt: serverTimestamp(),
        productTitle: product.name || product.title || '',
        productPrice: product.price,
        productImage: product.images && product.images.length > 0 ? product.images[0] : product.image || "",
        total: product.price,
        timestamp: serverTimestamp(),
        color: selectedColor || '', // Add selected color
      });

      toast.dismiss();
      toast.success('✅ Order placed successfully!');
      router.push(`/order-confirmation?orderId=${docRef.id}`);
    } catch (error) {
      toast.dismiss();
      toast.error('❌ Failed to place order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ✅ Show spinner while loading product
  if (!product) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-green-100 px-4 py-6">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-lg font-semibold text-gray-700">Loading product...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-black py-10 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">🛒 Confirm Your Order</h1>
          {/* Home Button */}
          <button
            onClick={() => router.push("/dashboard")}
            className="bg-blue-500 hover:bg-blue-600 text-white font-bold px-4 py-2 rounded-full shadow transition"
          >
            🏠 Home
          </button>
        </div>
        {/* Product Summary */}
        <div className="flex items-center gap-4 mb-6 border rounded p-3 bg-gray-50">
          <ImageSlider
            images={
              product.colors && product.colors.length > 0 && selectedColor && product.colorImages && product.colorImages[selectedColor]
                ? Array.isArray(product.colorImages[selectedColor])
                  ? product.colorImages[selectedColor]
                  : [product.colorImages[selectedColor]]
                : product.images && product.images.length > 0
                  ? product.images
                  : product.image
                    ? [product.image]
                    : []
            }
          />
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{product.name || product.title}</h2>
            <p className="text-green-700 font-medium">GHS {product.price}</p>
            <p className="text-gray-500 text-sm mt-1 line-clamp-2">{product.description}</p>
          </div>
        </div>
        {/* Order Form */}
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            handleOrder();
          }}
        >
          <div>
            <label className="block font-medium mb-1" htmlFor="fullName">Full Name</label>
            <input
              id="fullName"
              type="text"
              className="w-full border rounded px-3 py-2"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block font-medium mb-1" htmlFor="phone">Phone Number</label>
            <input
              id="phone"
              type="tel"
              className="w-full border rounded px-3 py-2"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block font-medium mb-1" htmlFor="address">Delivery Address</label>
            <input
              id="address"
              type="text"
              className="w-full border rounded px-3 py-2"
              value={address}
              onChange={e => setAddress(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Payment Method</label>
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
          </div>
          {/* Color Selection */}
          {product.colors && product.colors.length > 0 && (
            <div>
              <label className="block font-medium mb-1">Choose Color</label>
              <div className="flex gap-2 mt-2">
                {product.colors.map((color, idx) => (
                  <span
                    key={idx}
                    title={color}
                    className={`w-6 h-6 rounded-full border cursor-pointer transition
                      ${selectedColor === color ? 'border-blue-500 ring-2 ring-blue-300' : 'border-gray-300'}`}
                    style={{ backgroundColor: color }}
                    onClick={() => setSelectedColor(color)}
                  />
                ))}
              </div>
              {selectedColor && (
                <div className="mt-2 text-sm text-gray-700">
                  Selected: <span className="font-semibold">{selectedColor}</span>
                </div>
              )}
            </div>
          )}
          <button
            type="submit"
            className={`w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded transition ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
            disabled={loading}
          >
            {loading ? 'Processing...' : 'Place Order'}
          </button>
        </form>
      </div>
    </div>
  );
}