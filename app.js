(() => {
  "use strict";

  const WHATSAPP_NUMBER = "923499526530";
  const catalog = Array.isArray(window.NIKHAR_CATALOG) ? window.NIKHAR_CATALOG : [];
  const sizes = ["XS", "S", "M", "L", "XL"];
  const money = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });
  const keys = { cart: "nikhar-cart-v1", wishlist: "nikhar-wishlist-v1" };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const formatPKR = (amount) => `PKR ${money.format(amount)}`;
  const readStorage = (key, fallback) => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : fallback;
    } catch (error) {
      console.warn(`Could not read saved NIKHAR data for "${key}".`, error);
      return fallback;
    }
  };
  const writeStorage = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      showToast("Your browser could not save this change for next time.");
    }
  };
  const savedCart = readStorage(keys.cart, []);
  const savedWishlist = readStorage(keys.wishlist, []);

  const state = {
    category: "All",
    query: "",
    maxPrice: Number($("#price-filter").value),
    sort: "featured",
    wishlistOnly: false,
    cart: Array.isArray(savedCart) ? savedCart : [],
    wishlist: Array.isArray(savedWishlist) ? savedWishlist : [],
    selectedProduct: null,
    selectedSize: "M",
    selectedColour: "",
    detailQuantity: 1,
    toastTimer: null
  };

  const grid = $("#product-grid");
  const productDialog = $("#product-dialog");
  const detailContainer = $("#product-detail");
  const drawer = $("#cart-drawer");
  const overlay = $("#overlay");
  const checkoutDialog = $("#checkout-dialog");
  const noticeDialog = $("#notice-dialog");
  const toast = $("#toast");

  function productById(id) {
    return catalog.find((product) => product.id === id);
  }

  function saveCart() {
    state.cart = state.cart.filter((line) => productById(line.productId) && line.quantity > 0);
    writeStorage(keys.cart, state.cart);
    renderCart();
    renderCounts();
  }

  function saveWishlist() {
    state.wishlist = state.wishlist.filter((id) => productById(id));
    writeStorage(keys.wishlist, state.wishlist);
    renderProducts();
    renderCounts();
  }

  function renderCounts() {
    const quantity = state.cart.reduce((total, item) => total + item.quantity, 0);
    const cartCount = $(".cart-count");
    const wishlistCount = $(".wishlist-count");
    cartCount.textContent = quantity;
    cartCount.hidden = quantity === 0;
    wishlistCount.textContent = state.wishlist.length;
    wishlistCount.hidden = state.wishlist.length === 0;
    $("#drawer-count").textContent = quantity ? `(${quantity})` : "";
  }

  function visibleProducts() {
    let products = catalog.filter((product) => {
      const matchesCategory = state.category === "All" || product.category.includes(state.category);
      const matchesQuery = `${product.name} ${product.description} ${product.category.join(" ")} ${product.colour.join(" ")}`
        .toLowerCase().includes(state.query.toLowerCase());
      const matchesPrice = product.price <= state.maxPrice;
      const matchesWishlist = !state.wishlistOnly || state.wishlist.includes(product.id);
      return matchesCategory && matchesQuery && matchesPrice && matchesWishlist;
    });

    if (state.sort === "name") products.sort((a, b) => a.name.localeCompare(b.name));
    if (state.sort === "price-low") products.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
    if (state.sort === "price-high") products.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
    return products;
  }

  function renderProducts() {
    const products = visibleProducts();
    $("#results-count").textContent = `${products.length} ${products.length === 1 ? "piece" : "pieces"}`;
    $("#empty-state").hidden = products.length > 0;
    grid.hidden = products.length === 0;
    $(".clear-filters").hidden = state.category === "All" && !state.query && state.maxPrice === 7500 && !state.wishlistOnly;
    grid.innerHTML = products.map((product) => {
      const saved = state.wishlist.includes(product.id);
      const label = product.label ? `<span class="product-label">${escapeHTML(product.label)}</span>` : "";
      return `
        <article class="product-card">
          <div class="product-image-wrap">
            <img class="product-image" src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy" decoding="async" />
            ${label}
            <button class="heart-button${saved ? " is-saved" : ""}" type="button" data-wishlist="${escapeHTML(product.id)}" aria-label="${saved ? "Remove" : "Add"} ${escapeHTML(product.name)} ${saved ? "from" : "to"} wishlist" aria-pressed="${saved}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 10.1-8.8 10.1S3.2 14 3.2 8.8A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8.8 1.8Z"></path></svg>
            </button>
            <button class="quick-add" type="button" data-product="${escapeHTML(product.id)}">View piece <span aria-hidden="true">↗</span></button>
          </div>
          <div class="product-info">
            <div><h3 class="product-name">${escapeHTML(product.name)}</h3><span class="product-colour">${escapeHTML(product.colour.join(" · "))}</span></div>
            <span class="product-price">${formatPKR(product.price)}</span>
          </div>
        </article>`;
    }).join("");
    $$(".category-tab").forEach((tab) => tab.classList.toggle("is-active", tab.dataset.category === state.category && !state.wishlistOnly));
  }

  function renderCart() {
    const cartItems = $("#cart-items");
    const isEmpty = state.cart.length === 0;
    $("#cart-empty").hidden = !isEmpty;
    $("#drawer-summary").hidden = isEmpty;
    if (isEmpty) {
      cartItems.innerHTML = "";
      return;
    }

    cartItems.innerHTML = state.cart.map((line, index) => {
      const product = productById(line.productId);
      if (!product) return "";
      return `
        <article class="cart-line">
          <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy" />
          <div class="cart-line-info">
            <strong>${escapeHTML(product.name)}</strong>
            <span>Size ${escapeHTML(line.size)} · ${escapeHTML(line.colour)}</span>
            <span class="cart-line-price">${formatPKR(product.price)}</span>
            <div class="quantity-control" aria-label="Quantity">
              <button type="button" data-cart-action="decrease" data-index="${index}" aria-label="Decrease quantity">−</button>
              <span>${line.quantity}</span>
              <button type="button" data-cart-action="increase" data-index="${index}" aria-label="Increase quantity">+</button>
            </div>
          </div>
          <button class="remove-item" type="button" data-cart-action="remove" data-index="${index}" aria-label="Remove ${escapeHTML(product.name)}">×</button>
        </article>`;
    }).join("");

    const total = cartTotal();
    $("#cart-subtotal").textContent = formatPKR(total);
    $("#checkout-total").textContent = formatPKR(total);
  }

  function cartTotal() {
    return state.cart.reduce((total, line) => {
      const product = productById(line.productId);
      return total + (product ? product.price * line.quantity : 0);
    }, 0);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2500);
  }

  function openDrawer() {
    renderCart();
    overlay.hidden = false;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    $(".close-drawer").focus();
  }

  function closeDrawer() {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    overlay.hidden = true;
    document.body.classList.remove("no-scroll");
  }

  function addToCart(product, size, colour, quantity) {
    const existing = state.cart.find((line) =>
      line.productId === product.id && line.size === size && line.colour === colour
    );
    if (existing) existing.quantity += quantity;
    else state.cart.push({ productId: product.id, size, colour, quantity });
    saveCart();
    showToast(`${product.name} added to your bag`);
  }

  function openProduct(id) {
    const product = productById(id);
    if (!product) return;
    state.selectedProduct = product;
    state.selectedSize = product.sizes.includes("M") ? "M" : product.sizes[0];
    state.selectedColour = product.colour[0];
    state.detailQuantity = 1;
    renderProductDetail();
    productDialog.showModal();
  }

  function renderProductDetail() {
    const product = state.selectedProduct;
    if (!product) return;
    detailContainer.innerHTML = `
      <img class="detail-image" src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" />
      <div class="detail-copy">
        <p class="eyebrow">${escapeHTML(product.category[1] || "NIKHAR collection")}</p>
        <h2>${escapeHTML(product.name)}</h2>
        <p class="detail-price">${formatPKR(product.price)}</p>
        <p class="detail-description">${escapeHTML(product.description)}</p>
        <div class="option-group">
          <div class="option-label"><span>Choose size</span><span>XS–XL</span></div>
          <div class="size-options" role="group" aria-label="Available sizes">
            ${product.sizes.map((size) => `<button class="option-button size-choice${size === state.selectedSize ? " is-selected" : ""}" type="button" data-size="${escapeHTML(size)}" aria-pressed="${size === state.selectedSize}">${escapeHTML(size)}</button>`).join("")}
          </div>
        </div>
        <div class="option-group">
          <div class="option-label"><span>Colour</span><span>${escapeHTML(state.selectedColour)}</span></div>
          <div class="colour-options" role="group" aria-label="Available colours">
            ${product.colour.map((colour) => `<button class="option-button colour-choice${colour === state.selectedColour ? " is-selected" : ""}" type="button" data-colour="${escapeHTML(colour)}" aria-pressed="${colour === state.selectedColour}">${escapeHTML(colour)}</button>`).join("")}
          </div>
        </div>
        <div class="option-group">
          <div class="option-label"><span>Quantity</span></div>
          <div class="detail-quantity"><button type="button" data-quantity="-1" aria-label="Decrease quantity">−</button><span id="detail-quantity">${state.detailQuantity}</span><button type="button" data-quantity="1" aria-label="Increase quantity">+</button></div>
        </div>
        <div class="detail-actions">
          <button class="button button-dark detail-add" type="button">Add to bag <span aria-hidden="true">↗</span></button>
          <button class="button whatsapp-button detail-whatsapp" type="button">Order on WhatsApp <span aria-hidden="true">↗</span></button>
        </div>
      </div>`;
  }

  function productWhatsAppMessage(product, size, colour, quantity) {
    return [
      "Assalamu Alaikum NIKHAR, I'd like to order:",
      `Product: ${product.name}`,
      `Size: ${size}`,
      `Colour: ${colour}`,
      `Quantity: ${quantity}`,
      `Price: ${formatPKR(product.price)} each`,
      `Subtotal: ${formatPKR(product.price * quantity)}`,
      "Payment: Cash on delivery",
      "Delivery: Free"
    ].join("\n");
  }

  function openWhatsApp(message) {
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function checkoutMessage(formData) {
    const items = state.cart.map((line) => {
      const product = productById(line.productId);
      return product
        ? `• ${product.name} | Size ${line.size} | ${line.colour} | Qty ${line.quantity} | ${formatPKR(product.price)} each`
        : null;
    }).filter(Boolean);
    return [
      "Assalamu Alaikum NIKHAR, I'd like to place this order:",
      "",
      ...items,
      "",
      `Subtotal: ${formatPKR(cartTotal())}`,
      "Delivery: Free",
      "Payment: Cash on delivery",
      "",
      `Name: ${formData.get("name")}`,
      `Phone: ${formData.get("phone")}`,
      `Address: ${formData.get("address")}`,
      `City: ${formData.get("city")}`,
      formData.get("postal") ? `Postal code: ${formData.get("postal")}` : "",
      formData.get("note") ? `Order note: ${formData.get("note")}` : ""
    ].filter(Boolean).join("\n");
  }

  function resetFilters() {
    state.category = "All";
    state.query = "";
    state.maxPrice = 7500;
    state.wishlistOnly = false;
    $("#product-search").value = "";
    $("#price-filter").value = 7500;
    $("#price-value").textContent = formatPKR(7500);
    renderProducts();
  }

  function openPolicy(title) {
    $("#notice-title").textContent = title;
    $("#notice-copy").textContent = title === "Privacy Policy"
      ? "Your checkout and contact details are included only in a WhatsApp message that you choose to review and send. This storefront does not process online payments or send your details to a checkout server. Cart and wishlist selections are saved in this browser."
      : "NIKHAR's return and exchange timeframes and conditions have not been provided. Please contact us on WhatsApp before ordering if you would like to confirm eligibility and next steps.";
    noticeDialog.showModal();
  }

  $("#year").textContent = new Date().getFullYear();
  $("#price-value").textContent = formatPKR(state.maxPrice);
  renderProducts();
  renderCart();
  renderCounts();

  grid.addEventListener("click", (event) => {
    const wishlistButton = event.target.closest("[data-wishlist]");
    if (wishlistButton) {
      const id = wishlistButton.dataset.wishlist;
      state.wishlist = state.wishlist.includes(id)
        ? state.wishlist.filter((savedId) => savedId !== id)
        : [...state.wishlist, id];
      saveWishlist();
      return;
    }
    const productButton = event.target.closest("[data-product]");
    if (productButton) openProduct(productButton.dataset.product);
  });

  $$(".category-tab").forEach((tab) => tab.addEventListener("click", () => {
    state.category = tab.dataset.category;
    state.wishlistOnly = false;
    renderProducts();
  }));

  $("#product-search").addEventListener("input", (event) => {
    state.query = event.target.value.trim();
    state.wishlistOnly = false;
    renderProducts();
  });
  $("#price-filter").addEventListener("input", (event) => {
    state.maxPrice = Number(event.target.value);
    $("#price-value").textContent = formatPKR(state.maxPrice);
    renderProducts();
  });
  $("#product-sort").addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderProducts();
  });
  $(".clear-filters").addEventListener("click", resetFilters);
  $(".clear-empty").addEventListener("click", resetFilters);

  $(".search-toggle").addEventListener("click", () => {
    $("#shop").scrollIntoView({ behavior: "smooth" });
    window.setTimeout(() => $("#product-search").focus(), 350);
  });
  $(".wishlist-toggle").addEventListener("click", () => {
    state.wishlistOnly = !state.wishlistOnly;
    state.category = "All";
    state.query = "";
    state.maxPrice = 7500;
    $("#product-search").value = "";
    $("#price-filter").value = 7500;
    $("#price-value").textContent = formatPKR(7500);
    $("#shop").scrollIntoView({ behavior: "smooth" });
    renderProducts();
    if (state.wishlistOnly && !state.wishlist.length) showToast("Save a piece with the heart to start your wishlist.");
  });
  $(".cart-toggle").addEventListener("click", openDrawer);
  $(".close-drawer").addEventListener("click", closeDrawer);
  $(".close-and-shop").addEventListener("click", () => {
    closeDrawer();
    $("#shop").scrollIntoView({ behavior: "smooth" });
  });
  overlay.addEventListener("click", closeDrawer);

  $("#cart-items").addEventListener("click", (event) => {
    const button = event.target.closest("[data-cart-action]");
    if (!button) return;
    const index = Number(button.dataset.index);
    const line = state.cart[index];
    if (!line) return;
    if (button.dataset.cartAction === "remove") state.cart.splice(index, 1);
    if (button.dataset.cartAction === "increase") line.quantity += 1;
    if (button.dataset.cartAction === "decrease") {
      line.quantity -= 1;
      if (line.quantity < 1) state.cart.splice(index, 1);
    }
    saveCart();
  });

  detailContainer.addEventListener("click", (event) => {
    const sizeButton = event.target.closest("[data-size]");
    if (sizeButton) {
      state.selectedSize = sizeButton.dataset.size;
      renderProductDetail();
      return;
    }
    const colourButton = event.target.closest("[data-colour]");
    if (colourButton) {
      state.selectedColour = colourButton.dataset.colour;
      renderProductDetail();
      return;
    }
    const quantityButton = event.target.closest("[data-quantity]");
    if (quantityButton) {
      state.detailQuantity = Math.max(1, state.detailQuantity + Number(quantityButton.dataset.quantity));
      $("#detail-quantity").textContent = state.detailQuantity;
      return;
    }
    if (event.target.closest(".detail-add")) {
      addToCart(state.selectedProduct, state.selectedSize, state.selectedColour, state.detailQuantity);
      productDialog.close();
      return;
    }
    if (event.target.closest(".detail-whatsapp")) {
      openWhatsApp(productWhatsAppMessage(state.selectedProduct, state.selectedSize, state.selectedColour, state.detailQuantity));
    }
  });

  $(".checkout-open").addEventListener("click", () => {
    if (!state.cart.length) return;
    $("#checkout-total").textContent = formatPKR(cartTotal());
    checkoutDialog.showModal();
  });
  $(".checkout-close").addEventListener("click", () => checkoutDialog.close());
  $("#checkout-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!state.cart.length) {
      checkoutDialog.close();
      showToast("Your bag is empty.");
      return;
    }
    openWhatsApp(checkoutMessage(new FormData(event.currentTarget)));
    showToast("Your order is ready to review in WhatsApp.");
  });

  $("#contact-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    openWhatsApp([
      "Assalamu Alaikum NIKHAR, I have an enquiry:",
      `Name: ${data.get("name")}`,
      `Phone: ${data.get("phone")}`,
      `Message: ${data.get("message")}`
    ].join("\n"));
  });

  $$(".menu-toggle").forEach((button) => button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(open));
    $(".main-nav").classList.toggle("is-open", open);
  }));
  $$(".main-nav a").forEach((link) => link.addEventListener("click", () => {
    $(".main-nav").classList.remove("is-open");
    $(".menu-toggle").setAttribute("aria-expanded", "false");
  }));

  $$("[data-category-link]").forEach((link) => link.addEventListener("click", () => {
    const category = link.dataset.categoryLink;
    state.category = catalog.some((product) => product.category.includes(category)) ? category : "All";
    state.wishlistOnly = false;
    renderProducts();
  }));

  $$("[data-policy]").forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    openPolicy(link.dataset.policy);
  }));
  $(".notice-close").addEventListener("click", () => noticeDialog.close());
  $(".notice-ok").addEventListener("click", () => noticeDialog.close());

  [productDialog, checkoutDialog, noticeDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
})();
