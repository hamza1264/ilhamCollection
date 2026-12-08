"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import {
  FREE_SHIPPING_THRESHOLD,
  getCartSnapshot,
  getServerCartSnapshot,
  getShippingCost,
  saveCart,
  subscribeToCart,
  subscribeToCartDrawer,
} from "@/data/cartStore";
import "./CartDrawer.css";

export default function CartDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const closeButtonRef = useRef(null);
  const cart = JSON.parse(
    useSyncExternalStore(subscribeToCart, getCartSnapshot, getServerCartSnapshot)
  );

  useEffect(() => subscribeToCartDrawer(() => setIsOpen(true)), []);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [isOpen]);

  const closeDrawer = () => setIsOpen(false);
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );
  const shipping = getShippingCost(subtotal);
  const shippingProgress = Math.min(
    (subtotal / FREE_SHIPPING_THRESHOLD) * 100,
    100
  );

  const changeQuantity = (itemToUpdate, amount) => {
    saveCart(
      cart.map((item) =>
        String(item.productId) === String(itemToUpdate.productId) &&
        item.size === itemToUpdate.size &&
        item.color === itemToUpdate.color
          ? { ...item, quantity: Math.max(1, item.quantity + amount) }
          : item
      )
    );
  };

  const removeItem = (itemToRemove) => {
    saveCart(
      cart.filter(
        (item) =>
          String(item.productId) !== String(itemToRemove.productId) ||
          item.size !== itemToRemove.size ||
          item.color !== itemToRemove.color
      )
    );
  };

  return (
    <>
      <button
        type="button"
        className={`cart-drawer-backdrop${isOpen ? " is-open" : ""}`}
        aria-label="Close cart"
        aria-hidden={!isOpen}
        tabIndex={isOpen ? 0 : -1}
        onClick={closeDrawer}
      />
      <aside
        className={`cart-drawer${isOpen ? " is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <header className="cart-drawer-header">
          <div className="cart-drawer-heading">
            <span className="cart-drawer-icon">
              <ShoppingBag aria-hidden="true" />
            </span>
            <div>
              <h2>Your Cart</h2>
              <p>{itemCount} {itemCount === 1 ? "item" : "items"}</p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            className="cart-drawer-close"
            type="button"
            aria-label="Close cart"
            tabIndex={isOpen ? 0 : -1}
            onClick={closeDrawer}
          >
            <X aria-hidden="true" />
          </button>
        </header>

        {cart.length > 0 ? (
          <>
            <div className="cart-drawer-shipping">
              <p>
                <Truck aria-hidden="true" />
                {shipping === 0
                  ? "Unlocked FREE nationwide delivery!"
                  : `Spend Rs. ${(FREE_SHIPPING_THRESHOLD - subtotal).toLocaleString()} more for free delivery`}
              </p>
              <div
                className="cart-drawer-progress"
                role="progressbar"
                aria-label="Progress toward free delivery"
                aria-valuemin={0}
                aria-valuemax={FREE_SHIPPING_THRESHOLD}
                aria-valuenow={Math.min(subtotal, FREE_SHIPPING_THRESHOLD)}
              >
                <span style={{ width: `${shippingProgress}%` }} />
              </div>
            </div>

            <div className="cart-drawer-items">
              {cart.map((item) => (
                <article
                  className="cart-drawer-item"
                  key={`${item.productId}-${item.size}-${item.color}`}
                >
                  <Link
                    className="cart-drawer-item-image"
                    href={`/detailPage/${item.productId}`}
                    onClick={closeDrawer}
                    tabIndex={isOpen ? 0 : -1}
                    aria-label={`View ${item.title}`}
                  >
                    <Image
                      src={item.image}
                      alt=""
                      width={80}
                      height={80}
                    />
                  </Link>
                  <div className="cart-drawer-item-details">
                    <Link
                      className="cart-drawer-item-title"
                      href={`/detailPage/${item.productId}`}
                      onClick={closeDrawer}
                      tabIndex={isOpen ? 0 : -1}
                    >
                      {item.title}
                    </Link>
                    <strong>Rs. {item.price.toLocaleString()}</strong>
                    <p>Size: {item.size} · Color: {item.color}</p>
                    <div className="cart-drawer-item-actions">
                      <div className="cart-drawer-quantity">
                        <button
                          type="button"
                          aria-label={`Decrease ${item.title} quantity`}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => changeQuantity(item, -1)}
                        >
                          <Minus aria-hidden="true" />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${item.title} quantity`}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => changeQuantity(item, 1)}
                        >
                          <Plus aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="cart-drawer-remove"
                        aria-label={`Remove ${item.title} from cart`}
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => removeItem(item)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <footer className="cart-drawer-footer">
              <div className="cart-drawer-totals">
                <p>
                  <span>Subtotal</span>
                  <strong>Rs. {subtotal.toLocaleString()}</strong>
                </p>
                <p>
                  <span>Delivery Fee</span>
                  <strong className={shipping === 0 ? "is-free" : ""}>
                    {shipping === 0 ? "FREE" : `Rs. ${shipping.toLocaleString()}`}
                  </strong>
                </p>
                <p className="cart-drawer-total">
                  <span>Total</span>
                  <strong>Rs. {(subtotal + shipping).toLocaleString()}</strong>
                </p>
              </div>
              <div className="cart-drawer-buttons">
                <Link
                  className="cart-drawer-view-cart"
                  href="/cart"
                  onClick={closeDrawer}
                  tabIndex={isOpen ? 0 : -1}
                >
                  View Full Cart
                </Link>
                <Link
                  className="cart-drawer-checkout"
                  href="/login?returnTo=%2Fcheckout"
                  onClick={closeDrawer}
                  tabIndex={isOpen ? 0 : -1}
                >
                  Sign In &amp; Checkout
                </Link>
              </div>
            </footer>
          </>
        ) : (
          <div className="cart-drawer-empty">
            <p>Your cart is empty.</p>
            <Link href="/shop" onClick={closeDrawer} tabIndex={isOpen ? 0 : -1}>
              Continue Shopping
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
