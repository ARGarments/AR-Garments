'use client';

import { useState, useEffect } from 'react';
import { ShoppingCart, CreditCard, Heart } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Product } from '@/lib/adminData';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { fetchJson } from '@/lib/clientRequest';
import { getProductPath } from '@/lib/productSlug';
import { SoldOutImageOverlay, OutOfStockCardActions } from '@/components/OutOfStockCardParts';

export default function NewArrivals() {
  const [products, setProducts] = useState<Product[]>([]);
  const [addedIds, setAddedIds] = useState<{ [id: string]: boolean }>({});
  const router = useRouter();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  useEffect(() => {
    fetchJson<Record<string, unknown>[]>('/api/products?is_new_arrival=true')
      .then((data) => {
        if (!Array.isArray(data)) return;
        const mapped: Product[] = data.map((d: Record<string, unknown>) => ({
          id: d.id as string,
          name: d.name as string,
          price: d.price as string,
          numericPrice: d.numeric_price as number,
          pricePerPiece: Number(d.price_per_piece || 0),
          piecesPerSet: Number(d.pieces_per_set || 1),
          totalSetPrice: Number(d.total_set_price || 0),
          category: d.category as string,
          image: d.image as string,
          stock: typeof d.effective_stock === 'number'
            ? d.effective_stock
            : typeof d.stock === 'number'
            ? d.stock
            : 0,
          active: d.active as boolean,
          isNewArrival: d.is_new_arrival as boolean,
          isBestSeller: d.is_best_seller as boolean,
          order: typeof d.sort_order === 'number' ? d.sort_order : Number(d.sort_order || 0),
        }));
        setProducts(
          mapped
            .filter((p) => p.active)
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        );
      })
      .catch(() => {
        setProducts([]);
      });
  }, []);

  const activeProducts = products.filter((p) => p.active);
  if (activeProducts.length === 0) return null;

  return (
    <section data-reveal className="content-auto-section py-10 bg-white">
      <div className="container mx-auto px-4 sm:px-8 lg:px-12">
        {/* Section Header */}
        <div className="flex justify-between items-center mb-5 sm:mb-8">
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">New Arrivals</h2>
            <p className="text-xs sm:text-sm text-gray-400 hidden md:block">Fresh Styles Handpicked for You</p>
          </div>
          <Link
            href="/category"
            className="premium-button text-xs sm:text-sm font-semibold text-white bg-[#083028] hover:bg-[#051e19] px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg transition-all hover:-translate-y-0.5 hover:shadow-md flex-shrink-0"
          >
            View All →
          </Link>
        </div>

        {/* Product Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {activeProducts.map((product) => {
            const wishlisted = isInWishlist(product.id);
            const isOutOfStock = typeof product.stock === 'number' && product.stock <= 0;
            return (
              <div
                key={product.id}
                className="premium-card group bg-white border border-gray-200 rounded-xl sm:rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                {/* Image area */}
                <div className="relative bg-white w-full aspect-square px-3.5 py-1.5 sm:px-4 sm:py-2 overflow-hidden">
                  <Link href={getProductPath({ id: product.id, name: product.name })} className="relative block w-full h-full">
                    {isOutOfStock && <SoldOutImageOverlay />}
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      className={`object-contain object-center ${isOutOfStock ? 'grayscale-[25%] brightness-95' : ''}`}
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    />
                  </Link>
                  {/* Wishlist Heart Button */}
                  <button
                    onClick={() => toggleWishlist({
                      id: product.id,
                      name: product.name,
                      price: product.price,
                      numericPrice: product.numericPrice,
                      image: product.image,
                      category: product.category,
                    })}
                    className={`micro-icon absolute top-2 right-2 w-7 h-7 rounded-full shadow flex items-center justify-center transition-colors ${
                      wishlisted
                        ? 'bg-rose-600 text-white'
                        : 'bg-white/90 hover:bg-white text-gray-500 hover:text-rose-600'
                    }`}
                    aria-label="Toggle wishlist"
                  >
                    <Heart size={13} className={wishlisted ? 'fill-white' : ''} />
                  </button>
                </div>

                {/* Info */}
                <div className="p-2.5 sm:p-4 flex flex-col justify-between flex-1">
                  <div>
                    <Link href={getProductPath({ id: product.id, name: product.name })} className="block">
                      <h3 className="font-bold text-gray-900 text-xs sm:text-sm md:text-base leading-snug mb-1 line-clamp-2 hover:text-[#083028] transition-colors">{product.name}</h3>
                    </Link>
                    <p className="text-xs sm:text-sm md:text-base font-bold text-[#083028] mb-2 sm:mb-3">
                      {(() => {
                        const pcs = Math.max(1, Number(product.piecesPerSet || 1));
                        const baseTotal = Number(product.totalSetPrice || 0) || Number(product.numericPrice || 0);
                        const perPiece =
                          Number(product.pricePerPiece || 0) > 0
                            ? Number(product.pricePerPiece)
                            : pcs > 1 && baseTotal > 0
                            ? Math.round(baseTotal / pcs)
                            : Number(product.numericPrice || 0);
                        return perPiece > 0 ? (
                          <>₹{perPiece.toLocaleString('en-IN')} <span className="text-[10px] font-semibold text-gray-500">/ pc</span></>
                        ) : (
                          product.price
                        );
                      })()}
                    </p>
                  </div>
                  {/* Action buttons */}
                  {isOutOfStock ? (
                    <OutOfStockCardActions
                      productId={product.id}
                      productName={product.name}
                      productImage={product.image}
                    />
                  ) : (
                    <div className="flex flex-col gap-1.5 sm:gap-2">
                      <button
                        onClick={() => {
                          addToCart(product, 1);
                          setAddedIds((prev) => ({ ...prev, [product.id]: true }));
                          setTimeout(() => {
                            setAddedIds((prev) => ({ ...prev, [product.id]: false }));
                          }, 1500);
                        }}
                        className={`premium-button w-full border py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs md:text-sm font-medium transition-all duration-200 flex items-center justify-center gap-1.5 ${
                          addedIds[product.id]
                            ? 'bg-[#083028] text-white border-[#083028]'
                            : 'border-gray-300 bg-[#F5F1E8] hover:bg-[#083028] hover:text-white hover:border-[#083028] text-gray-700'
                        }`}
                      >
                        <ShoppingCart size={13} strokeWidth={1.5} />
                        {addedIds[product.id] ? 'Added ✓' : 'Add to Cart'}
                      </button>
                      <button
                        onClick={() => {
                          addToCart(product, 1);
                          router.push('/cart');
                        }}
                        className="premium-button w-full bg-[#083028] hover:bg-[#051e19] hover:shadow-md text-white py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs md:text-sm font-medium transition-all duration-200 flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CreditCard size={13} strokeWidth={1.5} />
                        Buy Now
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
