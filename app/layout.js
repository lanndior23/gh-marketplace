import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "GH Marketplace",
  description: "Buy and sell goods across Ghana",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-gray-50">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
