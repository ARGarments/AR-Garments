/**
 * Converts a product name into a clean, URL-safe slug (e.g. "Embroidered Red Saree" -> "embroidered-red-saree").
 */
export function slugifyProductName(name: string): string {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Builds the canonical storefront URL path for a product using its product name slug.
 * Falls back to product.id only if the name produces an empty slug.
 */
export function getProductPath(product: { id: string | number; name?: string }): string {
  const slug = product.name ? slugifyProductName(product.name) : '';
  if (slug) {
    return `/product/${slug}`;
  }
  return `/product/${encodeURIComponent(String(product.id))}`;
}
