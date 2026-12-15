'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Plus, Search, Upload, Trash2, Edit2,
  ImageIcon, Loader2, X, Sparkles, Flame, RefreshCw, Star,
  Info, Truck, ArrowLeft, Check, Box, Tag, Ruler,
  Shirt, DollarSign, Scale, Percent, FileCheck,
  Link as LinkIcon, Home, Crown, Award, Store,
  Layers, Package, CheckCircle2, Bookmark, AlertCircle, Settings, ChevronDown
} from 'lucide-react';
import { Product } from '@/lib/adminData';
import { useToast } from '@/context/ToastContext';

const DEFAULT_CATEGORIES = [
  'All', 'Sarees', 'Suits & Dress Material',
  'Dupatta Sets', 'Men Fashion', 'Kids Fashion',
];

const COMMON_BRANDS = [
  'AR Garment',
  'Kashvi Creations',
  'Samyakk',
  'Manyavar',
  'Biba',
  'FabIndia',
  'Craftsvilla',
  'Surat Wholesalers',
];

const COMMON_HSN_CODES = [
  { code: '6204', desc: "Women's Sarees, Suits, Kurtis, Dress Material (Woven)" },
  { code: '5208', desc: 'Cotton Sarees & Cotton Fabrics' },
  { code: '5407', desc: 'Silk, Georgette, Chiffon & Synthetic Fabrics' },
  { code: '6211', desc: 'Ethnic Dupattas, Shawls & Traditional Wear' },
  { code: '6203', desc: "Men's Kurta, Sherwani & Ethnic Wear" },
  { code: '6209', desc: "Kids' Ethnic Wear & Garments" },
];

type CategoryOption = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  active: boolean;
};

type CustomSpec = {
  label: string;
  value: string;
};

// Full Variant type matching the new product_variants table and Screenshot 1
export type VariantRecord = {
  id: string;
  variantType: 'set_size' | 'individual';
  size: string;
  piecesPerSet: number;
  pricePerPiece: number;
  totalSetPrice: number;
  availableSets: number;
  totalStockPieces: number;
  availablePieces: number;
  weight: string;
  weightUnit: string;
  gstRate: string;
  skuId: string;
  purchasePrice: number;
  hsnCode: string;
  colour: string;
  fabric: string;
  work: string;
  fitShape: string;
  sleeveLength: string;
  length: string;
  customSpecifications: CustomSpec[];
};

type ProductFormData = {
  id?: string;
  name: string;
  categoryId: string;
  category: string;
  subcategoryId: string;
  brand: string;
  description: string;
  image: string;
  images: string[];
  fabric: string;
  colour: string;
  work: string;
  length: string;
  occasion: string;
  fitShape: string;
  sleeveLength: string;
  customSpecifications: CustomSpec[];
  size: string;
  piecesPerSet: number;
  pricePerPiece: number;
  totalSetPrice: number;
  purchasePrice: number;
  totalStockPieces: number;
  stockSets: number;
  weight: string;
  weightUnit: string;
  gstRate: string;
  hsnCode: string;
  skuId: string;
  variants: VariantRecord[];
  shippingCare: string;
  youtubeUrl: string;
  facebookUrl: string;
  instagramUrl: string;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isPremium: boolean;
  isGold: boolean;
  tags: string[];
  active: boolean;
  // Delivery Type (per-product override)
  deliveryType: 'standard' | 'low_margin';
  deliveryChargeAmount: number;
  isNonReturnable: boolean;
  // Party Stock Integration
  partyInvolved: boolean;
  partyId: string;
  partyName: string;
  partyCostPrice: number;
  sizeChart?: {
    metrics: string[];
    rows: Array<{ size: string; values: Record<string, string> }>;
  };
};

const initialFormData = (): ProductFormData => ({
  name: '',
  categoryId: '',
  category: 'Sarees',
  subcategoryId: '',
  brand: 'AR Garment',
  description: '',
  image: '',
  images: [],
  fabric: '',
  colour: '',
  work: '',
  length: '',
  occasion: '',
  fitShape: '',
  sleeveLength: '',
  customSpecifications: [],
  size: '',
  piecesPerSet: 6,
  pricePerPiece: 135,
  totalSetPrice: 810,
  purchasePrice: 0,
  totalStockPieces: 150,
  stockSets: 25,
  weight: '5',
  weightUnit: 'kg',
  gstRate: '5%',
  hsnCode: '6204',
  skuId: '',
  variants: [],
  shippingCare: 'Dispatch Time: Dispatched within 24 hours | Wash Care: Dry Clean Recommended | Returns: 7-day easy exchange & return',
  youtubeUrl: '',
  facebookUrl: '',
  instagramUrl: '',
  isNewArrival: true,
  isBestSeller: false,
  isPremium: false,
  isGold: false,
  tags: [],
  active: true,
  deliveryType: 'standard',
  deliveryChargeAmount: 0,
  isNonReturnable: false,
  partyInvolved: false,
  partyId: '',
  partyName: '',
  partyCostPrice: 0,
});

const defaultVariant = (parentForm: ProductFormData): VariantRecord => ({
  id: `var-${Date.now()}`,
  variantType: 'set_size',
  size: parentForm.size || '',
  piecesPerSet: parentForm.piecesPerSet || 6,
  pricePerPiece: parentForm.pricePerPiece || 135,
  totalSetPrice: (parentForm.piecesPerSet || 6) * (parentForm.pricePerPiece || 135),
  availableSets: parentForm.stockSets || 25,
  totalStockPieces: (parentForm.piecesPerSet || 6) * (parentForm.stockSets || 25),
  availablePieces: 25,
  weight: parentForm.weight || '5',
  weightUnit: parentForm.weightUnit || 'kg',
  gstRate: parentForm.gstRate || '5%',
  skuId: `SKU-${Date.now().toString().slice(-4)}`,
  purchasePrice: parentForm.purchasePrice || 0,
  hsnCode: parentForm.hsnCode || '6204',
  colour: parentForm.colour || 'Black',
  fabric: parentForm.fabric || 'Cotton Blend',
  work: parentForm.work || 'Printed',
  fitShape: parentForm.fitShape || 'Regular Fit',
  sleeveLength: parentForm.sleeveLength || 'Half Sleeve',
  length: parentForm.length || 'Standard',
  customSpecifications: [],
});

export default function AdminProductsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categoriesList, setCategoriesList] = useState<string[]>(DEFAULT_CATEGORIES);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Homepage Badges column expansion state (product ID -> expanded)
  const [expandedBadges, setExpandedBadges] = useState<Record<string, boolean>>({});

  const toggleBadges = (productId: string) => {
    setExpandedBadges((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  };

  // Helper to render homepage badges with "+X more" expandable toggle
  const renderHomepageBadges = (product: Product) => {
    const badges: { key: string; el: React.ReactNode }[] = [];
    if (product.isNewArrival) {
      badges.push({
        key: 'new',
        el: (
          <span key="new" className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
            <Sparkles size={10} /> New
          </span>
        ),
      });
    }
    if (product.isBestSeller) {
      badges.push({
        key: 'best',
        el: (
          <span key="best" className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
            <Flame size={10} /> Best
          </span>
        ),
      });
    }
    if (product.isPremium) {
      badges.push({
        key: 'premium',
        el: (
          <span key="premium" className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
            <Crown size={10} /> Premium
          </span>
        ),
      });
    }
    if (product.isGold) {
      badges.push({
        key: 'gold',
        el: (
          <span key="gold" className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-yellow-100 text-yellow-800">
            <Award size={10} /> Gold
          </span>
        ),
      });
    }
    if (Array.isArray(product.tags)) {
      product.tags.forEach((t, i) => {
        badges.push({
          key: `tag-${i}-${t}`,
          el: (
            <span key={`tag-${i}-${t}`} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#083028]/10 text-[#083028] border border-[#083028]/20">
              <Tag size={9} /> {t}
            </span>
          ),
        });
      });
    }

    if (badges.length === 0) {
      return <span className="text-gray-300 text-xs">—</span>;
    }

    if (badges.length === 1) {
      return <div className="inline-flex items-center justify-center">{badges[0].el}</div>;
    }

    const isExpanded = !!expandedBadges[product.id];
    if (!isExpanded) {
      return (
        <div className="inline-flex items-center gap-1.5 justify-center">
          {badges[0].el}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleBadges(product.id);
            }}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-300 transition-all cursor-pointer shadow-xs active:scale-95"
            title={`Show all ${badges.length} badges`}
          >
            +{badges.length - 1} more
          </button>
        </div>
      );
    }

    return (
      <div className="inline-flex items-center gap-1.5 flex-wrap justify-center max-w-[210px]">
        {badges.map((b) => b.el)}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleBadges(product.id);
          }}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 hover:bg-gray-200 text-gray-600 transition-all cursor-pointer shadow-xs active:scale-95"
          title="Show less"
        >
          Less
        </button>
      </div>
    );
  };

  // Page view mode: 'list' (catalog table) or 'form' (add/edit form)
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormData>(initialFormData());

  // Tags state
  const [tagInput, setTagInput] = useState('');
  const [availableTags, setAvailableTags] = useState<string[]>([]);

  // Custom Specification inputs & edit state
  const [newSpecLabel, setNewSpecLabel] = useState('');
  const [newSpecValue, setNewSpecValue] = useState('');
  const [editingSpecIndex, setEditingSpecIndex] = useState<number | null>(null);
  const [editingSpecLabel, setEditingSpecLabel] = useState('');
  const [editingSpecValue, setEditingSpecValue] = useState('');

  // Load saved custom tags from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ar_available_tags');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAvailableTags((prev) => Array.from(new Set([...prev, ...parsed])));
        }
      }
    } catch {}
  }, []);

  const handleAddTag = () => {
    const newTag = tagInput.trim().replace(/,$/, '');
    if (!newTag) return;

    // 1. Add to available tags list & persist
    setAvailableTags((prev) => {
      const updated = Array.from(new Set([...prev, newTag]));
      try {
        localStorage.setItem('ar_available_tags', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 2. Select/tick the tag for current product
    if (!(formData.tags || []).includes(newTag)) {
      setFormData((prev) => ({
        ...prev,
        tags: [...(prev.tags || []), newTag],
      }));
    }

    setTagInput('');
  };

  const handleDeleteAvailableTag = (tagToDelete: string) => {
    setAvailableTags((prev) => {
      const updated = prev.filter((t) => t !== tagToDelete);
      try {
        localStorage.setItem('ar_available_tags', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    setFormData((prev) => ({
      ...prev,
      tags: (prev.tags || []).filter((t) => t !== tagToDelete),
    }));
  };

  // Upload & Helper modals
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [showHsnModal, setShowHsnModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const applyFormat = (command: string) => {
    document.execCommand(command, false);
    editorRef.current?.focus();
  };

  // Dynamic sizes list from DB & modals
  const [sizesList, setSizesList] = useState<string[]>([
    'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL',
    'Set of All Sizes (S, M, L, XL, XXL)', 'Unstitched'
  ]);
  const [showManageSizesModal, setShowManageSizesModal] = useState(false);
  const [showSizeChartModal, setShowSizeChartModal] = useState(false);
  const [newSizeInput, setNewSizeInput] = useState('');

  // Size chart state
  const [sizeChartMetrics, setSizeChartMetrics] = useState<string[]>([
    'Top Chest', 'Top Waist', 'Top Length', 'Shoulder', 'Inseam (Custom)'
  ]);
  const [sizeChartRows, setSizeChartRows] = useState<Array<{ size: string; values: Record<string, string> }>>([
    { size: 'M', values: { 'Top Chest': '38 in', 'Top Waist': '32 in', 'Top Length': '24 in', 'Shoulder': '24 in', 'Inseam (Custom)': '30 in' } },
    { size: 'S', values: { 'Top Chest': '39 in', 'Top Waist': '32 in', 'Top Length': '24 in', 'Shoulder': '26 in', 'Inseam (Custom)': '30 in' } },
    { size: 'L', values: { 'Top Chest': '32 in', 'Top Waist': '32 in', 'Top Length': '25 in', 'Shoulder': '26 in', 'Inseam (Custom)': '37 in' } },
  ]);

  // Load Sizes from DB
  const loadSizes = async () => {
    try {
      const res = await fetch('/api/sizes');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setSizesList(data.map((item: { name: string }) => item.name));
        }
      }
    } catch (err) {
      console.error('Error fetching sizes:', err);
    }
  };

  useEffect(() => {
    loadSizes();
  }, []);

  const handleAddCustomSize = async (nameToAdd?: string) => {
    const sizeName = (nameToAdd || newSizeInput).trim();
    if (!sizeName) return;
    if (sizesList.includes(sizeName)) {
      toast.info('This size already exists.');
      return;
    }
    try {
      const res = await fetch('/api/sizes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: sizeName }),
      });
      if (res.ok) {
        setSizesList((prev) => [...prev, sizeName]);
        setFormData((prev) => {
          const prevSizes = prev.size.split(',').map((x) => x.trim()).filter(Boolean);
          if (!prevSizes.includes(sizeName)) prevSizes.push(sizeName);
          return { ...prev, size: prevSizes.join(', ') };
        });
        setNewSizeInput('');
        toast.success(`Size "${sizeName}" added!`);
      } else {
        toast.error('Failed to add size.');
      }
    } catch {
      toast.error('Network error adding size.');
    }
  };

  const handleDeleteCustomSize = async (sizeName: string) => {
    if (!confirm(`Delete size "${sizeName}"?`)) return;
    try {
      const res = await fetch(`/api/sizes?name=${encodeURIComponent(sizeName)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSizesList((prev) => prev.filter((s) => s !== sizeName));
        const selectedSizes = formData.size.split(',').map((x) => x.trim()).filter(Boolean);
        if (selectedSizes.includes(sizeName)) {
          const remaining = selectedSizes.filter((x) => x !== sizeName);
          setFormData((prev) => ({ ...prev, size: remaining.join(', ') }));
        }
        toast.success(`Size "${sizeName}" deleted.`);
      }
    } catch {
      toast.error('Failed to delete size.');
    }
  };

  const handleEditCustomSize = async (oldSizeName: string) => {
    const newName = prompt(`Edit size name:`, oldSizeName);
    if (!newName || !newName.trim() || newName.trim() === oldSizeName) return;
    const trimmed = newName.trim();
    try {
      const res = await fetch('/api/sizes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldName: oldSizeName, newName: trimmed }),
      });
      if (res.ok) {
        setSizesList((prev) => prev.map((s) => (s === oldSizeName ? trimmed : s)));
        const selectedSizes = formData.size.split(',').map((x) => x.trim()).filter(Boolean);
        if (selectedSizes.includes(oldSizeName)) {
          const updated = selectedSizes.map((x) => (x === oldSizeName ? trimmed : x));
          setFormData((prev) => ({ ...prev, size: updated.join(', ') }));
        }
        // Also update size chart if it uses this size
        setSizeChartRows((prev) =>
          prev.map((r) => (r.size === oldSizeName ? { ...r, size: trimmed } : r))
        );
        toast.success(`Size updated to "${trimmed}"!`);
      } else {
        toast.error('Failed to update size.');
      }
    } catch {
      toast.error('Network error updating size.');
    }
  };

  // Available Parties for Assignment
  const [availableParties, setAvailableParties] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    fetch('/api/admin/parties?active=true')
      .then((res) => (res.ok ? res.json() : { parties: [] }))
      .then((data) => {
        if (data && Array.isArray(data.parties)) {
          setAvailableParties(data.parties.map((p: { id: string; name: string }) => ({ id: p.id, name: p.name })));
        }
      })
      .catch(() => {});
  }, []);

  // ─── Load Products ──────────────────────────────────────────────────────────
  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) throw new Error('Failed to load products');
      const data = await res.json();
      const mapped: Product[] = (Array.isArray(data) ? data : []).map((d: Record<string, unknown>) => ({
        id: String(d.id),
        name: String(d.name || ''),
        price: String(d.price || ''),
        numericPrice: Number(d.numeric_price) || 0,
        category: String(d.category || ''),
        categoryId: d.category_id ? String(d.category_id) : undefined,
        subcategoryId: d.subcategory_id ? String(d.subcategory_id) : null,
        brand: d.brand ? String(d.brand) : '',
        image: String(d.image || ''),
        images: Array.isArray(d.images) && d.images.length > 0
          ? (d.images as string[])
          : (d.image ? [String(d.image)] : []),
        description: String(d.description || ''),
        specification: String(d.specification || ''),
        shippingCare: String(d.shipping_care || ''),
        stock: Number(d.stock) || 0,
        active: Boolean(d.active !== false),
        isNewArrival: Boolean(d.is_new_arrival),
        isBestSeller: Boolean(d.is_best_seller),
        isPremium: Boolean(d.is_premium),
        isGold: Boolean(d.is_gold),
        tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
        order: Number(d.sort_order) || 0,
        fabric: d.fabric ? String(d.fabric) : '',
        colour: d.colour ? String(d.colour) : '',
        work: d.work ? String(d.work) : '',
        length: d.length ? String(d.length) : '',
        occasion: d.occasion ? String(d.occasion) : '',
        fitShape: d.fit_shape ? String(d.fit_shape) : '',
        sleeveLength: d.sleeve_length ? String(d.sleeve_length) : '',
        customSpecifications: Array.isArray(d.custom_specifications) ? d.custom_specifications : [],
        size: d.size ? String(d.size) : '',
        piecesPerSet: Number(d.pieces_per_set) || 1,
        pricePerPiece: Number(d.price_per_piece) || 0,
        totalSetPrice: Number(d.total_set_price) || 0,
        purchasePrice: Number(d.purchase_price) || 0,
        totalStockPieces: Number(d.total_stock_pieces) || 0,
        weight: d.weight ? String(d.weight) : '',
        weightUnit: d.weight_unit ? String(d.weight_unit) : 'kg',
        gstRate: d.gst_rate ? String(d.gst_rate) : '5%',
        hsnCode: d.hsn_code ? String(d.hsn_code) : '',
        skuId: d.sku_id ? String(d.sku_id) : d.sku ? String(d.sku) : '',
        sku: d.sku ? String(d.sku) : d.sku_id ? String(d.sku_id) : '',
        youtubeUrl: String(d.youtube_url || ''),
        facebookUrl: String(d.facebook_url || ''),
        instagramUrl: String(d.instagram_url || ''),
        deliveryType: (d.delivery_type === 'low_margin' ? 'low_margin' : 'standard') as 'standard' | 'low_margin',
        deliveryChargeAmount: Number(d.delivery_charge_amount) || 0,
        isNonReturnable: Boolean(d.is_non_returnable),
      }));
      setProducts(mapped);

      // Merge tags from all products into availableTags & persist
      const allProductTags = mapped.flatMap((p) => p.tags || []).filter(Boolean);
      if (allProductTags.length > 0) {
        setAvailableTags((prev) => {
          const merged = Array.from(new Set([...prev, ...allProductTags]));
          try {
            localStorage.setItem('ar_available_tags', JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load products.';
      toast.error(msg, { title: 'Load Failed' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
    fetch('/api/categories?active=true', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CategoryOption[]) => {
        if (Array.isArray(data) && data.length > 0) {
          const parents = data.filter((c) => !c.parentId);
          setCategoriesList(['All', ...parents.map((c) => c.name)]);
          setCategoryOptions(data);
        }
      })
      .catch(() => {});
  }, []);

  // ─── Open Form ─────────────────────────────────────────────────────────────
  const openAddForm = () => {
    setEditingProduct(null);
    const firstParent = categoryOptions.find((c) => !c.parentId);
    setFormData({
      ...initialFormData(),
      category: firstParent?.name || 'Sarees',
      categoryId: firstParent?.id || '',
    });
    setUploadError('');
    setSaveError('');
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
    setViewMode('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditForm = async (p: Product) => {
    setEditingProduct(p);
    const existingImages = Array.isArray(p.images) && p.images.length > 0
      ? p.images
      : (p.image ? [p.image] : []);

    const pieces = p.piecesPerSet || 6;
    const ppp = p.pricePerPiece || (p.numericPrice ? Math.round(p.numericPrice / pieces) : 135);
    const totalSet = p.totalSetPrice || (pieces * ppp);
    const totalStock = p.totalStockPieces !== undefined && p.totalStockPieces !== null
      ? p.totalStockPieces
      : (p.stock !== undefined && p.stock !== null ? p.stock * pieces : 0);
    const stockSetsVal = p.stock !== undefined && p.stock !== null
      ? p.stock
      : Math.floor(totalStock / (pieces || 1));

    // Load any existing variants from product_variants table
    let loadedVariants: VariantRecord[] = [];
    try {
      const res = await fetch(`/api/products/${p.id}/variants`);
      if (res.ok) {
        const vData = await res.json();
        if (Array.isArray(vData) && vData.length > 0) {
          loadedVariants = vData.map((v: Record<string, unknown>) => ({
            id: String(v.id),
            variantType: (v.variant_type as 'set_size' | 'individual') || 'set_size',
            size: String(v.size || '').split(',').map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== 'free size').join(', '),
            piecesPerSet: Number(v.pieces_per_set) || pieces,
            pricePerPiece: Number(v.price_per_piece) || ppp,
            totalSetPrice: Number(v.total_set_price) || totalSet,
            availableSets: Number(v.available_sets) || 25,
            totalStockPieces: Number(v.total_stock_pieces) || totalStock,
            availablePieces: Number(v.available_pieces) || 25,
            weight: String(v.weight || '5'),
            weightUnit: String(v.weight_unit || 'kg'),
            gstRate: String(v.gst_rate || '5%'),
            skuId: String(v.sku_id || ''),
            purchasePrice: Number(v.purchase_price) || 0,
            hsnCode: String(v.hsn_code || '6204'),
            colour: String(v.colour || 'Black'),
            fabric: String(v.fabric || 'Cotton Blend'),
            work: String(v.work || 'Printed'),
            fitShape: String(v.fit_shape || 'Regular Fit'),
            sleeveLength: String(v.sleeve_length || 'Half Sleeve'),
            length: String(v.length || 'Standard'),
            customSpecifications: Array.isArray(v.custom_specifications) ? v.custom_specifications : [],
          }));
        }
      }
    } catch {
      // ignore
    }

    // Fetch any existing party batch assigned to this product
    let assignedPartyInvolved = false;
    let assignedPartyId = '';
    let assignedPartyName = '';
    let assignedPartyCost = p.purchasePrice || 0;

    try {
      const bRes = await fetch(`/api/admin/batches?productId=${encodeURIComponent(p.id)}`);
      if (bRes.ok) {
        const bData = await bRes.json();
        if (bData.success && Array.isArray(bData.batches) && bData.batches.length > 0) {
          const latestBatch = bData.batches[0];
          if (latestBatch.partyId) {
            assignedPartyInvolved = true;
            assignedPartyId = latestBatch.partyId;
            assignedPartyName = latestBatch.partyName || '';
            assignedPartyCost = latestBatch.partyCostPrice || p.purchasePrice || 0;
          }
        }
      }
    } catch {}

    const rawSubId = p.subcategoryId || (p as any).subcategory_id || '';
    const subNode = rawSubId ? categoryOptions.find((c) => c.id === rawSubId) : undefined;
    const midNode = subNode?.parentId ? categoryOptions.find((c) => c.id === subNode.parentId) : undefined;
    const resolvedCategoryId = p.categoryId
      || (midNode && !midNode.parentId ? midNode.id : undefined)
      || (subNode && !midNode ? subNode.parentId : undefined)
      || categoryOptions.find((c) => !c.parentId && c.name === p.category)?.id
      || '';

    setFormData({
      id: p.id,
      name: p.name || '',
      category: p.category || 'Sarees',
      categoryId: resolvedCategoryId,
      subcategoryId: rawSubId,
      brand: p.brand || 'AR Garment',
      description: p.description || '',
      image: p.image || (existingImages[0] ?? ''),
      images: existingImages,
      fabric: p.fabric || '',
      colour: p.colour || '',
      work: p.work || '',
      length: p.length || '',
      occasion: p.occasion || '',
      fitShape: p.fitShape || '',
      sleeveLength: p.sleeveLength || '',
      customSpecifications: p.customSpecifications || [],
      size: (p.size || '').split(',').map((x: string) => x.trim()).filter((x: string) => x && x.toLowerCase() !== 'free size').join(', '),
      piecesPerSet: pieces,
      pricePerPiece: ppp,
      totalSetPrice: totalSet,
      purchasePrice: p.purchasePrice || 0,
      totalStockPieces: totalStock,
      stockSets: stockSetsVal,
      weight: p.weight || '5',
      weightUnit: p.weightUnit || 'kg',
      gstRate: p.gstRate || '5%',
      hsnCode: p.hsnCode || '6204',
      skuId: p.skuId || p.sku || '',
      variants: loadedVariants,
      shippingCare: p.shippingCare || '',
      youtubeUrl: p.youtubeUrl || '',
      facebookUrl: p.facebookUrl || '',
      instagramUrl: p.instagramUrl || '',
      isNewArrival: Boolean(p.isNewArrival),
      isBestSeller: Boolean(p.isBestSeller),
      isPremium: Boolean(p.isPremium),
      isGold: Boolean(p.isGold),
      tags: Array.isArray(p.tags) ? p.tags : [],
      active: p.active !== false,
      deliveryType: (p.deliveryType === 'low_margin' ? 'low_margin' : 'standard') as 'standard' | 'low_margin',
      deliveryChargeAmount: p.deliveryChargeAmount ?? 0,
      isNonReturnable: Boolean(p.isNonReturnable),
      partyInvolved: assignedPartyInvolved,
      partyId: assignedPartyId,
      partyName: assignedPartyName,
      partyCostPrice: assignedPartyCost,
      sizeChart: p.sizeChart || p.size_chart,
    });
    // If the product has a saved size chart, populate the modal state
    const sc = p.sizeChart || p.size_chart;
    if (sc && Array.isArray(sc.metrics) && Array.isArray(sc.rows)) {
      setSizeChartMetrics(sc.metrics);
      setSizeChartRows(sc.rows);
    }
    setUploadError('');
    setSaveError('');
    if (Array.isArray(p.tags) && p.tags.length > 0) {
      setAvailableTags((prev) => Array.from(new Set([...prev, ...(p.tags || [])])));
    }
    if (editorRef.current) {
      editorRef.current.innerHTML = p.description || '';
    }
    setViewMode('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ─── Image Upload via Server ImageKit ──────────────────────────────────────
  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);
    setUploadError('');

    try {
      const uploadPromises = Array.from(files).map(async (file) => {
        const uploadData = new FormData();
        uploadData.append('file', file);
        uploadData.append('folder', '/products');
        const cleanName = (formData.name || 'product').toLowerCase().replace(/[^a-z0-9]/g, '-');
        uploadData.append('fileName', `${cleanName}_${Date.now()}`);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: uploadData,
        });
        const data = await res.json();
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Failed to upload image to ImageKit');
        }
        return data.url as string;
      });

      const uploadedUrls = await Promise.all(uploadPromises);
      setFormData((prev) => {
        const combined = [...prev.images, ...uploadedUrls];
        return {
          ...prev,
          images: combined,
          image: prev.image || combined[0] || '',
        };
      });

      toast.success(
        uploadedUrls.length === 1
          ? 'Image uploaded to ImageKit CDN!'
          : `${uploadedUrls.length} images uploaded to ImageKit CDN!`,
        { title: 'ImageKit Upload' }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setUploadError(msg);
      toast.error(msg, { title: 'Upload Failed' });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    const url = imageUrlInput.trim();
    setFormData((prev) => {
      const combined = [...prev.images, url];
      return {
        ...prev,
        images: combined,
        image: prev.image || combined[0] || '',
      };
    });
    setImageUrlInput('');
  };

  const removeImage = (urlToRemove: string) => {
    setFormData((prev) => {
      const remaining = prev.images.filter((img) => img !== urlToRemove);
      return {
        ...prev,
        images: remaining,
        image: prev.image === urlToRemove ? (remaining[0] || '') : prev.image,
      };
    });
  };

  const setPrimaryImage = (url: string) => {
    setFormData((prev) => ({ ...prev, image: url }));
  };

  // ─── Custom Specifications ────────────────────────────────────────────────
  const addCustomSpec = () => {
    if (!newSpecLabel.trim() || !newSpecValue.trim()) {
      toast.warning('Please enter both specification name and value', { title: 'Missing Information' });
      return;
    }
    setFormData((prev) => ({
      ...prev,
      customSpecifications: [
        ...prev.customSpecifications,
        { label: newSpecLabel.trim(), value: newSpecValue.trim() },
      ],
    }));
    setNewSpecLabel('');
    setNewSpecValue('');
    toast.success('Specification added');
  };

  const startEditCustomSpec = (index: number) => {
    const spec = formData.customSpecifications[index];
    if (!spec) return;
    setEditingSpecIndex(index);
    setEditingSpecLabel(spec.label);
    setEditingSpecValue(spec.value);
  };

  const saveEditCustomSpec = (index: number) => {
    if (!editingSpecLabel.trim() || !editingSpecValue.trim()) {
      toast.warning('Please enter both specification name and value');
      return;
    }
    setFormData((prev) => {
      const updated = [...prev.customSpecifications];
      updated[index] = {
        label: editingSpecLabel.trim(),
        value: editingSpecValue.trim(),
      };
      return { ...prev, customSpecifications: updated };
    });
    setEditingSpecIndex(null);
    setEditingSpecLabel('');
    setEditingSpecValue('');
    toast.success('Specification updated');
  };

  const cancelEditCustomSpec = () => {
    setEditingSpecIndex(null);
    setEditingSpecLabel('');
    setEditingSpecValue('');
  };

  const updateCustomSpec = (index: number, field: 'label' | 'value', val: string) => {
    setFormData((prev) => {
      const updated = [...prev.customSpecifications];
      updated[index] = { ...updated[index], [field]: val };
      return { ...prev, customSpecifications: updated };
    });
  };

  const removeCustomSpec = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      customSpecifications: prev.customSpecifications.filter((_, i) => i !== index),
    }));
    if (editingSpecIndex === index) {
      cancelEditCustomSpec();
    }
  };

  // ─── Separate Variant Page Navigation ──────────────────────────────────────
  const navigateToVariantPage = (variantId?: string) => {
    const pid = editingProduct?.id || formData.id || '';
    if (pid) {
      const url = variantId
        ? `/admin/products/variants?productId=${encodeURIComponent(pid)}&variantId=${encodeURIComponent(variantId)}`
        : `/admin/products/variants?productId=${encodeURIComponent(pid)}`;
      router.push(url);
    } else {
      sessionStorage.setItem('ar_draft_product', JSON.stringify(formData));
      router.push('/admin/products/variants?draft=true');
    }
  };

  const removeVariant = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
    toast.info('Variant removed');
  };

  // ─── Main Form calculations ───────────────────────────────────────────────
  const handlePiecesChange = (pieces: number) => {
    const validPieces = Math.max(1, pieces);
    const totalSet = validPieces * formData.pricePerPiece;
    const totalStock = validPieces * formData.stockSets;
    setFormData((prev) => ({
      ...prev,
      piecesPerSet: validPieces,
      totalSetPrice: totalSet,
      totalStockPieces: totalStock,
    }));
  };

  const handlePricePerPieceChange = (ppp: number) => {
    const validPpp = Math.max(0, ppp);
    const totalSet = formData.piecesPerSet * validPpp;
    setFormData((prev) => ({
      ...prev,
      pricePerPiece: validPpp,
      totalSetPrice: totalSet,
    }));
  };

  const handleStockSetsChange = (sets: number) => {
    const validSets = Math.max(0, sets);
    const totalStock = formData.piecesPerSet * validSets;
    setFormData((prev) => ({
      ...prev,
      stockSets: validSets,
      totalStockPieces: totalStock,
    }));
  };

  // ─── Save / Submit Product ────────────────────────────────────────────────
  const saveProduct = async (statusActive = true) => {
    if (!formData.name.trim()) {
      setSaveError('Product Name is required.');
      toast.warning('Please enter a product name.', { title: 'Missing Name' });
      return;
    }
    if (!formData.categoryId) {
      setSaveError('Please select a Parent Category.');
      toast.warning('Parent Category is required.', { title: 'Missing Category' });
      return;
    }

    setSaving(true);
    setSaveError('');

    try {
      const finalPrice = `₹${formData.totalSetPrice || formData.pricePerPiece || 0}`;
      const numericPrice = formData.totalSetPrice || formData.pricePerPiece || 0;

      const payload = {
        name: formData.name.trim(),
        price: finalPrice,
        numericPrice,
        category: formData.category,
        categoryId: formData.categoryId,
        subcategoryId: formData.subcategoryId || null,
        brand: formData.brand.trim() || 'AR Garment',
        image: formData.image || formData.images[0] || '',
        images: formData.images,
        description: formData.description,
        specification: formData.fabric
          ? `Fabric: ${formData.fabric} | Colour: ${formData.colour} | Work: ${formData.work} | Occasion: ${formData.occasion}`
          : '',
        shippingCare: formData.shippingCare,
        stock: typeof formData.stockSets === 'number' ? formData.stockSets : 0,
        active: statusActive,
        isNewArrival: formData.isNewArrival,
        isBestSeller: formData.isBestSeller,
        isPremium: formData.isPremium,
        isGold: formData.isGold,
        tags: formData.tags || [],
        order: editingProduct ? editingProduct.order : 0,
        fabric: formData.fabric,
        colour: formData.colour,
        work: formData.work,
        length: formData.length,
        occasion: formData.occasion,
        fitShape: formData.fitShape,
        sleeveLength: formData.sleeveLength,
        customSpecifications: formData.customSpecifications,
        size: formData.size,
        piecesPerSet: formData.piecesPerSet,
        pricePerPiece: formData.pricePerPiece,
        totalSetPrice: formData.totalSetPrice,
        purchasePrice: formData.purchasePrice,
        totalStockPieces: formData.totalStockPieces,
        weight: formData.weight,
        weightUnit: formData.weightUnit,
        gstRate: formData.gstRate,
        hsnCode: formData.hsnCode,
        skuId: formData.skuId,
        sku: formData.skuId,
        variants: formData.variants,
        youtubeUrl: formData.youtubeUrl,
        facebookUrl: formData.facebookUrl,
        instagramUrl: formData.instagramUrl,
        deliveryType: formData.deliveryType,
        deliveryChargeAmount: formData.deliveryChargeAmount,
        isNonReturnable: formData.isNonReturnable,
        partyInvolved: formData.partyInvolved,
        partyId: formData.partyId || null,
        partyName: formData.partyName || null,
        partyCostPrice: formData.partyCostPrice || formData.purchasePrice || 0,
        sizeChart: {
          metrics: sizeChartMetrics,
          rows: sizeChartRows,
        },
      };

      const url = editingProduct ? `/api/products?id=${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Failed to save product');
      }

      const savedProductId = (resData.id || editingProduct?.id) as string;

      // Save variants into the product_variants table
      // Always delete existing variants first, then re-insert (handles both add + edit)
      if (savedProductId) {
        try {
          // Step 1: Delete all existing variants for this product
          await fetch(`/api/products/${savedProductId}/variants`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
          });

          // Step 2: Insert new variants (only if any exist)
          if (formData.variants.length > 0) {
            const variantRes = await fetch(`/api/products/${savedProductId}/variants`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(formData.variants),
            });
            if (!variantRes.ok) {
              const variantErr = await variantRes.json().catch(() => ({}));
              console.error('Variant save error:', variantErr);
              toast.warning('Product saved but variants could not be stored. Check the product_variants table exists.', { title: 'Variant Warning' });
            }
          }
        } catch (variantErr) {
          console.error('Variant sync error:', variantErr);
          toast.warning('Product saved but variant sync failed. Check console.', { title: 'Variant Warning' });
        }
      }

      toast.success(
        editingProduct ? 'Product updated successfully!' : 'New product published to catalog!',
        { title: 'Success' }
      );

      setViewMode('list');
      await loadProducts();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error saving product';
      setSaveError(msg);
      toast.error(msg, { title: 'Save Failed' });
    } finally {
      setSaving(false);
    }
  };

  // ─── Delete ───────────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      const res = await fetch(`/api/products?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      setProducts((prev) => prev.filter((p) => p.id !== id));
      toast.success('Product removed from catalog.', { title: 'Deleted' });
    } catch {
      toast.error('Failed to delete product.', { title: 'Delete Failed' });
    }
  };

  // ─── Filtered list ────────────────────────────────────────────────────────
  const filteredProducts = products.filter((p) => {
    const matchCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.price.includes(searchQuery);
    return matchCat && matchSearch;
  });

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER: ADD / EDIT PRODUCT FULL FORM
  // ══════════════════════════════════════════════════════════════════════════
  if (viewMode === 'form') {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-20">

        {/* HSN Modal Picker */}
        {showHsnModal && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <FileCheck size={16} className="text-[#083028]" />
                  Select Garment HSN Code
                </h3>
                <button onClick={() => setShowHsnModal(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {COMMON_HSN_CODES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => {
                      setFormData({ ...formData, hsnCode: item.code });
                      setShowHsnModal(false);
                      toast.info(`HSN Code ${item.code} selected`);
                    }}
                    className="w-full text-left p-3 rounded-xl border border-gray-100 hover:border-[#083028] hover:bg-emerald-50/40 transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sm text-[#083028]">{item.code}</span>
                      <span className="text-[11px] font-semibold text-emerald-700 opacity-0 group-hover:opacity-100 transition">Select →</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <button
              onClick={() => setViewMode('list')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 mb-1 transition-colors"
            >
              <ArrowLeft size={14} /> Back to Products
            </button>
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              {editingProduct ? 'Edit Product' : 'Add New Product'}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Fill in the details below to add a new product to your store.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => saveProduct(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-emerald-600 text-emerald-800 bg-white hover:bg-emerald-50 rounded-xl text-xs font-bold transition shadow-xs"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveProduct(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-bold transition shadow-md disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              {editingProduct ? 'Update Product' : 'Publish Product'}
            </button>
          </div>
        </div>

        {saveError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-medium">
            ❌ {saveError}
          </div>
        )}

        {/* ════ SECTION 1: PRODUCT DETAILS (No Bold/Italic/Underline Toolbar as in SS3) ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 border border-emerald-200">
              <Box size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">Product Details</h2>
              <p className="text-[11px] text-gray-400">Enter basic product information.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Parent Category */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Parent Category <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.categoryId}
                onChange={(e) => {
                  const selected = categoryOptions.find((c) => c.id === e.target.value);
                  setFormData({
                    ...formData,
                    categoryId: e.target.value,
                    category: selected?.name || '',
                    subcategoryId: '',
                  });
                }}
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition"
              >
                <option value="">Select parent category</option>
                {categoryOptions.filter((c) => !c.parentId).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Subcategory (Level 2) + Optional Child / Brand Category (Level 3) */}
            {(() => {
              const level2Options = categoryOptions.filter((c) => c.parentId === formData.categoryId);
              const currentSub = formData.subcategoryId
                ? categoryOptions.find((c) => c.id === formData.subcategoryId)
                : undefined;
              const isCurrentLevel3 = Boolean(
                currentSub && currentSub.parentId && currentSub.parentId !== formData.categoryId
              );
              const selectedLevel2Id = isCurrentLevel3
                ? currentSub!.parentId || ''
                : currentSub?.parentId === formData.categoryId
                ? currentSub.id
                : '';
              const level3Options = selectedLevel2Id
                ? categoryOptions.filter((c) => c.parentId === selectedLevel2Id)
                : [];
              const selectedLevel3Id = isCurrentLevel3 ? currentSub!.id : '';

              return (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-gray-700">
                        Subcategory {level2Options.length > 0 ? <span className="text-red-500">*</span> : <span className="text-gray-400 font-normal">(Optional)</span>}
                      </label>
                      {formData.categoryId && (
                        <span className="text-[10px] text-gray-400">
                          {level2Options.length} subcategories available
                        </span>
                      )}
                    </div>
                    <select
                      value={selectedLevel2Id}
                      onChange={(e) => setFormData({ ...formData, subcategoryId: e.target.value })}
                      disabled={!formData.categoryId}
                      className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition disabled:opacity-50"
                    >
                      <option value="">
                        {formData.categoryId
                          ? level2Options.length > 0
                            ? 'Select subcategory'
                            : 'No subcategories under this parent'
                          : 'Select parent category first'}
                      </option>
                      {level2Options.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {level3Options.length > 0 && (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-gray-700">
                          Brand / Sub-Type <span className="text-gray-400 font-normal">(Optional — under {level2Options.find((s) => s.id === selectedLevel2Id)?.name})</span>
                        </label>
                        <span className="text-[10px] text-indigo-600 font-semibold">
                          {level3Options.length} options available
                        </span>
                      </div>
                      <select
                        value={selectedLevel3Id}
                        onChange={(e) => setFormData({ ...formData, subcategoryId: e.target.value || selectedLevel2Id })}
                        className="w-full px-3.5 py-2.5 bg-indigo-50/30 border border-indigo-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
                      >
                        <option value="">All under {level2Options.find((s) => s.id === selectedLevel2Id)?.name}</option>
                        {level3Options.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Brand */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Brand</label>
              <div className="relative">
                <input
                  type="text"
                  list="brand-list"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="Select brand or enter brand"
                  className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition"
                />
                <datalist id="brand-list">
                  {COMMON_BRANDS.map((b) => <option key={b} value={b} />)}
                </datalist>
              </div>
            </div>

            {/* Product Name */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                required
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter product name"
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition"
              />
            </div>
          </div>

          {/* Product Description with Rich Formatting Toolbar (B, I, U, Lists, Align) */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              <span className="text-red-500 mr-0.5">*</span> Product Description
            </label>
            <div className="border border-gray-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-[#083028]">
              {/* Toolbar */}
              <div className="flex items-center gap-1 px-3 py-2 border-b border-gray-200 bg-gray-50 flex-wrap">
                <button
                  type="button"
                  onClick={() => applyFormat('bold')}
                  title="Bold"
                  className="w-7 h-7 rounded text-xs font-black text-gray-700 hover:bg-gray-200 transition"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('italic')}
                  title="Italic"
                  className="w-7 h-7 rounded text-xs italic font-bold text-gray-700 hover:bg-gray-200 transition"
                >
                  I
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('underline')}
                  title="Underline"
                  className="w-7 h-7 rounded text-xs underline font-bold text-gray-700 hover:bg-gray-200 transition"
                >
                  U
                </button>
                <div className="w-px h-5 bg-gray-300 mx-1" />
                <button
                  type="button"
                  onClick={() => applyFormat('insertUnorderedList')}
                  title="Bullet List"
                  className="w-7 h-7 rounded text-xs text-gray-600 hover:bg-gray-200 transition"
                >
                  ≡
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('insertOrderedList')}
                  title="Numbered List"
                  className="w-7 h-7 rounded text-xs text-gray-600 hover:bg-gray-200 transition"
                >
                  ☰
                </button>
                <div className="w-px h-5 bg-gray-300 mx-1" />
                <button
                  type="button"
                  onClick={() => applyFormat('justifyLeft')}
                  title="Left"
                  className="w-7 h-7 rounded text-xs text-gray-600 hover:bg-gray-200 transition"
                >
                  ⇤
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('justifyRight')}
                  title="Right"
                  className="w-7 h-7 rounded text-xs text-gray-600 hover:bg-gray-200 transition"
                >
                  ⇥
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('justifyFull')}
                  title="Justify"
                  className="w-7 h-7 rounded text-xs text-gray-600 hover:bg-gray-200 transition"
                >
                  ⊟
                </button>
              </div>

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={(e) => {
                  const el = e.currentTarget as HTMLDivElement;
                  setFormData((prev) => ({ ...prev, description: el.innerHTML }));
                }}
                className="w-full p-3.5 text-xs sm:text-sm text-gray-800 focus:outline-none min-h-[120px] empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 leading-relaxed"
                data-placeholder="Write product description here..."
              />

              <div className="px-3 py-1.5 bg-gray-50/50 border-t border-gray-100 text-right text-[11px] text-gray-400">
                {(formData.description || '').replace(/<[^>]*>/g, '').length}/8000
              </div>
            </div>
          </div>
        </div>

        {/* ════ SECTION 2: PRODUCT IMAGES ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 border border-emerald-200">
              <ImageIcon size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">Product Images</h2>
              <p className="text-[11px] text-gray-400">Upload product images (drag &amp; drop or click to browse).</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="lg:col-span-2 border-2 border-dashed border-gray-300 hover:border-[#083028] bg-gray-50/50 hover:bg-emerald-50/20 rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[160px]"
            >
              <div className="w-12 h-12 rounded-full bg-white shadow-xs border border-gray-200 flex items-center justify-center text-emerald-700 mb-2">
                <Upload size={20} />
              </div>
              <p className="text-xs font-bold text-gray-800 mb-0.5">Upload Product Image</p>
              <p className="text-[11px] text-gray-400">Click to upload or drag and drop (.JPG, .PNG, .WEBP - Max 5MB)</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageFileChange}
                className="hidden"
              />
            </div>

            <div className="border border-gray-200 rounded-2xl p-4 bg-gray-50/40 space-y-2">
              <p className="text-xs font-bold text-gray-700">Or Paste Image URL</p>
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="https://...image.jpg"
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#083028]"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="w-full py-2 bg-[#083028] hover:bg-[#051e19] text-white text-xs font-semibold rounded-xl transition"
              >
                + Add Image URL
              </button>
            </div>
          </div>

          {isUploading && (
            <p className="text-xs text-emerald-700 flex items-center gap-2 font-medium">
              <Loader2 size={14} className="animate-spin" /> Uploading image(s) to ImageKit CDN...
            </p>
          )}
          {uploadError && (
            <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl">⚠️ {uploadError}</p>
          )}

          {formData.images.length > 0 && (
            <div className="pt-2">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold text-gray-700">
                  Uploaded Gallery ({formData.images.length} photos) — Click star to set main:
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 border border-emerald-200 bg-emerald-50/60 px-3 py-1.5 rounded-xl transition"
                >
                  <Plus size={13} /> Add More Images
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {formData.images.map((imgUrl, index) => {
                  const isMain = formData.image === imgUrl || (!formData.image && index === 0);
                  return (
                    <div
                      key={imgUrl + index}
                      className={`relative group rounded-xl overflow-hidden border-2 bg-white p-1 transition-all ${
                        isMain ? 'border-emerald-700 shadow-sm ring-2 ring-emerald-700/20' : 'border-gray-200'
                      }`}
                    >
                      <div className="relative w-full h-24 rounded-lg overflow-hidden bg-gray-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imgUrl} alt="Product" className="w-full h-full object-cover" />
                      </div>

                      {isMain && (
                        <span className="absolute top-2 left-2 bg-[#083028] text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-sm flex items-center gap-0.5">
                          <Star size={9} fill="currentColor" /> Main
                        </span>
                      )}

                      <div className="flex items-center justify-between mt-1 px-1">
                        {!isMain ? (
                          <button
                            type="button"
                            onClick={() => setPrimaryImage(imgUrl)}
                            className="text-[10px] text-emerald-800 hover:underline font-semibold"
                          >
                            Set Main
                          </button>
                        ) : (
                          <span className="text-[10px] text-emerald-700 font-bold">Default</span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(imgUrl)}
                          className="text-gray-400 hover:text-red-600 p-0.5"
                          title="Remove image"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ════ SECTION 3: PRODUCT SPECIFICATIONS ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 border border-emerald-200">
              <Box size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">Product Specifications</h2>
              <p className="text-[11px] text-gray-400">Add product specifications for this product.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Box size={13} className="text-emerald-700" /> Fabric
              </label>
              <input
                type="text"
                value={formData.fabric}
                onChange={(e) => setFormData({ ...formData, fabric: e.target.value })}
                placeholder="Enter fabric (e.g. Cotton Blend)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>

            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Tag size={13} className="text-emerald-700" /> Colour
              </label>
              <input
                type="text"
                value={formData.colour}
                onChange={(e) => setFormData({ ...formData, colour: e.target.value })}
                placeholder="Enter colour (e.g. Black)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>

            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Sparkles size={13} className="text-emerald-700" /> Work
              </label>
              <input
                type="text"
                value={formData.work}
                onChange={(e) => setFormData({ ...formData, work: e.target.value })}
                placeholder="Enter work (e.g. Printed, Zari)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>

            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Ruler size={13} className="text-emerald-700" /> Length
              </label>
              <input
                type="text"
                value={formData.length}
                onChange={(e) => setFormData({ ...formData, length: e.target.value })}
                placeholder="Enter length (e.g. Standard Length)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>

            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Tag size={13} className="text-emerald-700" /> Occasion
              </label>
              <input
                type="text"
                value={formData.occasion}
                onChange={(e) => setFormData({ ...formData, occasion: e.target.value })}
                placeholder="Enter occasion (e.g. Casual/Wed)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>

            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Shirt size={13} className="text-emerald-700" /> Fit / Shape
              </label>
              <input
                type="text"
                value={formData.fitShape}
                onChange={(e) => setFormData({ ...formData, fitShape: e.target.value })}
                placeholder="Enter fit (e.g. Regular Fit)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>

            <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/30 sm:col-span-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1.5">
                <Shirt size={13} className="text-emerald-700" /> Sleeve Length
              </label>
              <input
                type="text"
                value={formData.sleeveLength}
                onChange={(e) => setFormData({ ...formData, sleeveLength: e.target.value })}
                placeholder="Enter sleeve length (e.g. Half Sleeve / Full Sleeve)"
                className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028]"
              />
            </div>
          </div>

          {/* Custom Specifications List */}
          {formData.customSpecifications.length > 0 && (
            <div className="pt-2 space-y-2 border-t border-gray-100">
              <p className="text-xs font-bold text-gray-700">Custom Specifications ({formData.customSpecifications.length}):</p>
              <div className="space-y-2">
                {formData.customSpecifications.map((spec, index) => {
                  const isEditing = editingSpecIndex === index;
                  return (
                    <div
                      key={index}
                      className="flex items-center justify-between p-2.5 bg-gray-50 border border-gray-200 rounded-xl"
                    >
                      {isEditing ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center mr-2">
                          <input
                            type="text"
                            value={editingSpecLabel}
                            onChange={(e) => setEditingSpecLabel(e.target.value)}
                            placeholder="Label (e.g. Pattern)"
                            className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028] sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={editingSpecValue}
                            onChange={(e) => setEditingSpecValue(e.target.value)}
                            placeholder="Value"
                            className="w-full px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#083028] sm:col-span-2"
                          />
                          <div className="flex items-center gap-1.5 sm:col-span-1">
                            <button
                              type="button"
                              onClick={() => saveEditCustomSpec(index)}
                              className="px-2.5 py-1.5 bg-[#083028] text-white rounded-lg text-xs font-bold hover:bg-[#051e19] transition flex items-center gap-1"
                            >
                              <Check size={12} /> Save
                            </button>
                            <button
                              type="button"
                              onClick={cancelEditCustomSpec}
                              className="px-2 py-1.5 bg-gray-200 text-gray-700 rounded-lg text-xs hover:bg-gray-300 transition"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <span className="font-bold text-gray-900 text-xs sm:text-sm">{spec.label}:</span>
                            <span className="text-gray-700 text-xs sm:text-sm truncate">{spec.value}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditCustomSpec(index)}
                              className="p-1.5 text-gray-500 hover:text-[#083028] hover:bg-emerald-50 rounded-lg transition"
                              title="Edit specification"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCustomSpec(index)}
                              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                              title="Delete specification"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Add Custom Spec Form Row */}
          <div className="pt-2 border-t border-gray-100">
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">Add Custom Specification</label>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
              <input
                id="custom-spec-input-label"
                type="text"
                value={newSpecLabel}
                onChange={(e) => setNewSpecLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSpec();
                  }
                }}
                placeholder="Label (e.g. Pattern, Neck, Pocket)"
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#083028] sm:col-span-2"
              />
              <input
                type="text"
                value={newSpecValue}
                onChange={(e) => setNewSpecValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSpec();
                  }
                }}
                placeholder="Value (e.g. Printed, V-Neck, 2 Pockets)"
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#083028] sm:col-span-2"
              />
              <button
                type="button"
                onClick={addCustomSpec}
                className="px-4 py-2.5 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-sm"
              >
                <Plus size={14} /> Add Specification
              </button>
            </div>
          </div>
        </div>

        {/* ════ SECTION 4: MAIN PRODUCT INFO ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-gray-100">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-700 border border-emerald-200">
              <Box size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">Main Product Info</h2>
              <p className="text-[11px] text-gray-400">Set cost, stock, weight and other details for this product.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                  <Tag size={13} className="text-emerald-700" /> Size
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSizeChartModal(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#083028] hover:underline"
                  >
                    <Ruler size={11} /> Size Chart
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    type="button"
                    onClick={() => setShowManageSizesModal(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#083028] hover:underline"
                  >
                    <Settings size={11} /> Manage Sizes
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowManageSizesModal(true)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-700 hover:border-[#083028] hover:bg-emerald-50/30 transition text-left cursor-pointer"
              >
                <span className={formData.size ? 'font-semibold text-gray-900' : 'text-gray-400'}>
                  {formData.size ? Array.from(new Set(formData.size.split(',').map((x) => x.trim()).filter(Boolean))).join(', ') : 'Click to select sizes'}
                </span>
                <ChevronDown size={14} className="text-gray-400 ml-2 flex-shrink-0" />
              </button>
              <p className="text-[10px] text-gray-400 mt-1">Sizes selected via Manage Sizes</p>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1">
                <Box size={13} className="text-emerald-700" /> Pieces Per Set
              </label>
              <input
                type="number"
                min="1"
                value={formData.piecesPerSet}
                onChange={(e) => handlePiecesChange(parseInt(e.target.value) || 1)}
                placeholder="e.g. 6, 9, 12, 18, 24"
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028]"
              />
              <p className="text-[10px] text-gray-400 mt-1">Manually enter pieces (e.g. 6, 12, 18, 24)</p>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1">
                <span className="font-bold text-emerald-700 text-xs">₹</span> Price Per Piece (₹)
              </label>
              <input
                type="number"
                min="0"
                value={formData.pricePerPiece || ''}
                onChange={(e) => handlePricePerPieceChange(parseFloat(e.target.value) || 0)}
                placeholder="Enter price per piece"
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase">
                <span className="font-black text-emerald-800 text-sm">₹</span> Total Set Price
              </div>
              <div className="my-2">
                <span className="text-2xl font-black text-emerald-700">
                  ₹{formData.totalSetPrice.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-[11px] text-emerald-800/80 font-medium">
                ({formData.piecesPerSet} pcs × ₹{formData.pricePerPiece})
              </p>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase">
                <Box size={15} /> Total Stock (Pieces)
              </div>
              <div className="my-2">
                <span className="text-2xl font-black text-emerald-700">
                  {formData.totalStockPieces.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-emerald-800/80 font-medium">Sets in stock:</span>
                <input
                  type="number"
                  min="0"
                  value={formData.stockSets}
                  onChange={(e) => handleStockSetsChange(parseInt(e.target.value) || 0)}
                  className="w-16 px-1.5 py-0.5 text-xs bg-white border border-emerald-300 rounded font-bold text-emerald-900"
                />
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center gap-1.5 text-gray-700 text-xs font-bold uppercase">
                <span className="font-bold text-emerald-700 text-xs">₹</span> Purchase Price (₹)
              </div>
              <div className="relative my-2">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₹</span>
                <input
                  type="number"
                  min="0"
                  value={formData.purchasePrice || ''}
                  onChange={(e) => setFormData({ ...formData, purchasePrice: parseFloat(e.target.value) || 0 })}
                  placeholder="Enter purchase price"
                  className="w-full pl-8 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#083028]"
                />
              </div>
              <p className="text-[10px] text-gray-400">Total rate available in stock.</p>
            </div>
          </div>

          {/* Party Stock Allocation Section (Party-Wise Stock Meter Integration) */}
          <div className="bg-amber-50/70 border-2 border-amber-300 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-amber-200">
              <div className="flex items-center gap-2">
                <Store size={18} className="text-amber-800" />
                <div>
                  <h4 className="text-sm font-black text-amber-950">
                    Party Stock Allocation
                  </h4>
                  <p className="text-xs text-amber-800/80">
                    Assign stock to an individual party or directly to Main Store
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white px-3 py-1.5 rounded-xl border border-amber-200 shadow-2xs">
                <span className="text-xs font-bold text-gray-700">Party Involved?</span>
                <button
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      partyInvolved: !prev.partyInvolved,
                      partyCostPrice: !prev.partyInvolved ? prev.purchasePrice : 0,
                    }))
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                    formData.partyInvolved
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  {formData.partyInvolved ? 'YES (Party Assigned)' : 'NO (Main Store)'}
                </button>
              </div>
            </div>

            {formData.partyInvolved ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1.5">
                    Select Party <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.partyId}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      const p = availableParties.find((x) => x.id === selectedId);
                      setFormData((prev) => ({
                        ...prev,
                        partyId: selectedId,
                        partyName: p ? p.name : '',
                      }));
                    }}
                    className="w-full px-3 py-2.5 bg-white border border-amber-300 rounded-xl text-xs sm:text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Choose an existing Party --</option>
                    {availableParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-amber-700 mt-1">
                    Select the vendor/party supplying this stock batch.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1.5">
                    Party Cost Price (₹) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={formData.partyCostPrice || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          partyCostPrice: parseFloat(e.target.value) || 0,
                          purchasePrice: parseFloat(e.target.value) || prev.purchasePrice,
                        }))
                      }
                      placeholder="Enter party cost price"
                      className="w-full pl-8 pr-3 py-2.5 bg-white border border-amber-300 rounded-xl text-xs sm:text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <p className="text-[10px] text-amber-700 mt-1">
                    Internal cost price per piece. Customers will NEVER see this.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white/70 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>
                  <strong>Scenario B (Direct Main Store)</strong>: Stock ({formData.totalStockPieces} pcs) will be added directly to the main store inventory without party ownership.
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1">
                <Scale size={13} className="text-emerald-700" /> Weight
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                  placeholder="e.g. 5"
                  className="min-w-0 flex-1 px-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028]"
                />
                <select
                  value={formData.weightUnit}
                  onChange={(e) => setFormData({ ...formData, weightUnit: e.target.value })}
                  className="w-16 flex-shrink-0 px-2 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                </select>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1">
                <Percent size={13} className="text-emerald-700" /> GST (%)
              </label>
              <select
                value={formData.gstRate}
                onChange={(e) => setFormData({ ...formData, gstRate: e.target.value })}
                className="w-full px-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028]"
              >
                <option value="0%">0% (Nil)</option>
                <option value="5%">5% (Standard Garment)</option>
                <option value="12%">12%</option>
                <option value="18%">18%</option>
                <option value="28%">28%</option>
              </select>
              <p className="text-[10px] text-gray-400 mt-1">Select GST rate (e.g., 5%, 12%)</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                  <FileCheck size={13} className="text-emerald-700" /> HSN Code
                </label>
                <button
                  type="button"
                  onClick={() => setShowHsnModal(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:text-emerald-950 transition"
                >
                  <Search size={11} /> Find HSN
                </button>
              </div>
              <input
                type="text"
                value={formData.hsnCode}
                onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })}
                placeholder="e.g. 6204"
                className="w-full px-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 font-mono focus:outline-none focus:ring-2 focus:ring-[#083028]"
              />
              <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                <Info size={11} className="text-emerald-700 flex-shrink-0" />
                Verify suggested code.
              </p>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-1">
                <Tag size={13} className="text-emerald-700" /> SKU ID
              </label>
              <input
                type="text"
                value={formData.skuId}
                onChange={(e) => setFormData({ ...formData, skuId: e.target.value })}
                placeholder="e.g. SKU-1001"
                className="w-full px-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 font-mono focus:outline-none focus:ring-2 focus:ring-[#083028]"
              />
              <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                <Info size={11} className="text-emerald-700 flex-shrink-0" />
                Unique Stock Keeping Unit code.
              </p>
            </div>
          </div>
        </div>

        {/* ════ SECTION 5: SHIPPING & CARE DETAILS (Screenshot 2) ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100">
            <Truck size={18} className="text-[#083028]" />
            <h2 className="text-xs font-extrabold text-gray-900 uppercase tracking-wide">
              Shipping &amp; Care Details
            </h2>
          </div>
          <textarea
            rows={3}
            value={formData.shippingCare}
            onChange={(e) => setFormData({ ...formData, shippingCare: e.target.value })}
            placeholder="e.g. Dispatch Time: Dispatched within 24 hours | Wash Care: Dry Clean Recommended | Returns: 7-day easy exchange & return"
            className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#083028] leading-relaxed"
          />
        </div>

        {/* ════ SECTION 6: PRODUCT SOCIAL MEDIA LINKS (Screenshot 2) ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <LinkIcon size={18} className="text-[#083028]" />
              <h2 className="text-xs font-extrabold text-gray-900 uppercase tracking-wide">
                Product Social Media Links
              </h2>
            </div>
            <span className="text-[11px] text-gray-400">Optional product video/post URLs</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-gray-700 mb-1">
                <span className="w-5 h-5 rounded-md bg-[#FF0000] flex items-center justify-center text-white text-[10px]">
                  ▶
                </span>
                <span>YouTube Video / Short URL</span>
              </label>
              <input
                type="url"
                value={formData.youtubeUrl}
                onChange={(e) => setFormData({ ...formData, youtubeUrl: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=... or https://youtube.com/shorts/..."
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-gray-700 mb-1">
                <span className="w-5 h-5 rounded-full bg-[#1877F2] flex items-center justify-center text-white text-[10px] font-bold">
                  f
                </span>
                <span>Facebook Post / Reel URL</span>
              </label>
              <input
                type="url"
                value={formData.facebookUrl}
                onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
                placeholder="https://www.facebook.com/reel/... or https://facebook.com/..."
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-bold text-gray-700 mb-1">
                <span className="w-5 h-5 rounded-md bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center text-white text-[10px]">
                  📷
                </span>
                <span>Instagram Reel / Post URL</span>
              </label>
              <input
                type="url"
                value={formData.instagramUrl}
                onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                placeholder="https://www.instagram.com/reel/... or https://instagram.com/p/..."
                className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition"
              />
            </div>
          </div>
        </div>

        {/* ════ SECTION 7: DELIVERY TYPE ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-gray-100">
            <Truck size={18} className="text-[#083028]" />
            <h2 className="text-xs font-extrabold text-gray-900 uppercase tracking-wide">
              Delivery Type
            </h2>
          </div>

          <div className="space-y-3">
            {/* Dropdown */}
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wide mb-1.5">
                Select Delivery Type
              </label>
              <div className="relative">
                <select
                  value={formData.deliveryType}
                  onChange={(e) => setFormData({ ...formData, deliveryType: e.target.value as 'standard' | 'low_margin' })}
                  className="w-full px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028] focus:bg-white transition appearance-none cursor-pointer"
                >
                  <option value="standard">Standard Item (Free Delivery - Green Tag)</option>
                  <option value="low_margin">Low Margin / Wholesale (+ Delivery - Orange Tag)</option>
                </select>
                <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
                </div>
              </div>
            </div>

            {/* Live Preview Badge */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Preview Tag:</span>
              {formData.deliveryType === 'standard' ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <Truck size={11} className="shrink-0" /> Free Delivery
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200">
                  <Package size={11} className="shrink-0" /> + Delivery Charge
                </span>
              )}
            </div>

            {/* Info note */}
            <p className="text-[10px] text-gray-400 leading-relaxed">
              <strong>Standard Item:</strong> Follows zone-based free delivery thresholds (green tag shown when eligible).<br/>
              <strong>Low Margin / Wholesale:</strong> Always shows a delivery charge (orange tag). This product does NOT count towards the free delivery threshold, even if the cart total is high.
            </p>
          </div>
        </div>

        {/* ── NON-RETURNABLE PRODUCT SETTING ── */}
        <div className="bg-amber-50/70 rounded-2xl border-2 border-amber-300 p-5 sm:p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5 pb-2 border-b border-amber-200">
            <AlertCircle size={18} className="text-amber-800" />
            <h2 className="text-xs font-black text-amber-950 uppercase tracking-wide">
              Product Return Policy
            </h2>
          </div>

          <label className="flex items-start sm:items-center gap-3.5 p-3.5 bg-white rounded-xl border border-amber-200 cursor-pointer hover:border-amber-400 transition-all shadow-xs">
            <input
              type="checkbox"
              checked={formData.isNonReturnable}
              onChange={(e) => setFormData({ ...formData, isNonReturnable: e.target.checked })}
              className="w-5 h-5 mt-0.5 sm:mt-0 text-red-600 rounded border-gray-300 focus:ring-red-500 cursor-pointer shrink-0"
            />
            <div className="flex-1">
              <span className="text-sm font-extrabold text-gray-900 block">
                MAKE THIS PRODUCT NON-RETURNABLE
              </span>
              <span className="text-xs text-gray-600 block mt-0.5 leading-relaxed">
                When checked, customers will see a red <span className="font-bold text-red-700">🚫 NON-RETURNABLE</span> warning badge on the product page and cart before purchase. Returns will be strictly disallowed for this item.
              </span>
            </div>
            {formData.isNonReturnable && (
              <span className="shrink-0 bg-red-100 text-red-700 font-black text-[10px] px-2.5 py-1 rounded-full border border-red-300">
                NON-RETURNABLE
              </span>
            )}
          </label>
        </div>

        {/* ════ SECTION 8: SHOW ON HOMEPAGE SECTIONS & PRODUCT TAGS ════ */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2.5">
              <Home size={18} className="text-[#083028]" />
              <h2 className="text-xs font-extrabold text-gray-900 uppercase tracking-wide">
                Show on Homepage Sections & Tags
              </h2>
            </div>
            <span className="text-[11px] text-gray-400">
              Select homepage badges & custom tags for this product
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* New Arrivals */}
            <label className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-200 cursor-pointer hover:border-[#083028] transition-colors">
              <input
                type="checkbox"
                checked={formData.isNewArrival}
                onChange={(e) => setFormData({ ...formData, isNewArrival: e.target.checked })}
                className="w-4 h-4 accent-[#083028] cursor-pointer"
              />
              <span className="flex items-center gap-2 text-xs font-bold text-gray-800">
                <Sparkles size={16} className="text-emerald-600" /> New Arrivals
              </span>
            </label>

            {/* Premium */}
            <label className="flex items-center gap-3 p-3 bg-amber-50/30 rounded-xl border border-amber-200/70 cursor-pointer hover:border-amber-400 transition-colors">
              <input
                type="checkbox"
                checked={formData.isPremium}
                onChange={(e) => setFormData({ ...formData, isPremium: e.target.checked })}
                className="w-4 h-4 accent-amber-600 cursor-pointer"
              />
              <span className="flex items-center gap-2 text-xs font-bold text-gray-800">
                <Crown size={16} className="text-amber-500" /> Premium
              </span>
            </label>

            {/* Gold */}
            <label className="flex items-center gap-3 p-3 bg-amber-50/20 rounded-xl border border-amber-200 cursor-pointer hover:border-amber-400 transition-colors">
              <input
                type="checkbox"
                checked={formData.isGold}
                onChange={(e) => setFormData({ ...formData, isGold: e.target.checked })}
                className="w-4 h-4 accent-amber-600 cursor-pointer"
              />
              <span className="flex items-center gap-2 text-xs font-bold text-gray-800">
                <Award size={16} className="text-amber-600" /> Gold
              </span>
            </label>

            {/* Best Sellers */}
            <label className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-200 cursor-pointer hover:border-[#083028] transition-colors">
              <input
                type="checkbox"
                checked={formData.isBestSeller}
                onChange={(e) => setFormData({ ...formData, isBestSeller: e.target.checked })}
                className="w-4 h-4 accent-[#083028] cursor-pointer"
              />
              <span className="flex items-center gap-2 text-xs font-bold text-gray-800">
                <Flame size={16} className="text-amber-600" /> Best Sellers
              </span>
            </label>

            {/* Custom Created Tags (e.g. test, Trending, etc.) */}
            {availableTags.map((tag) => {
              const isChecked = (formData.tags || []).includes(tag);
              return (
                <div
                  key={tag}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border transition-colors ${
                    isChecked
                      ? 'bg-emerald-50/40 border-emerald-400'
                      : 'bg-white border-gray-200 hover:border-[#083028]'
                  }`}
                >
                  <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        const nextTags = e.target.checked
                          ? [...(formData.tags || []), tag]
                          : (formData.tags || []).filter((t) => t !== tag);
                        setFormData({ ...formData, tags: nextTags });
                      }}
                      className="w-4 h-4 accent-[#083028] cursor-pointer shrink-0"
                    />
                    <span className="flex items-center gap-2 text-xs font-bold text-gray-800 min-w-0">
                      <Tag size={15} className="text-[#083028] shrink-0" />
                      <span className="truncate">{tag}</span>
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDeleteAvailableTag(tag)}
                    className="shrink-0 text-gray-300 hover:text-red-500 p-1 text-xs transition"
                    title={`Delete tag "${tag}"`}
                  >
                    ✕
                  </button>
                </div>
              );
            })}

            {/* Active on Storefront */}
            <label className="sm:col-span-2 flex items-center gap-3 p-3 bg-gray-50/60 rounded-xl border border-gray-200 cursor-pointer hover:border-[#083028] transition-colors">
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                className="w-4 h-4 accent-[#083028] cursor-pointer"
              />
              <span className="flex items-center gap-2 text-xs font-bold text-gray-800">
                <Store size={16} className="text-emerald-700" /> Active on Storefront
              </span>
            </label>
          </div>

          {/* Add New Tag Input Row */}
          <div className="pt-3 border-t border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <Tag size={14} className="text-[#083028]" />
              <span className="text-xs font-bold text-gray-700">Add New Tag:</span>
              <span className="text-[10px] text-gray-400">(will appear above as an option to tick/untick)</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Type tag name (e.g. test, Trending, Festive)..."
                className="flex-1 px-3.5 py-2.5 bg-gray-50/50 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#083028]/30 focus:border-[#083028]/40"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#083028] text-white rounded-xl text-xs font-bold hover:bg-[#083028]/90 transition shadow-xs"
              >
                <Plus size={13} /> Add Tag
              </button>
            </div>
          </div>
        </div>

        {/* ════ BOTTOM ACTIONS ════ */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="px-6 py-2.5 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-100 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveProduct(formData.active)}
            className="inline-flex items-center gap-2 px-7 py-2.5 bg-[#083028] hover:bg-[#051e19] text-white rounded-xl text-xs font-bold transition shadow-md disabled:opacity-50"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            {editingProduct ? 'Save Changes' : 'Save Product'}
          </button>
        </div>

        {/* ══════════════ MANAGE SIZES MODAL (Image 3 UI) ══════════════ */}
        {showManageSizesModal && (
          <div
            onClick={() => setShowManageSizesModal(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl sm:rounded-3xl max-w-sm w-full p-4 sm:p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900">Manage Product Sizes</h3>
                <button
                  type="button"
                  onClick={() => setShowManageSizesModal(false)}
                  className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 transition"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Quick Add Custom Size */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter size (e.g. 5XL, 36, 38)"
                  value={newSizeInput}
                  onChange={(e) => setNewSizeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomSize();
                    }
                  }}
                  className="flex-1 px-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#083028]"
                />
                <button
                  type="button"
                  onClick={() => handleAddCustomSize()}
                  className="px-3.5 py-1.5 bg-[#083028] text-white rounded-xl text-xs font-bold hover:bg-[#051e19] transition"
                >
                  Add
                </button>
              </div>

              {/* List with Add/Remove buttons */}
              <div className="max-h-60 overflow-y-auto divide-y divide-gray-100 pr-1 space-y-0.5">
                {sizesList.map((s) => {
                  const selectedSizes = formData.size.split(',').map((x) => x.trim()).filter(Boolean);
                  const isSelected = selectedSizes.includes(s);
                  return (
                  <div key={s} className="flex items-center justify-between py-1.5">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0 pr-2">
                      <span className="text-xs sm:text-sm font-semibold text-gray-800 truncate">{s}</span>
                      <button
                        type="button"
                        onClick={() => handleEditCustomSize(s)}
                        title="Edit size name"
                        className="p-1 text-gray-400 hover:text-[#083028] hover:bg-emerald-50 rounded transition"
                      >
                        <Edit2 size={12} />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => {
                            const prevSizes = Array.from(new Set(prev.size.split(',').map((x) => x.trim()).filter(Boolean)));
                            const nextSizes = isSelected
                              ? prevSizes.filter((x) => x !== s)
                              : [...prevSizes, s];
                            return { ...prev, size: nextSizes.join(', ') };
                          });
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                          isSelected
                            ? 'bg-[#083028] text-white border-[#083028]'
                            : 'border-[#083028] text-[#083028] hover:bg-emerald-50'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Add'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomSize(s)}
                        title="Delete size"
                        className="p-1 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowManageSizesModal(false)}
                className="w-full py-2 bg-[#083028] text-white rounded-xl text-xs font-bold hover:bg-[#051e19] transition"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* ══════════════ SIZE CHART MODAL (Image 2 UI styled to match website theme) ══════════════ */}
        {showSizeChartModal && (
          <div
            onClick={() => setShowSizeChartModal(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl sm:rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in zoom-in-95 my-auto"
            >
              {/* Header with Dark Green Brand Color */}
              <div className="bg-[#083028] text-white px-4 sm:px-5 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                    <Ruler size={16} className="text-emerald-300" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide">Size Chart (All Sizes)</h3>
                    <p className="text-[10px] text-emerald-200">AR Garments custom measurement chart</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSizeChartModal(false)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="p-3 sm:p-4 space-y-3">
                <p className="text-[11px] text-center text-gray-500 font-medium">
                  Edit or type any value. Drag or delete columns and rows to customize.
                </p>

                {/* Responsive Table */}
                <div className="overflow-x-auto max-h-[45vh] border border-emerald-100 rounded-xl bg-emerald-50/20">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-emerald-50 text-gray-800 border-b border-emerald-100">
                        <th className="p-2 font-bold border-r border-emerald-100 w-20 text-xs">Size</th>
                        {sizeChartMetrics.map((metric, mIdx) => (
                          <th key={mIdx} className="p-1.5 font-bold border-r border-emerald-100 text-center whitespace-nowrap min-w-[85px]">
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="text-[11px] leading-tight">{metric}</span>
                              <div className="flex items-center gap-1 text-gray-400">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const rename = prompt('Rename metric:', metric);
                                    if (rename && rename.trim()) {
                                      const next = [...sizeChartMetrics];
                                      next[mIdx] = rename.trim();
                                      setSizeChartMetrics(next);
                                    }
                                  }}
                                  title="Edit header"
                                  className="hover:text-emerald-800"
                                >
                                  <Edit2 size={10} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSizeChartMetrics(sizeChartMetrics.filter((_, i) => i !== mIdx));
                                  }}
                                  title="Delete column"
                                  className="hover:text-red-600"
                                >
                                  <Trash2 size={10} />
                                </button>
                              </div>
                            </div>
                          </th>
                        ))}
                        <th className="p-1.5 text-center min-w-[75px]">
                          <button
                            type="button"
                            onClick={() => {
                              const newMet = prompt('Add Custom Metric (e.g. Hip, Sleeve):');
                              if (newMet && newMet.trim()) {
                                setSizeChartMetrics([...sizeChartMetrics, newMet.trim()]);
                              }
                            }}
                            className="text-[#083028] text-[11px] font-bold hover:underline flex items-center justify-center gap-0.5 mx-auto"
                          >
                            <Plus size={10} /> Metric
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sizeChartRows.map((row, rIdx) => (
                        <tr key={rIdx} className="border-b border-emerald-100 hover:bg-emerald-50/30">
                          <td className="p-1.5 border-r border-emerald-100 font-bold text-gray-900 text-xs">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate max-w-[70px]">{row.size}</span>
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const rename = prompt('Rename size:', row.size);
                                    if (rename && rename.trim() && rename.trim() !== row.size) {
                                      const trimmed = rename.trim();
                                      const old = row.size;
                                      const updated = [...sizeChartRows];
                                      updated[rIdx].size = trimmed;
                                      setSizeChartRows(updated);
                                      // Also sync to DB if it exists in sizesList
                                      if (sizesList.includes(old)) {
                                        try {
                                          await fetch('/api/sizes', {
                                            method: 'PUT',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({ oldName: old, newName: trimmed }),
                                          });
                                          setSizesList((prev) => prev.map((s) => (s === old ? trimmed : s)));
                                          if (formData.size === old) {
                                            setFormData((prev) => ({ ...prev, size: trimmed }));
                                          }
                                        } catch {}
                                      }
                                      toast.success(`Size renamed to "${trimmed}"`);
                                    }
                                  }}
                                  title="Edit size"
                                  className="text-gray-400 hover:text-emerald-800 p-0.5"
                                >
                                  <Edit2 size={10} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSizeChartRows(sizeChartRows.filter((_, i) => i !== rIdx));
                                  }}
                                  title="Delete row"
                                  className="text-gray-400 hover:text-red-500 p-0.5"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                          </td>
                          {sizeChartMetrics.map((metric, mIdx) => (
                            <td key={mIdx} className="p-1 border-r border-emerald-100">
                              <input
                                type="text"
                                value={row.values[metric] || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const updated = [...sizeChartRows];
                                  updated[rIdx].values[metric] = val;
                                  setSizeChartRows(updated);
                                }}
                                className="w-full text-center py-1 px-1 border border-gray-200 rounded-md text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#083028] bg-white"
                              />
                            </td>
                          ))}
                          <td className="p-1 bg-emerald-50/10"></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const addSize = prompt('Enter Size name to add row (e.g. XL, 38):');
                      if (addSize && addSize.trim()) {
                        const vals: Record<string, string> = {};
                        sizeChartMetrics.forEach((m) => { vals[m] = '0 in'; });
                        setSizeChartRows([...sizeChartRows, { size: addSize.trim(), values: vals }]);
                      }
                    }}
                    className="py-1.5 sm:py-2 border-2 border-[#083028] text-[#083028] rounded-xl text-xs font-bold hover:bg-emerald-50 transition flex items-center justify-center gap-1"
                  >
                    <Plus size={13} /> Add Row Size
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const newMet = prompt('Add Custom Metric (e.g. Hip, Sleeve):');
                      if (newMet && newMet.trim()) {
                        setSizeChartMetrics([...sizeChartMetrics, newMet.trim()]);
                      }
                    }}
                    className="py-1.5 sm:py-2 border-2 border-[#083028] text-[#083028] rounded-xl text-xs font-bold hover:bg-emerald-50 transition flex items-center justify-center gap-1"
                  >
                    <Plus size={13} /> Add Custom Metric
                  </button>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (editingProduct?.id) {
                        await fetch(`/api/products?id=${editingProduct.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            size_chart: {
                              metrics: sizeChartMetrics,
                              rows: sizeChartRows,
                            },
                          }),
                        });
                      }
                      setFormData((prev) => ({
                        ...prev,
                        sizeChart: {
                          metrics: sizeChartMetrics,
                          rows: sizeChartRows,
                        },
                      }));
                      toast.success('Size chart saved and applied to product!');
                      setShowSizeChartModal(false);
                    } catch {
                      toast.error('Failed to save size chart.');
                    }
                  }}
                  className="w-full py-2.5 bg-[#083028] text-white rounded-xl text-xs font-bold hover:bg-[#051e19] transition flex items-center justify-center gap-2 shadow-md"
                >
                  <Check size={14} /> Save & Apply to Product
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER: CATALOG TABLE VIEW
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products &amp; Catalog</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage wholesale products, set specifications, bulk pricing, and gallery photos.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadProducts}
            title="Refresh"
            className="p-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-500 transition"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={openAddForm}
            className="inline-flex items-center gap-2 bg-[#083028] hover:bg-[#051e19] text-white px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition"
          >
            <Plus size={18} />
            Add New Product
          </button>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-80">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, brand, or price..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#083028]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {categoriesList.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#083028] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product List — Cards on mobile, Table on desktop */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-gray-400">
            <Loader2 size={22} className="animate-spin" />
            <span className="text-sm font-medium">Loading from database...</span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 text-gray-400 text-sm">
            No products found. Click &quot;Add New Product&quot; to create your first wholesale product!
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="block md:hidden divide-y divide-gray-100">
              {filteredProducts.map((product) => (
                <div key={product.id} className="p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="relative w-14 h-16 bg-gray-100 rounded-xl overflow-hidden flex-shrink-0 border border-gray-200">
                      {product.image ? (
                        <Image src={product.image} alt={product.name} fill className="object-cover object-top" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-300">
                          <ImageIcon size={20} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 text-sm truncate">{product.name}</p>
                          {product.brand && <p className="text-xs text-emerald-700 font-semibold">{product.brand}</p>}
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => router.push(`/admin/products/variants?productId=${encodeURIComponent(product.id)}`)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-[#083028] border border-emerald-300 rounded-lg text-[11px] font-bold"
                            title="Add Variant"
                          >
                            <Plus size={11} /> Variant
                          </button>
                          <button onClick={() => openEditForm(product)} className="p-1.5 text-gray-500 hover:text-[#083028] hover:bg-gray-100 rounded-lg transition" title="Edit">
                            <Edit2 size={15} />
                          </button>
                          <button onClick={() => handleDelete(product.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition" title="Delete">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-[10px] rounded-lg font-medium">{product.category}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${product.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                          {product.active ? '● Active' : '● Draft'}
                        </span>
                        {renderHomepageBadges(product)}
                      </div>

                      <div className="mt-1.5 flex items-center gap-3 text-xs">
                        <span className="font-bold text-[#083028]">
                          {product.totalSetPrice ? `₹${product.totalSetPrice}` : product.price}
                        </span>
                        {product.pricePerPiece ? <span className="text-gray-400">₹{product.pricePerPiece}/pc</span> : null}
                        {product.piecesPerSet ? <span className="text-gray-400">{product.piecesPerSet} pcs/set</span> : null}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Product', 'SKU / HSN', 'Category', 'Wholesale Set Price', 'Piece Info', 'Homepage Badges', 'Status', 'Actions'].map((h) => (
                    <th
                      key={h}
                      className={`px-4 py-3.5 text-xs font-bold text-gray-500 uppercase tracking-wider ${
                        h === 'Actions' ? 'text-right pr-5' : 'text-left'
                      } ${h === 'Homepage Badges' ? 'text-center' : ''}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-14 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0 border border-gray-200">
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={product.name}
                              fill
                              className="object-cover object-top"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                              <ImageIcon size={18} />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 leading-tight">{product.name}</p>
                          {product.brand && (
                            <p className="text-[11px] font-semibold text-emerald-800">{product.brand}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-xs font-bold text-gray-900">
                          {product.sku || product.skuId || '—'}
                        </span>
                        {product.hsnCode && (
                          <span className="text-[10px] text-gray-400 font-mono">
                            HSN: {product.hsnCode}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <span className="px-2.5 py-1 bg-gray-100 text-gray-700 text-xs rounded-lg font-medium">
                          {product.category}
                        </span>
                        {product.fabric && (
                          <span className="text-[10px] text-gray-500">Fabric: {product.fabric}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#083028]">
                        {product.totalSetPrice ? `₹${product.totalSetPrice}` : product.price}
                      </p>
                      {product.pricePerPiece ? (
                        <p className="text-[11px] text-gray-500 font-medium">
                          ₹{product.pricePerPiece} / piece
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-0.5 text-xs">
                        <span className="font-semibold text-gray-700">
                          {product.piecesPerSet ? `${product.piecesPerSet} pcs/set` : '1 pc'}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          Size: {product.size || '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {renderHomepageBadges(product)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        product.active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${product.active ? 'bg-green-600' : 'bg-gray-400'}`} />
                        {product.active ? 'Active' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => router.push(`/admin/products/variants?productId=${encodeURIComponent(product.id)}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#083028] border border-emerald-300 rounded-lg text-xs font-bold transition shadow-xs whitespace-nowrap"
                          title="Add / Manage Variants for this product"
                        >
                          <Plus size={13} className="text-emerald-700" />
                          <span>Add Variant</span>
                        </button>
                        <button
                          onClick={() => openEditForm(product)}
                          className="p-1.5 text-gray-500 hover:text-[#083028] hover:bg-gray-100 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
