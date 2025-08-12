import React, { useState } from "react";

export default function ImageSlider({ images = [] }) {
  const [current, setCurrent] = useState(0);

  if (!images.length) return null;

  const nextImage = () => setCurrent((current + 1) % images.length);
  const prevImage = () => setCurrent((current - 1 + images.length) % images.length);

  return (
    <div className="flex flex-col items-center mb-2">
      <img
        src={images[current]}
        alt={`Product image ${current + 1}`}
        className="w-full h-60 object-cover rounded"
      />
      {images.length > 1 && (
        <div className="flex gap-2 mt-2">
          <button onClick={prevImage} className="px-2 py-1 bg-gray-200 rounded">{"<"}</button>
          <button onClick={nextImage} className="px-2 py-1 bg-gray-200 rounded">{">"}</button>
        </div>
      )}
    </div>
  );
}