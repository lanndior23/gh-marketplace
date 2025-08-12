'use client';

import Link from "next/link";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return () => unsub();
  }, []);

  // ✅ Hide Navbar on homepage, login, register, seller dashboard
  if (
    pathname === "/product" ||
    pathname === "/myorders" ||
    pathname === "/forgot-password" ||
    pathname === "/dashboard" ||
    pathname === "/momo" ||
    pathname === "/cart" ||
    pathname === "/orders" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/dashboard-seller"
  ) return null;

  const displayName = user?.displayName || user?.email?.split('@')[0];

  return (
    <nav className="flex flex-col items-center py-4">
      <div className="flex justify-center items-center w-full">
        <Link href="/" className="">
          <img
            src="/ghmarket-logo.png"
            alt="GH Marketplace Logo"
            className="h-16 w-auto md:h-20"
          />
        </Link>

        {/* Hamburger button */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="md:hidden text-gray-700 text-2xl z-10 ml-auto"
        >
          {menuOpen ? "✖" : "☰"}
        </button>

        {/* User welcome (desktop only) */}
        {user && (
          <div className="hidden md:block text-gray-700 font-medium ml-4">
            Welcome, {displayName}
          </div>
        )}
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="mt-4 md:hidden bg-white border rounded-lg shadow-lg p-4 text-center">
          {user ? (
            <p className="text-gray-800 font-medium">Welcome, {displayName}</p>
          ) : (
            <Link href="/login" className="text-blue-600 font-medium">Login</Link>
          )}
        </div>
      )}
    </nav>
  );
}
