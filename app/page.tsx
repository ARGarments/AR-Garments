import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Features from "@/components/Features";
import ShopByCategory from "@/components/ShopByCategory";
import NewSeasonBanner from "@/components/NewSeasonBanner";
import NewArrivals from "@/components/NewArrivals";
import CollectionBanners from "@/components/CollectionBanners";
import BestSellers from "@/components/BestSellers";
import PromotionalBanners from "@/components/PromotionalBanners";
import WhyChooseUs from "@/components/WhyChooseUs";
import WhatsAppCommunity from "@/components/WhatsAppCommunity";
import Footer from "@/components/Footer";
import { getServiceSupabase } from "@/lib/supabase";
import { type HeroSlide } from "@/lib/adminData";
import { readHomepageBanners } from "@/lib/homepageBanners";
import { readPromotionalBanners } from "@/lib/promotionalBanners";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getInitialHeroSlides(): Promise<HeroSlide[] | undefined> {
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from("hero_slides")
      .select("*")
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) return undefined;

    const mapped: HeroSlide[] = data
      .map((d: Record<string, unknown>) => ({
        id: String(d.id || ""),
        title: String(d.title || ""),
        subtitle: String(d.subtitle || ""),
        buttonText: String(d.button_text || "Shop Now"),
        buttonLink: String(d.button_link || "/category"),
        image: String(d.image || ""),
        label: String(d.label || ""),
        active: d.active !== false,
        order: typeof d.sort_order === "number" ? d.sort_order : 0,
      }))
      .filter((s) => s.image && !s.image.startsWith("blob:"));

    return mapped.length > 0 ? mapped : undefined;
  } catch {
    return undefined;
  }
}

export default async function Home() {
  const [heroSlides, banners, promoBanners] = await Promise.all([
    getInitialHeroSlides(),
    readHomepageBanners(),
    readPromotionalBanners(),
  ]);

  const primaryBanner = banners.find((b) => b.id === "new-season");
  const collectionBanners = banners.filter((b) => b.slotGroup === "collection");

  return (
    <main className="min-h-screen bg-secondary">
      <Header />
      <Hero initialSlides={heroSlides} />
      <Features />
      <ShopByCategory />
      <NewSeasonBanner banner={primaryBanner} />
      <NewArrivals />
      <CollectionBanners banners={collectionBanners} />
      <BestSellers />
      <PromotionalBanners banners={promoBanners} />
      <WhyChooseUs />
      <WhatsAppCommunity />
      <Footer />
    </main>
  );
}
