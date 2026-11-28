import React, { useState } from "react";

const RoomImageSlider = ({ images }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const safeImages = Array.isArray(images) ? images : [];

  if (safeImages.length === 0) {
    return <div className="image-slider"><p>No image available.</p></div>;
  }

  const handlePrev = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === 0 ? safeImages.length - 1 : prevIndex - 1
    );
  };

  const handleNext = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === safeImages.length - 1 ? 0 : prevIndex + 1
    );
  };

  return (
    <div className="image-slider">
      <button onClick={handlePrev}>&#10094;</button>
      <img
        src={safeImages[currentIndex].image}
        alt="Room"
        className="slider-image"
      />
      <button onClick={handleNext}>&#10095;</button>
    </div>
  );
};

export default RoomImageSlider;