# NIKHAR storefront

A lightweight, dependency-free storefront. Open `index.html` in a browser or serve this folder with `python3 -m http.server 8000` and visit `http://localhost:8000`.

## Updating the catalogue

Edit `NIKHAR_CATALOG` in `catalog.js` to add, edit, or remove products. Each product has an `id`, `name`, `price` (PKR), `category` array, `colour` array, `sizes` array, `image` URL, `description`, and optional `label`. The storefront uses these entries for product cards, search and filters, product details, cart, and WhatsApp order messages. Use only sizes and colours you can fulfil; the catalogue does not claim live stock.

## Orders and checkout

Customers choose a size and colour, add items to a browser-saved cart, then submit delivery details to create a WhatsApp message for **+92 349 9526530**. Individual product orders include product, size, colour, quantity, and price. Payment is cash on delivery and delivery is free. No card details or online payments are collected.

The page uses NIKHAR's supplied photographs from `assets/`. Replace the `image` paths in `catalog.js` and the image paths in `index.html` with additional approved NIKHAR photography when available.
