export default function SellerOrderStatus({ order }) {
  const status = order.status || "pending"; // fallback to "pending" or any default
  const statusColors = {
    pending: "bg-yellow-100 text-yellow-800",
    confirmed: "bg-blue-100 text-blue-800",
    declined: "bg-red-100 text-red-800",
    completed: "bg-green-100 text-green-800",
    delivered: "bg-green-100 text-green-800",
    "out for delivery": "bg-purple-100 text-purple-800",
  };

  return (
    <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColors[status.toLowerCase()] || "bg-gray-100 text-gray-800"}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}