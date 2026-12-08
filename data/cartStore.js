export const CART_STORAGE_KEY = 'maintainiq-cart';
const CART_UPDATED_EVENT = 'maintainiq-cart-updated';
const CART_DRAWER_OPEN_EVENT = 'maintainiq-cart-drawer-open';
export const FREE_SHIPPING_THRESHOLD = 5000;
export const SHIPPING_FEE = 250;

export function getShippingCost(subtotal) {
  return subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD
    ? 0
    : SHIPPING_FEE;
}

export function getCartSnapshot() {
  return localStorage.getItem(CART_STORAGE_KEY) || '[]';
}

export function getServerCartSnapshot() {
  return '[]';
}

export function subscribeToCart(callback) {
  window.addEventListener('storage', callback);
  window.addEventListener(CART_UPDATED_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(CART_UPDATED_EVENT, callback);
  };
}

export function saveCart(items) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CART_UPDATED_EVENT));
}

export function openCartDrawer() {
  window.dispatchEvent(new Event(CART_DRAWER_OPEN_EVENT));
}

export function subscribeToCartDrawer(callback) {
  window.addEventListener(CART_DRAWER_OPEN_EVENT, callback);
  return () => window.removeEventListener(CART_DRAWER_OPEN_EVENT, callback);
}

export function addCartItem(cartItem) {
  const currentCart = JSON.parse(getCartSnapshot());
  const existingItem = currentCart.find(
    (item) =>
      String(item.productId) === String(cartItem.productId) &&
      item.size === cartItem.size &&
      item.color === cartItem.color
  );

  if (existingItem) {
    existingItem.quantity += cartItem.quantity;
  } else {
    currentCart.push(cartItem);
  }

  saveCart(currentCart);
  openCartDrawer();
}
