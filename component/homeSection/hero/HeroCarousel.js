"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

const banners = [
  {
    src: "/hero-banner-01.jfif",
    alt: "ILHAM Collection: wear your style, stitched your way",
  },
  {
    src: "/hero-banner-02.jfif",
    alt: "Model wearing a pink embroidered outfit from ILHAM Collection",
  },
  {
    src: "/hero-banner-03.jfif",
    alt: "Pink embroidered outfit and fabric from ILHAM Collection",
  },
];

export default function HeroCarousel() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (
      isPaused ||
      isHovered ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % banners.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [isPaused, isHovered]);

  const showSlide = (offset) => {
    setActiveSlide(
      (current) => (current + offset + banners.length) % banners.length
    );
  };

  return (
    <section
      className="hero-carousel"
      aria-label="Featured collections"
      aria-roledescription="carousel"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="hero-carousel-window">
        <div
          className="hero-slide-track"
          style={{
            transform: `translateX(-${(activeSlide * 100) / banners.length}%)`,
          }}
        >
          {banners.map((banner, index) => (
            <div
              className={`hero-slide${index === 0 ? " hero-slide-primary" : ""}`}
              key={banner.src}
              aria-hidden={activeSlide !== index}
            >
              <Image
                src={banner.src}
                alt={banner.alt}
                fill
                priority={index === 0}
                sizes="100vw"
              />
              {activeSlide === index && (
                <>
                  <Link
                    className="hero-banner-link hero-banner-link-shop"
                    href="/shop"
                  >
                    Shop Collection
                  </Link>
                  <a
                    className="hero-banner-link hero-banner-link-custom"
                    href="https://wa.me/923710313814?text=Assalam-o-Alaikum%2C%20I%20would%20like%20to%20ask%20about%20custom%20stitching."
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Custom Stitch Now
                  </a>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <button
        className="hero-carousel-arrow hero-carousel-previous"
        type="button"
        aria-label="Previous banner"
        onClick={() => showSlide(-1)}
      >
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <button
        className="hero-carousel-arrow hero-carousel-next"
        type="button"
        aria-label="Next banner"
        onClick={() => showSlide(1)}
      >
        <ChevronRight size={22} aria-hidden="true" />
      </button>

      <div className="hero-carousel-controls">
        <div className="hero-carousel-dots" aria-label="Choose a banner">
          {banners.map((banner, index) => (
            <button
              className={`hero-carousel-dot${activeSlide === index ? " is-active" : ""}`}
              key={banner.src}
              type="button"
              aria-label={`Show banner ${index + 1}`}
              aria-current={activeSlide === index ? "true" : undefined}
              onClick={() => setActiveSlide(index)}
            />
          ))}
        </div>
        <button
          className="hero-carousel-toggle"
          type="button"
          aria-label={
            isPaused ? "Resume automatic banner rotation" : "Pause banner rotation"
          }
          onClick={() => setIsPaused((paused) => !paused)}
        >
          {isPaused ? (
            <Play size={16} aria-hidden="true" />
          ) : (
            <Pause size={16} aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}
