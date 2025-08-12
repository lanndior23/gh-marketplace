"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { db, auth } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { signOut } from "firebase/auth";

// shadcn/ui imports
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import SellerArrivalReminderButton from "@/components/SellerArrivalReminderButton";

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
    } catch (err) {
      alert("Failed to update status");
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

export default function SellerDashboard() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    price: "",
    category: "",
    stock: "",
    description: "",
    images: [],
    discount: "",
    colors: [], // <-- Add this
  });

  const [arrivalReminders, setArrivalReminders] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        // Products
        const q = query(
          collection(db, "products"),
          where("sellerId", "==", user.uid)
        );
        const snapshot = await getDocs(q);
        setProducts(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));

        // Orders real-time listener
        const orderQ = query(
          collection(db, "orders"),
          where("sellerId", "==", user.uid)
        );
        const unsubOrders = onSnapshot(orderQ, (snap) => {
          setOrders(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
        });

        // Arrival reminders real-time listener
        const reminderQ = query(
          collection(db, "arrivalReminders"),
          where("sellerId", "==", user.uid)
        );
        const unsubReminders = onSnapshot(reminderQ, (snap) => {
          setArrivalReminders(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
        });

        return () => {
          unsubOrders();
          unsubReminders();
        };
      } else {
        router.push("/login");
      }
    });

    return () => unsubscribe();
  }, [router]);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      showNotification("✅ Successfully logged out");
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleFilesUpload = (e) => {
    const files = Array.from(e.target.files);
    const readers = files.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(file);
        })
    );
    Promise.all(readers).then((images) => {
      setForm((prev) => ({ ...prev, images }));
    });
  };

  const handleColorChange = (e) => {
    setForm((prev) => ({
      ...prev,
      colors: e.target.value.split(",").map((c) => c.trim()),
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("User not authenticated");

      if (!form.images || form.images.length === 0) {
        showNotification("Please upload at least one image.");
        setLoading(false);
        return;
      }

      if (editingId) {
        await updateDoc(doc(db, "products", editingId), { ...form });
        setEditingId(null);
        showNotification("Product updated!");
      } else {
        await addDoc(collection(db, "products"), {
          ...form,
          sellerId: user.uid,
          createdAt: Date.now(),
        });
        showNotification("Product added!");
      }

      setForm({
        name: "",
        price: "",
        category: "",
        stock: "",
        description: "",
        images: [],
        discount: "",
        colors: [], // <-- Reset colors
      });

      const q = query(
        collection(db, "products"),
        where("sellerId", "==", user.uid)
      );
      const snapshot = await getDocs(q);
      setProducts(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error("Error submitting product:", err);
      showNotification("Error submitting product.");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || "",
      price: product.price || "",
      category: product.category || "",
      stock: product.stock || "",
      description: product.description || "",
      images: product.images || [product.image] || [],
      discount: product.discount || "",
      colors: product.colors || [], // <-- Add this
    });
  };

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, "products", id));
      setProducts((prev) => prev.filter((item) => item.id !== id));
      showNotification("Product deleted!");
    } catch (err) {
      console.error("Error deleting product:", err);
      showNotification("Error deleting product.");
    }
  };

  const getDiscountedPrice = (price, discount) => {
    const original = parseFloat(price);
    const percent = parseFloat(discount);
    return (original - (original * percent) / 100).toFixed(2);
  };

  function ImageSlider({ images }) {
    const [idx, setIdx] = useState(0);
    if (!images || images.length === 0) return null;
    return (
      <div className="relative w-32 h-32 flex items-center justify-center">
        <img
          src={images[idx]}
          alt={`Product image ${idx + 1}`}
          className="w-32 h-32 object-cover rounded"
        />
        {images.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="absolute left-1 top-1/2 -translate-y-1/2"
              onClick={() =>
                setIdx((idx - 1 + images.length) % images.length)
              }
            >
              ◀
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-1 top-1/2 -translate-y-1/2"
              onClick={() => setIdx((idx + 1) % images.length)}
            >
              ▶
            </Button>
          </>
        )}
        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-1">
          {images.map((_, i) => (
            <span
              key={i}
              className={`w-2 h-2 rounded-full ${
                i === idx ? "bg-blue-600" : "bg-gray-300"
              }`}
            />
          ))}
        </div>
      </div>
    );
  }

  // Add Out of Stock badge renderer
  function renderStockBadge(stock) {
    if (parseInt(stock, 10) === 0) {
      return (
        <span className="inline-block bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-semibold ml-2">
          Out of Stock
        </span>
      );
    }
    return null;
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
        className={`${
          mobileMenuOpen ? "block" : "hidden"
        } sm:block w-full sm:w-64 bg-white shadow-lg flex flex-col justify-between py-8 px-4`}
      >  
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 bg-blue-600 text-white flex items-center justify-center rounded-full font-bold text-lg">
              S
            </div>
            <span className="font-bold text-lg">Seller</span>
          </div>
          <nav className="flex flex-col gap-2">
            <Button variant="ghost" className="justify-start w-full mb-2">
              🛍️ Products
            </Button>
            <Link href="/orders">
              <Button variant="ghost" className="justify-start w-full mb-2">
                📦 Orders
              </Button>
            </Link>
          </nav>
        </div>
        <Button
          variant="destructive"
          onClick={handleLogout}
          className="w-full font-bold mt-8"
        >
          🔒 Logout
        </Button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-6 py-6 sm:py-10 text-gray-800 relative">
        {/* Notification */}
        {notification && (
          <div className="fixed top-6 right-6 bg-green-600 text-white px-4 py-2 rounded shadow-lg z-50 flex items-center gap-2">
            <span>{notification}</span>
            <button
              className="ml-2 text-white font-bold"
              onClick={() => setNotification(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        <div className="max-w-6xl mx-auto mb-6">
          <h1 className="text-3xl font-bold text-blue-900">Seller Dashboard</h1>

          {arrivalReminders.length > 0 && (
            <section className="mt-4 p-4 bg-yellow-100 rounded shadow-sm">
              <h2 className="text-xl font-semibold mb-2">📢 Arrival Reminders</h2>
              <ul className="list-disc list-inside space-y-1">
                {arrivalReminders.map((reminder) => (
  <li key={reminder.id}>
    <div>
      <strong>{reminder.productName}</strong>
      {reminder.notificationMessage && (
        <div className="text-sm text-gray-700 mt-1">
          {reminder.notificationMessage}
        </div>
      )}
      {reminder.buyerName && (
        <div className="text-xs text-gray-500">
          Buyer: {reminder.buyerName} ({reminder.buyerEmail})
        </div>
      )}
    </div>
  </li>
))}
              </ul>
            </section>
          )}
        </div>

        {/* Product Form */}
        <Card className="max-w-3xl mx-auto bg-opacity-90 rounded-lg shadow-lg p-6">
          <CardHeader>
            <h2 className="text-2xl font-semibold text-center mb-4 text-blue-800">
              {editingId ? "Edit Product" : "Add New Product"}
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4">
              <input
                type="text"
                name="name"
                placeholder="Product Name"
                value={form.name}
                onChange={handleChange}
                required
                className="input border rounded px-4 py-2"
              />
              <input
                type="number"
                name="price"
                placeholder="Price (GHS)"
                value={form.price}
                onChange={handleChange}
                required
                className="input border rounded px-4 py-2"
              />
              <input
                type="number"
                name="discount"
                placeholder="Discount (%)"
                value={form.discount}
                onChange={handleChange}
                className="input border rounded px-4 py-2"
              />
              <input
                type="text"
                name="category"
                placeholder="Category"
                value={form.category}
                onChange={handleChange}
                required
                className="input border rounded px-4 py-2"
              />
              <input
                type="number"
                name="stock"
                placeholder="Stock Quantity"
                value={form.stock}
                onChange={handleChange}
                required
                className="input border rounded px-4 py-2"
              />
              <textarea
                name="description"
                placeholder="Product Description"
                value={form.description}
                onChange={handleChange}
                required
                className="input border rounded px-4 py-2 h-24"
              />
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesUpload}
                className="input border rounded px-4 py-2"
              />
              <input
                type="text"
                name="colors"
                placeholder="Colors (comma separated, e.g. Red, Blue, Green)"
                value={form.colors.join(", ")}
                onChange={handleColorChange}
                className="input border rounded px-4 py-2"
              />

              <Button
                type="submit"
                variant="primary"
                className="font-semibold py-2 rounded"
                disabled={loading}
              >
                {loading
                  ? "Submitting..."
                  : editingId
                  ? "Update Product"
                  : "Add Product"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Product List */}
        <div className="max-w-5xl mx-auto grid gap-4 mt-8">
          {/* Show Out of Stock message if any product is out of stock */}
          {products.some((item) => parseInt(item.stock, 10) === 0) && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded text-center font-semibold">
              Some products are <span className="font-bold">Out of Stock</span>!
            </div>
          )}
          {products.map((item) => (
            <Card
              key={item.id}
              className="p-4 flex flex-col sm:flex-row gap-4 items-start"
            >
              <CardHeader className="flex-shrink-0 w-32">
                <ImageSlider images={item.images && item.images.length > 0 ? item.images : []} />
              </CardHeader>
              <CardContent className="flex-1">
                <h3 className="text-xl font-bold text-gray-800">{item.name}</h3>
                {item.discount && item.discount !== "0" ? (
                  <div>
                    <p className="text-red-600 font-bold">
                      Now: GHS{getDiscountedPrice(item.price, item.discount)}
                    </p>
                    <p className="line-through text-gray-500 text-sm">
                      Was: GHS{item.price}
                    </p>
                    <Badge variant="success" className="mb-2">
                      Discount: {item.discount}%
                    </Badge>
                  </div>
                ) : (
                  <p className="text-blue-800 font-semibold">₵{item.price}</p>
                )}
                <p className="text-sm">
                  Category: {item.category}
                </p>
                <p className="text-sm">
                  Stock: {item.stock}
                  {renderStockBadge(item.stock)}
                </p>
                <p className="text-sm">
                  Colors: {item.colors && item.colors.length > 0 ? item.colors.join(", ") : "N/A"}
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  {item.description}
                </p>
                <div className="flex gap-3 mt-4">
                  <Button
                    variant="secondary"
                    onClick={() => handleEdit(item)}
                    className="px-4 py-1"
                  >
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => handleDelete(item.id)}
                    className="px-4 py-1"
                  >
                    Delete
                  </Button>
                  {/* Updated Arrival Reminder button */}
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        const user = auth.currentUser;
                        if (!user) {
                          alert("You must be logged in to send reminders.");
                          return;
                        }
                        await addDoc(collection(db, "arrivalReminders"), {
                          productId: item.id,
                          productName: item.name,
                          sellerId: user.uid,
                          createdAt: serverTimestamp(),
                        });
                        showNotification(`✅ Arrival reminder sent for "${item.name}"`);
                      } catch (error) {
                        console.error("Error sending reminder:", error);
                        alert("❌ Failed to send reminder. Check permissions.");
                      }
                    }}
                  >
                    Arrival Reminder
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
      </main>
    </div>
  );
}
