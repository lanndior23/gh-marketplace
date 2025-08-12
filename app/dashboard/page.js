"use client";

import Link from "next/link";
import { useEffect, useState, Fragment } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import BuyerRemindButton from "@/components/BuyerRemindButton";



// Live order status tracker
function BuyerOrderStatus({ order }) {
  const statusSteps = ["Pending", "Confirmed", "Out for Delivery", "Delivered"];
  const currentIdx = statusSteps.findIndex(
    (s) => s.toLowerCase() === order.status?.toLowerCase()
  );
  return (
    <div className="flex flex-col gap-2 mt-2">
      <div className="flex gap-2 items-center flex-wrap">
        {statusSteps.map((step, idx) => (
          <div key={step} className="flex items-center">
            <span
              className={`px-2 py-1 rounded text-xs ${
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
        Last updated:{" "}
        {order.statusTimestamps?.[
          order.status?.replace(/\s/g, "").toLowerCase()
        ]?.toDate?.().toLocaleString?.() || "N/A"}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const [userData, setUserData] = useState(null);
  const [orderNotifications, setOrderNotifications] = useState([]);
  const [notification, setNotification] = useState(null);
  const [orders, setOrders] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [arrivalReminders, setArrivalReminders] = useState([]);
  const [supportOpen, setSupportOpen] = useState(false);

  // Support contact info (customize as needed)
  const support = {
    whatsapp: "+233559655742",
    phone: "+233559655742",
    email: "support@gh-marketplace.com",
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) return router.push("/login");
      try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          setError("User not found");
          return router.push("/login");
        }
        const data = userSnap.data();
        setUserData({ ...data, uid: user.uid });
        if (data.role === "seller") router.push("/dashboard-seller");
        else setLoading(false);
      } catch {
        setError("Something went wrong.");
        router.push("/login");
      }
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    const fetchProducts = async () => {
      const snapshot = await getDocs(collection(db, "products"));
      setProducts(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    };
    fetchProducts();
  }, []);

  useEffect(() => {
    if (!userData?.uid) return;
    const q = query(collection(db, "orders"), where("buyerId", "==", userData.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const updates = [];
      snapshot.docChanges().forEach((change) => {
        if (change.type === "modified") {
          const order = change.doc.data();
          if (["confirmed", "declined"].includes(order.status)) {
            updates.push({ id: change.doc.id, ...order });
          }
        }
      });
      if (updates.length) setOrderNotifications((prev) => [...prev, ...updates]);
    });
    return () => unsubscribe();
  }, [userData?.uid]);

  useEffect(() => {
    if (!userData?.uid) return;
    const q = query(collection(db, "orders"), where("buyerId", "==", userData.uid));
    return onSnapshot(q, (snap) => {
      setOrders(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });
  }, [userData?.uid]);

  useEffect(() => {
    if (!userData?.uid) return;
    // Listen for arrival reminders for this user as a seller
    const q = query(collection(db, "arrivalReminders"), where("sellerId", "==", userData.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setArrivalReminders(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, [userData?.uid]);

  // Listen for arrival notifications for this user as a buyer
  useEffect(() => {
    if (!userData?.uid) return;
    const q = query(collection(db, "arrivalReminders"), where("buyerId", "==", userData.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        // Show notification if seller has marked as notified
        if (data.notified && data.notificationMessage) {
          showNotification(data.notificationMessage);
        }
        // Show notification if reminder was just created by buyer and not yet notified
        if (!data.notified && data.createdAt && !data._reminderSeen) {
          showNotification(`You have set a reminder for "${data.productName}". We'll notify you when it's available.`);
          // Mark as seen locally to avoid duplicate notifications (not persisted)
          doc._reminderSeen = true;
        }
      });
    });
    return () => unsubscribe();
  }, [userData?.uid]);

  const firstName =
    userData?.fullName?.split(" ")[0] ||
    userData?.name?.split(" ")[0] ||
    "B";

  const handleOrder = (productId) => router.push(`/orders-buyer?productId=${productId}`);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleAddToCart = (product) => {
    if (!userData) return router.push("/login");
    let cart = [];
    if (typeof window !== "undefined") {
      cart = JSON.parse(localStorage.getItem("cart")) || [];
      cart.push(product);
      localStorage.setItem("cart", JSON.stringify(cart));
      showNotification("🛒 Product added to cart!");
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    showNotification("✅ Successfully logged out");
    setTimeout(() => router.push("/login"), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-200 via-white to-green-200 animate-gradient">
        <div className="w-16 h-16 border-4 border-blue-400 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-lg font-semibold text-gray-700 animate-pulse">
          Redirecting you, please wait...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-white to-green-100 text-red-600 font-semibold">
        {error}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col sm:flex-row bg-gradient-to-br from-blue-100 via-white to-green-100">
      {/* Mobile Topbar */}
      <div className="sm:hidden flex justify-between items-center bg-white px-4 py-3 shadow-md">
        <span className="font-bold text-lg">GH Marketplace</span>
        <Button size="sm" variant="outline" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          ☰
        </Button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${mobileMenuOpen ? "block" : "hidden"} sm:block w-full sm:w-64 bg-white shadow-lg flex flex-col justify-between py-8 px-4`}
      >
        <div>
          <div className="flex items-center gap-3 mb-8">
            <Avatar className="w-12 h-12">
              {userData?.photoBase64 ? (
                <AvatarImage src={userData.photoBase64} alt="Profile" />
              ) : (
                <AvatarFallback>{firstName.charAt(0).toUpperCase()}</AvatarFallback>
              )}
            </Avatar>
            <span className="font-bold text-lg truncate max-w-[150px]">
              {userData?.fullName || userData?.name || "Buyer"}
            </span>
          </div>
          <nav className="flex flex-col gap-2">
            <Button variant="ghost" className="justify-start w-full mb-2">🛍️ Products</Button>
            <Link href="/cart">
              <Button variant="ghost" className="justify-start w-full mb-2">🛒 Cart</Button>
            </Link>
            <Link href="/myorders">
              <Button variant="ghost" className="justify-start w-full mb-2">📦 My Orders</Button>
            </Link>
            <Link href="/profile">
              <Button variant="ghost" className="justify-start w-full mb-2">👤 Profile</Button>
            </Link>
            <Button
              variant="ghost"
              className="justify-start w-full mb-2 relative"
              onClick={() => {
                if (orderNotifications.length) {
                  showNotification(`📢 You have ${orderNotifications.length} new order update(s)`);
                  setOrderNotifications([]);
                } else {
                  showNotification("📢 No new order updates");
                }
              }}
            >
              🔔 Notifications
              {orderNotifications.length > 0 && (
                <Badge variant="destructive" className="absolute top-2 right-4 text-xs w-5 h-5 flex items-center justify-center animate-bounce">
                  {orderNotifications.length}
                </Badge>
              )}
            </Button>
          </nav>
        </div>
        <Button variant="destructive" onClick={handleLogout} className="w-full font-bold mt-8">
          🔒 Logout
        </Button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-6 py-6 sm:py-10 text-gray-800 relative">
        {notification && (
          <div className="fixed top-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow-lg z-50 flex items-center gap-2">
            <span>{notification}</span>
            <button className="ml-2 text-white font-bold" onClick={() => setNotification(null)}>
              ×
            </button>
          </div>
        )}
        {/* Arrival Reminders Section */}
        {arrivalReminders.length > 0 && (
          <section className="max-w-3xl mx-auto p-4 bg-yellow-50 border border-yellow-300 rounded mb-6">
            <h2 className="text-xl font-semibold mb-2 text-yellow-700">
              📢 Arrival Reminders
            </h2>
            <ul className="list-disc pl-5 text-yellow-800">
              {arrivalReminders.map((reminder) => (
                <li key={reminder.id}>
                  Product <strong>{reminder.productName}</strong> is arriving soon!
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-col sm:flex-row justify-between items-center mb-8 gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold">🛍️ Available Products</h1>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.some((product) => parseInt(product.stock, 10) === 0) && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded text-center font-semibold col-span-full">
              Some products are <span className="font-bold">Out of Stock</span>!
            </div>
          )}
          {products.map((product) => (
            <Card key={product.id} className="p-4 flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <ImageSlider images={product.images || [product.image]} />
                  {/* Color Dots */}
                  {product.colors && product.colors.length > 0 && (
                    <div className="flex flex-col items-end ml-2">
                      {product.colors.map((color, idx) => (
                        <span
                          key={idx}
                          title={color}
                          className="w-4 h-4 rounded-full border border-gray-300 mb-1"
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <h2 className="text-lg font-semibold">{product.name || product.title}</h2>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-500 mb-2">{product.description}</p>
                {product.discount && product.discount !== "0" ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="line-through text-red-600">GHS {product.price}</span>
                    <span className="text-blue-600 font-bold text-lg">
                      GHS {(parseFloat(product.price) - (parseFloat(product.price) * parseFloat(product.discount) / 100)).toFixed(2)}
                    </span>
                    <span className="text-green-600 text-sm">-{product.discount}%</span>
                  </div>
                ) : (
                  <p className="text-blue-600 font-bold text-lg">GHS {product.price}</p>
                )}
                {parseInt(product.stock, 10) === 0 && (
                  <div className="mt-2 flex flex-col gap-2">
                    <span className="inline-block bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-semibold">
                      Out of Stock
                    </span>
                    {/* Remind Me button for out of stock products */}
                    <BuyerRemindButton productId={product.id} productName={product.name || product.title} />
                  </div>
                )}
                <div className="flex gap-2 mt-3">
                  <Button
                    onClick={() => handleAddToCart(product)}
                    className="w-1/2 bg-blue-500 text-white hover:bg-yellow-600"
                    disabled={parseInt(product.stock, 10) === 0}
                  >
                    Add to Cart
                  </Button>
                  <Button
                    onClick={() => handleOrder(product.id)}
                    className="w-1/2 bg-green-600 text-white hover:bg-green-700"
                    disabled={parseInt(product.stock, 10) === 0}
                  >
                    Order Now
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {/* Floating Customer Support Button */}
        <button
          className="fixed bottom-6 right-6 bg-blue-600 text-white rounded-full shadow-lg p-4 flex items-center justify-center text-2xl hover:bg-blue-700 z-50"
          title="Customer Support"
          onClick={() => setSupportOpen(true)}
          aria-label="Customer Support"
        >
          💬
        </button>

        {/* Customer Support Modal */}
{supportOpen && (
  <div
    className="fixed bottom-20 right-8 bg-white rounded-xl shadow-2xl p-6 z-50 w-80 max-w-full
               animate-scale-up border border-gray-200"
  >
    <div className="flex justify-between items-center mb-4">
      <h2 className="text-lg font-bold text-blue-700">Customer Support</h2>
      <button
        className="text-gray-500 hover:text-red-500 text-xl font-bold"
        onClick={() => setSupportOpen(false)}
        aria-label="Close"
      >
        ×
      </button>
    </div>
    <div className="flex flex-col gap-4">
      <a
        href={`https://wa.me/${support.whatsapp.replace(/\D/g, "")}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 px-4 py-2 rounded bg-green-50 hover:bg-green-100 text-green-700 font-semibold transition"
      >
        <span className="w-6 h-6 flex items-center justify-center">
          {/* WhatsApp Logo */}
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="24" height="24" fill="currentColor">
            <circle cx="16" cy="16" r="16" fill="#25D366"/>
            <path d="M22.1 18.2c-.3-.2-1.7-.8-2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.1-.2.2-.3.2-.6.1-.3-.2-1.2-.4-2.3-1.3-.8-.7-1.4-1.6-1.6-1.9-.2-.3 0-.5.1-.7.1-.1.2-.3.3-.4.1-.1.1-.2.2-.3.1-.2.1-.4 0-.6-.1-.2-.7-1.7-.9-2.3-.2-.6-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.2.2-.8.8-.8 2 0 1.2.8 2.4 1.1 2.8.3.4 2.1 3.3 5.1 4.2.7.2 1.2.3 1.6.2.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2z" fill="#fff"/>
          </svg>
        </span>
        WhatsApp Chat
      </a>
      <a
        href={`tel:${support.phone}`}
        className="flex items-center gap-3 px-4 py-2 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition"
      >
        <span className="text-2xl">📞</span>
        Call Support
      </a>
      <a
        href={`mailto:${support.email}?subject=GH Marketplace Support`}
        className="flex items-center gap-3 px-4 py-2 rounded bg-yellow-50 hover:bg-yellow-100 text-yellow-700 font-semibold transition"
      >
        <span className="text-2xl">✉️</span>
        Email Support
      </a>
    </div>
    <div className="mt-4 text-xs text-gray-500 text-center">
      Our team is available 24/7 to assist you.
    </div>
  </div>
        )}
      </main>
    </div>
  );
}

// Image Slider Component
function ImageSlider({ images }) {
  const [idx, setIdx] = useState(0);

  return (
    <div className="relative w-full h-48 overflow-hidden rounded">
      {images && images.length > 0 ? (
        <>
          <img
            src={images[idx]}
            alt="Product"
            className="w-full h-full object-cover transition-all duration-300"
          />
          <Button
            variant="ghost"
            size="sm"
            className="absolute left-2 top-1/2 -translate-y-1/2"
            onClick={() => setIdx((idx - 1 + images.length) % images.length)}
          >
            ◀
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-2 top-1/2 -translate-y-1/2"
            onClick={() => setIdx((idx + 1) % images.length)}
          >
            ▶
          </Button>
        </>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gray-200">
          No Image
        </div>
      )}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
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
