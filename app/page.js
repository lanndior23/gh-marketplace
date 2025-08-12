'use client';

import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from 'react';
import { db, auth } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import ImageSlider from "@/components/ImageSlider";

export default function HomePage() {
  const [products, setProducts] = useState([]);
  const [user, setUser] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    const fetchProducts = async () => {
      const snapshot = await getDocs(collection(db, 'products'));
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        title: doc.data().title || doc.data().name || "Untitled Product",
      }));
      setProducts(items);
    };

    fetchProducts();

    return () => unsubscribe();
  }, []);

  const filteredProducts = products.filter((product) => {
    const matchesSearch = (product.title || '').toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category ? product.category === category : true;
    return matchesSearch && matchesCategory;
  });

  const handleOrderClick = (productId) => {
    if (!user) {
      router.push('/login');
    } else {
      router.push(`/orders-buyer?productId=${productId}`);
    }
  };

  const handleAddToCart = (product) => {
    if (!user) {
      router.push('/login');
      return;
    }

    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    cart.push(product);
    localStorage.setItem('cart', JSON.stringify(cart));

    toast.success(`${product.name} added to your cart!`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-green-100 px-4 py-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <Link href="/dashboard">
          <h1 className="text-3xl font-bold text-gray-800 cursor-pointer hover:text-blue-600 transition">
            GH Marketplace
          </h1>
        </Link>
        {!user && (
          <div className="flex gap-4">
            <button
              onClick={() => router.push('/login')}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition"
            >
              Login
            </button>
            <button
              onClick={() => router.push('/register')}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md transition"
            >
              Register
            </button>
          </div>
        )}
      </div>

      {/* 🔍 Search + Filter */}
      <div className="flex flex-col md:flex-row text-black justify-between items-center gap-4 mb-6">
        <input
          type="text"
          placeholder="🔍 Search products..."
          className="w-full md:w-1/2 px-4 py-2 border rounded-md shadow-sm"
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          className="w-full md:w-1/4 px-4 py-2 border rounded-md shadow-sm"
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          <option value="vegetables">Vegetables</option>
          <option value="electronics">Electronics</option>
          <option value="clothing">Clothing</option>
          <option value="fruits">Fruits</option>
        </select>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Show Out of Stock message if any product is out of stock */}
        {filteredProducts.some((product) => parseInt(product.stock, 10) === 0) && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded text-center font-semibold col-span-full">
            Some products are <span className="font-bold">Out of Stock</span>!
          </div>
        )}
        {filteredProducts.map((product) => (
          <Card key={product.id} className="p-4 flex flex-col">
            <CardHeader>
              <ImageSlider images={product.images || [product.image]} 
              className="w-full h-60 object-contain" />
              <h2 className="text-lg font-semibold text-gray-800">{product.title}</h2>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500 mb-2">{product.description}</p>
              {product.discount && product.discount !== "0" ? (
                <div className="flex items-center gap-2">
                  <span className="line-through text-red-600">
                    GHS {product.price}
                  </span>
                  <span className="text-blue-600 font-bold text-lg">
                    GHS {(parseFloat(product.price) - (parseFloat(product.price) * parseFloat(product.discount) / 100)).toFixed(2)}
                  </span>
                  <span className="ml-2 text-green-600 text-sm">
                    -{product.discount}%
                  </span>
                </div>
              ) : (
                <p className="text-blue-600 font-bold text-lg">GHS {product.price}</p>
              )}
              {/* Out of Stock badge for individual product */}
              {parseInt(product.stock, 10) === 0 && (
                <div className="mt-2">
                  <span className="inline-block bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-semibold">
                    Out of Stock
                  </span>
                </div>
              )}
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => handleAddToCart(product)}
                  className="w-1/2 bg-blue-500 text-white py-2 rounded hover:bg-yellow-600 transition"
                  disabled={parseInt(product.stock, 10) === 0}
                >
                  Add to Cart
                </button>
                <button
                  onClick={() => handleOrderClick(product.id)}
                  className="w-1/2 bg-green-600 text-white py-2 rounded hover:bg-green-700 transition"
                  disabled={parseInt(product.stock, 10) === 0}
                >
                  Order
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}