import { Award, Scissors, ShoppingBag, Truck, Headset } from "lucide-react";
import HeroCarousel from "./HeroCarousel";
import "./hero.css";

export default function Home() {
  return (
    <main className="hero-section">
      <h1 className="visually-hidden">
        Wear Your Style, Stitched Your Way
      </h1>

      <HeroCarousel />

      <div className="features-bar">
        <div className="feature-item">
          <span className="feature-icon">
            <Award size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="feature-text">
            <h4>Premium Quality</h4>
            <p>Finest Fabrics</p>
          </div>
        </div>

        <div className="feature-item">
          <span className="feature-icon">
            <Scissors size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="feature-text">
            <h4>Custom Stitching</h4>
            <p>Exactly Your Design</p>
          </div>
        </div>

        <div className="feature-item">
          <span className="feature-icon">
            <ShoppingBag size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="feature-text">
            <h4>Easy Ordering</h4>
            <p>Simple 2 Options</p>
          </div>
        </div>

        <div className="feature-item">
          <span className="feature-icon">
            <Truck size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="feature-text">
            <h4>Secure Delivery</h4>
            <p>Safe &amp; Fast Delivery</p>
          </div>
        </div>

        <div className="feature-item">
          <span className="feature-icon">
            <Headset size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="feature-text">
            <h4>Customer Support</h4>
            <p>We&apos;re Here For You</p>
          </div>
        </div>
      </div>
    </main>
  );
}
