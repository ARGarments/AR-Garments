'use client';

import { useState, useEffect, useRef, Fragment } from 'react';
import Image from 'next/image';
import {
  FolderTree,
  Plus,
  Search,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Loader2,
  X,
  Layers,
  ExternalLink,
  UploadCloud,
  Image as ImageIcon,
  CornerDownRight,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

import { useToast } from '@/context/ToastContext';
import { clearClientRequestCache } from '@/lib/clientRequest';

interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  sortOrder?: number;
  active: boolean;
  parentId: string | null;
  createdAt?: string;
}

interface SubcategoryDraft {
  id?: string; // Present for existing subcategories
  name: string;
  slug: string;
  image: string;
  description?: string;
  sortOrder?: number;
  uploading?: boolean;
}

const PRESET_IMAGES = [
  { label: 'Sarees', url: '/home-images/Sarees.jpg' },
  { label: 'Suits', url: '/home-images/Suits & Dress Materia.jpg' },
  { label: 'Dupatta', url: '/home-images/Dupatta Sets.jpg' },
  { label: 'Men Fashion', url: '/home-images/Men Fashion.jpg' },
  { label: 'Kids Fashion', url: '/home-images/Kids Fashion.jpg' },
];

export default function AdminCategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [modalParentId, setModalParentId] = useState<string | null>(null);
  const [modalDepth, setModalDepth] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [active, setActive] = useState(true);
  const [orderDrafts, setOrderDrafts] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);

  // Subcategories state (both existing and newly added)
  const [subcategories, setSubcategories] = useState<SubcategoryDraft[]>([]);
  const [deletedSubcategoryIds, setDeletedSubcategoryIds] = useState<string[]>([]);

  // ImageKit upload state for main category
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalScrollRef = useRef<HTMLDivElement>(null);

  // Expanded parent categories for table/card view
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});

  // Pagination state
  const [page, setPage] = useState(1);
  const itemsPerPage = 8;

  const showToast = (msg: string, isError = false) => {
    if (isError) {
      toast.error(msg, { title: 'Categories' });
    } else {
      toast.success(msg, { title: 'Categories' });
    }
  };

  const sortCategoriesList = (list: Category[]) =>
    [...list].sort((a, b) => {
      const ao = (a.sortOrder ?? 0) > 0 ? Number(a.sortOrder) : Number.MAX_SAFE_INTEGER;
      const bo = (b.sortOrder ?? 0) > 0 ? Number(b.sortOrder) : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return a.name.localeCompare(b.name);
    });

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/categories', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load categories');
      const list: Category[] = sortCategoriesList(Array.isArray(data) ? data : []);
      setCategories(list);

      const drafts: Record<string, string> = {};
      list
        .filter((c) => !c.parentId)
        .forEach((c) => {
          drafts[c.id] = c.sortOrder && c.sortOrder > 0 ? String(c.sortOrder) : '';
        });
      setOrderDrafts(drafts);

      // Default all parent & level-2 categories to expanded
      const initialExpanded: Record<string, boolean> = {};
      list.forEach((c) => {
        if (!c.parentId || list.some((child) => child.parentId === c.id)) {
          initialExpanded[c.id] = true;
        }
      });
      setExpandedParents((prev) => ({ ...initialExpanded, ...prev }));
    } catch (loadError) {
      showToast(loadError instanceof Error ? loadError.message : 'Could not load categories', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const generateSlug = (val: string) => {
    return val
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const getCategoryDepth = (cat: Category): 1 | 2 | 3 => {
    if (!cat.parentId) return 1;
    const parent = categories.find((c) => c.id === cat.parentId);
    if (parent && parent.parentId) return 3;
    return 2;
  };

  // Open modal to create a brand new parent category
  const openAddParentModal = () => {
    const maxOrder = parentCategories.reduce((max, c) => Math.max(max, Number(c.sortOrder || 0)), 0);
    setEditingCategory(null);
    setModalParentId(null);
    setModalDepth(1);
    setName('');
    setSlug('');
    setDescription('');
    setImage('');
    setSortOrder(maxOrder + 1);
    setActive(true);
    setSubcategories([]);
    setDeletedSubcategoryIds([]);
    setError(null);
    setUploadError(null);
    setUploadingImage(false);
    setModalOpen(true);
  };

  // Open modal to edit an existing category (Parent Level 1, Subcategory Level 2, or Child Level 3)
  const openEditCategoryModal = (cat: Category, autoAddNewChild = false) => {
    const depth = getCategoryDepth(cat);
    setEditingCategory(cat);
    setModalParentId(cat.parentId || null);
    setModalDepth(depth);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setImage(cat.image || '');
    setSortOrder(Number(cat.sortOrder || 0));
    setActive(cat.active);

    // Populate direct children if Level 1 or Level 2
    const existingChildren: SubcategoryDraft[] = depth < 3
      ? sortCategoriesList(categories.filter((c) => c.parentId === cat.id)).map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          image: c.image || '',
          description: c.description || '',
          sortOrder: Number(c.sortOrder || 0),
        }))
      : [];

    if (autoAddNewChild && depth < 3) {
      const nextChildOrder = existingChildren.reduce((m, c) => Math.max(m, Number(c.sortOrder || 0)), 0) + 1;
      existingChildren.push({
        name: '',
        slug: '',
        image: '',
        description: '',
        sortOrder: nextChildOrder,
      });
    }

    setSubcategories(existingChildren);
    setDeletedSubcategoryIds([]);
    setError(null);
    setUploadError(null);
    setUploadingImage(false);
    setModalOpen(true);

    if (autoAddNewChild) {
      setTimeout(() => {
        if (modalScrollRef.current) {
          modalScrollRef.current.scrollTop = modalScrollRef.current.scrollHeight;
        }
      }, 100);
    }
  };

  // Handler when clicking "+ Subcategory" on a parent or "+ Brand/Sub" on a level-2 subcategory
  const handleAddChildCategoryClick = (targetCategory: Category) => {
    openEditCategoryModal(targetCategory, true);
  };

  // Handler when clicking Edit on any category row
  const handleEditCategoryClick = (cat: Category) => {
    openEditCategoryModal(cat, false);
  };

  const resequenceParentOrders = async (
    targetId: string,
    desiredPosition: number,
    sourceCategories: Category[] = categories
  ) => {
    const sortedParents = sortCategoriesList(sourceCategories.filter((c) => !c.parentId));
    const target = sortedParents.find((p) => p.id === targetId);
    if (!target) return [];

    const withoutTarget = sortedParents.filter((p) => p.id !== targetId);
    const targetIndex =
      desiredPosition > 0
        ? Math.max(0, Math.min(withoutTarget.length, desiredPosition - 1))
        : withoutTarget.length;

    const reordered = [...withoutTarget];
    reordered.splice(targetIndex, 0, target);

    const items = reordered.map((p, idx) => ({
      id: p.id,
      sortOrder: idx + 1,
    }));

    const res = await fetch('/api/categories', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update display order');

    clearClientRequestCache('/api/categories?active=true&tree=true');
    return items;
  };

  const handleInlineOrderSave = async (cat: Category) => {
    if (cat.parentId) return; // Only parent categories carry display order

    const raw = (orderDrafts[cat.id] ?? '').trim();
    const parsed = raw === '' ? 0 : Math.max(1, Math.floor(Number(raw) || 0));
    if (parsed === 0) {
      setOrderDrafts((prev) => ({
        ...prev,
        [cat.id]: cat.sortOrder && cat.sortOrder > 0 ? String(cat.sortOrder) : '',
      }));
      return;
    }

    const currentParents = sortCategoriesList(categories.filter((c) => !c.parentId));
    const currentPos = currentParents.findIndex((p) => p.id === cat.id) + 1;
    const hasDuplicatesOrGaps = currentParents.some(
      (p, idx) => Number(p.sortOrder || 0) !== idx + 1
    );
    if (parsed === currentPos && !hasDuplicatesOrGaps) return;

    setSavingOrderId(cat.id);
    try {
      const items = await resequenceParentOrders(cat.id, parsed);
      const assigned = items.find((i) => i.id === cat.id)?.sortOrder ?? parsed;
      showToast(`"${cat.name}" moved to position #${assigned}`);
      await loadCategories();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update order', true);
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editingCategory) {
      setSlug(generateSlug(val));
    }
  };

  // Main Category Image Upload
  const handleFileProcess = async (file: File) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WEBP, etc.)');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image size exceeds 10MB limit.');
      return;
    }

    setUploadingImage(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', '/categories');
      const safeName = name ? name.toLowerCase().replace(/[^a-z0-9]/g, '-') : 'category';
      formData.append('fileName', `${safeName}_${Date.now()}`);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload image to ImageKit');
      }

      setImage(data.url);
      showToast('Image uploaded to ImageKit!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setUploadError(msg);
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Subcategory / child draft helpers
  const addSubcategoryDraft = () => {
    setSubcategories((prev) => {
      const nextOrder = prev.reduce((max, sc) => Math.max(max, Number(sc.sortOrder || 0)), 0) + 1;
      return [
        ...prev,
        {
          name: '',
          slug: '',
          image: '',
          description: '',
          sortOrder: nextOrder,
        },
      ];
    });
    setTimeout(() => {
      if (modalScrollRef.current) {
        modalScrollRef.current.scrollTop = modalScrollRef.current.scrollHeight;
      }
    }, 50);
  };

  const updateSubcategoryDraft = (index: number, field: keyof SubcategoryDraft, value: any) => {
    setSubcategories((prev) => {
      const next = [...prev];
      const current = next[index];
      const updated = { ...current, [field]: value };
      if (field === 'name') {
        const prevAutoSlug = generateSlug(current.name || '');
        if (!current.slug || current.slug === prevAutoSlug) {
          updated.slug = generateSlug(String(value || ''));
        }
      }
      next[index] = updated;
      return next;
    });
  };

  const removeSubcategoryDraft = (index: number) => {
    const target = subcategories[index];
    if (target?.id) {
      setDeletedSubcategoryIds((prev) => [...prev, target.id!]);
    }
    setSubcategories((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubcategoryFileProcess = async (index: number, file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', true);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Image size exceeds 10MB limit', true);
      return;
    }

    updateSubcategoryDraft(index, 'uploading', true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', '/categories/subcategories');
      const subName = subcategories[index]?.name || 'subcategory';
      const safeName = subName.toLowerCase().replace(/[^a-z0-9]/g, '-');
      formData.append('fileName', `${safeName}_${Date.now()}`);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload image');
      }

      updateSubcategoryDraft(index, 'image', data.url);
      showToast('Subcategory image uploaded!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      showToast(msg, true);
    } finally {
      updateSubcategoryDraft(index, 'uploading', false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a category name.');
      return;
    }

    setSaving(true);
    setError(null);

    const parsedSortOrder =
      modalDepth === 1 && Number.isFinite(Number(sortOrder))
        ? Math.max(0, Math.floor(Number(sortOrder)))
        : 0;

    // Filter valid direct children (for Level 1 Parent or Level 2 Subcategory)
    const validSubcategories = modalDepth < 3
      ? subcategories
          .filter((sc) => sc.name.trim())
          .map((sc) => ({
            id: sc.id,
            name: sc.name.trim(),
            slug: sc.slug.trim() || generateSlug(sc.name.trim()),
            image: sc.image.trim(),
            description: (sc.description || '').trim(),
            sortOrder: 0,
            active: true,
          }))
      : undefined;

    try {
      let savedCategory: Category | null = null;
      if (editingCategory) {
        // PUT update existing category and its direct child categories
        const res = await fetch('/api/categories', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingCategory.id,
            name: name.trim(),
            slug: slug.trim() || generateSlug(name.trim()),
            description: description.trim(),
            image: image.trim(),
            sortOrder: parsedSortOrder,
            active,
            parentId: modalParentId,
            ...(validSubcategories !== undefined ? { subcategories: validSubcategories, deletedSubcategoryIds } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to update category');
        }
        savedCategory = data as Category;
        if (modalDepth === 1 && parsedSortOrder > 0) {
          await resequenceParentOrders(editingCategory.id, parsedSortOrder);
        }
        showToast(
          modalDepth === 1
            ? 'Parent category and subcategories updated successfully'
            : modalDepth === 2
            ? 'Subcategory and brands / sub-types updated successfully'
            : 'Brand / sub-type updated successfully'
        );
      } else {
        // POST create new category and optional nested items
        const res = await fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            slug: slug.trim() || generateSlug(name.trim()),
            description: description.trim(),
            image: image.trim(),
            sortOrder: parsedSortOrder,
            active,
            parentId: modalParentId,
            ...(validSubcategories !== undefined ? { subcategories: validSubcategories } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to create category');
        }
        savedCategory = data as Category;
        if (modalDepth === 1 && savedCategory?.id && parsedSortOrder > 0) {
          await resequenceParentOrders(savedCategory.id, parsedSortOrder, [
            ...categories,
            savedCategory,
          ]);
        }
        showToast(
          validSubcategories && validSubcategories.length > 0
            ? `Category and ${validSubcategories.length} sub-items created successfully`
            : 'Category created successfully'
        );
      }

      clearClientRequestCache('/api/categories?active=true&tree=true');
      setModalOpen(false);
      loadCategories();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Operation failed';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, catName: string) => {
    if (!confirm(`Are you sure you want to delete "${catName}"?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/categories?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Category "${catName}" deleted`);
        loadCategories();
      } else {
        showToast(data.error || 'Failed to delete category', true);
      }
    } catch {
      showToast('Error deleting category', true);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedParents((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const parentCategories = sortCategoriesList(categories.filter((category) => !category.parentId));
  const getSubcategories = (parentCatId: string) =>
    sortCategoriesList(categories.filter((c) => c.parentId === parentCatId));
  const level2Subcategories = categories.filter((c) => c.parentId && categories.some((p) => !p.parentId && p.id === c.parentId));
  const level2Ids = new Set(level2Subcategories.map((c) => c.id));
  const level3ChildCategories = categories.filter((c) => c.parentId && level2Ids.has(c.parentId));

  const query = searchQuery.toLowerCase().trim();
  const matchingRootIds = new Set<string>();
  if (query) {
    categories.forEach((cat) => {
      const matches =
        cat.name.toLowerCase().includes(query) ||
        cat.slug.toLowerCase().includes(query) ||
        cat.description?.toLowerCase().includes(query);
      if (matches) {
        let cur: Category | undefined = cat;
        while (cur?.parentId) {
          const parent = categories.find((p) => p.id === cur!.parentId);
          if (!parent) break;
          cur = parent;
        }
        if (cur && !cur.parentId) matchingRootIds.add(cur.id);
      }
    });
  }

  const filteredParents = parentCategories.filter(
    (parent) =>
      !query ||
      parent.name.toLowerCase().includes(query) ||
      parent.slug.toLowerCase().includes(query) ||
      parent.description?.toLowerCase().includes(query) ||
      matchingRootIds.has(parent.id)
  );

  const totalPages = Math.max(1, Math.ceil(filteredParents.length / itemsPerPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedParents = filteredParents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className="space-y-6 pb-12 w-full max-w-full">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2.5">
            <FolderTree className="w-6 h-6 sm:w-7 sm:h-7 text-[#083028]" />
            Category Management
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Create parent categories and subcategories with custom images, slugs, and storefront routing.
          </p>
        </div>

        <button
          onClick={openAddParentModal}
          className="inline-flex items-center justify-center gap-2 bg-[#083028] hover:bg-[#051e19] text-white px-4 sm:px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all shadow-sm hover:shadow-md shrink-0 w-full sm:w-auto"
        >
          <Plus size={18} />
          Add Parent Category
        </button>
      </div>

      {/* Search & Stats Bar */}
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-gray-100 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search categories, subcategories, or slugs..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs text-gray-500 font-medium flex-wrap">
          <span className="bg-[#083028]/5 text-[#083028] px-3 py-1.5 rounded-lg border border-[#083028]/10 font-bold">
            Parents: {parentCategories.length}
          </span>
          <span className="bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg border border-amber-100 font-bold">
            Subcategories: {level2Subcategories.length}
          </span>
          <span className="bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg border border-indigo-100 font-bold">
            Brands / Types: {level3ChildCategories.length}
          </span>
          <span className="bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg border border-emerald-100 font-bold">
            Active: {categories.filter((c) => c.active).length}
          </span>
        </div>
      </div>

      {/* Main Categories Container */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden w-full">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-[#083028] animate-spin" />
            <p className="text-sm text-gray-500 font-medium">Loading categories from database...</p>
          </div>
        ) : filteredParents.length === 0 ? (
          <div className="p-16 text-center">
            <FolderTree className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-gray-800">No categories found</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? 'No categories match your search term. Try a different query.'
                : 'Get started by creating your first product category.'}
            </p>
            {!searchQuery && (
              <button
                onClick={openAddParentModal}
                className="mt-4 inline-flex items-center gap-2 bg-[#083028] text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-[#051e19] transition"
              >
                <Plus size={15} /> Add Parent Category
              </button>
            )}
          </div>
        ) : (
          <div className="w-full">
            {/* Structured Data Table with Smooth Scroll Container */}
            <div className="hidden md:block overflow-x-auto w-full">
              <table className="w-full min-w-[880px] text-left text-sm text-gray-600 border-collapse table-fixed">
                <colgroup>
                  <col className="w-auto" />
                  <col className="w-24" />
                  <col className="w-60" />
                  <col className="w-24" />
                  <col className="w-52" />
                </colgroup>
                <thead className="bg-[#FAF8F3] text-xs uppercase font-bold text-[#083028] border-b border-gray-200">
                  <tr>
                    <th className="px-5 py-3.5">Category Name &amp; Hierarchy</th>
                    <th className="px-3 py-3.5 text-center">Order #</th>
                    <th className="px-4 py-3.5">Storefront URL</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedParents.map((parent) => {
                    const subs = getSubcategories(parent.id);
                    const isExpanded = expandedParents[parent.id] !== false;

                    return (
                      <Fragment key={parent.id}>
                        {/* Level 1: Parent Category Row */}
                        <tr className="bg-gray-50/60 hover:bg-gray-50 transition border-t border-gray-200">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => toggleExpand(parent.id)}
                                className="p-1 rounded hover:bg-gray-200 text-gray-500 transition shrink-0"
                                title={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
                              >
                                {subs.length > 0 ? (
                                  isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />
                                ) : (
                                  <span className="w-4 inline-block" />
                                )}
                              </button>

                              <div className="w-11 h-11 rounded-xl overflow-hidden bg-gray-100 relative shrink-0 border border-gray-200 shadow-2xs">
                                {parent.image ? (
                                  <Image
                                    src={parent.image}
                                    alt={parent.name}
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#083028] font-bold text-sm bg-[#083028]/10">
                                    {parent.name[0]}
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-bold text-gray-900 text-sm truncate">{parent.name}</p>
                                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-[#083028]/10 text-[#083028]">
                                    Parent
                                  </span>
                                  {subs.length > 0 && (
                                    <span className="text-[10px] font-semibold px-2 py-0.2 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                                      {subs.length} {subs.length === 1 ? 'Subcategory' : 'Subcategories'}
                                    </span>
                                  )}
                                </div>
                                {parent.description && (
                                  <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5" title={parent.description}>
                                    {parent.description}
                                  </p>
                                )}
                                <p className="text-[10px] text-gray-400 font-mono mt-0.5">ID: {parent.id}</p>
                              </div>
                            </div>
                          </td>

                          {/* Order Input */}
                          <td className="px-3 py-3 text-center">
                            <div className="inline-flex items-center justify-center">
                              <input
                                type="number"
                                min={0}
                                value={orderDrafts[parent.id] ?? ''}
                                onChange={(e) => setOrderDrafts((prev) => ({ ...prev, [parent.id]: e.target.value }))}
                                onBlur={() => handleInlineOrderSave(parent)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                disabled={savingOrderId === parent.id}
                                placeholder="—"
                                title="Set display position (1 = 1st, 2 = 2nd, 3 = 3rd...) and press Enter or click away"
                                className="w-14 px-2 py-1 text-center text-xs font-bold bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083028]/30 focus:border-[#083028]"
                              />
                            </div>
                          </td>

                          {/* Storefront Link */}
                          <td className="px-4 py-3">
                            <a
                              href={`/category?category=${encodeURIComponent(parent.name)}`}
                              target="_blank"
                              rel="noreferrer"
                              title={`View /category?category=${parent.name}`}
                              className="inline-flex items-center gap-1.5 font-mono text-[11px] text-gray-700 bg-gray-100 hover:bg-[#083028]/10 hover:text-[#083028] px-2.5 py-1 rounded-lg border border-gray-200 transition-colors max-w-[220px] truncate"
                            >
                              <span className="truncate">/category?category={parent.name}</span>
                              <ExternalLink size={12} className="shrink-0 text-gray-400" />
                            </a>
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3 text-center">
                            {parent.active ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle size={11} /> Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                                <XCircle size={11} /> Inactive
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleAddChildCategoryClick(parent)}
                                title="Add Subcategory to this Parent"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 transition"
                              >
                                <Plus size={13} />
                                Subcategory
                              </button>
                              <button
                                onClick={() => handleEditCategoryClick(parent)}
                                title="Edit Parent Category & Subcategories"
                                className="p-1.5 rounded-lg text-gray-500 hover:text-[#083028] hover:bg-gray-100 transition-colors"
                              >
                                <Edit2 size={16} />
                              </button>
                              <button
                                onClick={() => handleDelete(parent.id, parent.name)}
                                title="Delete Category"
                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Level 2: Nested Subcategories Rows */}
                        {isExpanded &&
                          subs.map((sub) => {
                            const grandChildren = getSubcategories(sub.id);
                            const isSubExpanded = expandedParents[sub.id] !== false;

                            return (
                              <Fragment key={sub.id}>
                                <tr className="bg-white hover:bg-amber-50/25 transition border-t border-gray-100">
                                  <td className="px-5 py-2.5 pl-10">
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => toggleExpand(sub.id)}
                                        className="p-0.5 rounded hover:bg-amber-100 text-gray-400 transition shrink-0"
                                        title={isSubExpanded ? 'Collapse child categories' : 'Expand child categories'}
                                      >
                                        {grandChildren.length > 0 ? (
                                          isSubExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
                                        ) : (
                                          <CornerDownRight size={14} className="text-amber-500" />
                                        )}
                                      </button>
                                      <div className="w-9 h-9 rounded-xl overflow-hidden bg-gray-100 relative shrink-0 border border-gray-200 shadow-2xs">
                                        {sub.image ? (
                                          <Image
                                            src={sub.image}
                                            alt={sub.name}
                                            fill
                                            className="object-cover"
                                          />
                                        ) : (
                                          <div className="w-full h-full flex items-center justify-center text-amber-700 font-bold text-xs bg-amber-50">
                                            {sub.name[0]}
                                          </div>
                                        )}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <p className="font-bold text-gray-800 text-xs sm:text-sm truncate">{sub.name}</p>
                                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                            ↳ {parent.name}
                                          </span>
                                          {grandChildren.length > 0 && (
                                            <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                              {grandChildren.length} {grandChildren.length === 1 ? 'Brand / Type' : 'Brands / Types'}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-[10px] text-gray-400 font-mono mt-0.5">ID: {sub.id}</p>
                                      </div>
                                    </div>
                                  </td>

                                  <td className="px-3 py-2.5 text-center">
                                    <span className="text-xs text-gray-300" title="Display order applies to parent categories only">—</span>
                                  </td>

                                  <td className="px-4 py-2.5">
                                    <a
                                      href={`/category?category=${encodeURIComponent(parent.name)}&subcategory=${encodeURIComponent(sub.name)}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      title={`View /category?category=${parent.name}&subcategory=${sub.name}`}
                                      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-gray-600 bg-gray-50 hover:bg-amber-50 hover:text-amber-900 px-2.5 py-0.5 rounded-lg border border-gray-200 transition-colors max-w-[220px] truncate"
                                    >
                                      <span className="truncate">
                                        /category?...&amp;sub={sub.name}
                                      </span>
                                      <ExternalLink size={11} className="shrink-0 text-amber-600" />
                                    </a>
                                  </td>

                                  <td className="px-4 py-2.5 text-center">
                                    {sub.active ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle size={10} /> Active
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                                        <XCircle size={10} /> Inactive
                                      </span>
                                    )}
                                  </td>

                                  <td className="px-5 py-2.5 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button
                                        onClick={() => handleAddChildCategoryClick(sub)}
                                        title={`Add Brand / Sub-Type under ${sub.name}`}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded-lg border border-indigo-200 transition whitespace-nowrap"
                                      >
                                        <Plus size={12} />
                                        Brand / Type
                                      </button>
                                      <button
                                        onClick={() => handleEditCategoryClick(sub)}
                                        title="Edit Subcategory & Brands / Sub-Types"
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-[#083028] hover:bg-gray-100 transition-colors"
                                      >
                                        <Edit2 size={14} />
                                      </button>
                                      <button
                                        onClick={() => handleDelete(sub.id, sub.name)}
                                        title="Delete Subcategory"
                                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>

                                {/* Level 3: Nested Child / Brand Categories Rows */}
                                {isSubExpanded &&
                                  grandChildren.map((child) => (
                                    <tr key={child.id} className="bg-indigo-50/15 hover:bg-indigo-50/35 transition border-t border-gray-100">
                                      <td className="px-5 py-2 pl-20">
                                        <div className="flex items-center gap-2.5">
                                          <CornerDownRight size={14} className="text-indigo-500 shrink-0" />
                                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-gray-100 relative shrink-0 border border-indigo-100 shadow-2xs">
                                            {child.image ? (
                                              <Image
                                                src={child.image}
                                                alt={child.name}
                                                fill
                                                className="object-cover"
                                              />
                                            ) : (
                                              <div className="w-full h-full flex items-center justify-center text-indigo-700 font-bold text-xs bg-indigo-50">
                                                {child.name[0]}
                                              </div>
                                            )}
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <p className="font-bold text-gray-800 text-xs truncate">{child.name}</p>
                                              <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                ↳ {sub.name}
                                              </span>
                                            </div>
                                            <p className="text-[10px] text-gray-400 font-mono mt-0.5">ID: {child.id}</p>
                                          </div>
                                        </div>
                                      </td>

                                      <td className="px-3 py-2 text-center">
                                        <span className="text-xs text-gray-300">—</span>
                                      </td>

                                      <td className="px-4 py-2">
                                        <a
                                          href={`/category?category=${encodeURIComponent(parent.name)}&subcategory=${encodeURIComponent(sub.name)}&type=${encodeURIComponent(child.name)}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          title={`View /category?category=${parent.name}&subcategory=${sub.name}&type=${child.name}`}
                                          className="inline-flex items-center gap-1.5 font-mono text-[10px] text-indigo-700 bg-white hover:bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-200 transition-colors max-w-[220px] truncate"
                                        >
                                          <span className="truncate">
                                            /category?...&amp;type={child.name}
                                          </span>
                                          <ExternalLink size={11} className="shrink-0 text-indigo-500" />
                                        </a>
                                      </td>

                                      <td className="px-4 py-2 text-center">
                                        {child.active ? (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            <CheckCircle size={10} /> Active
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
                                            <XCircle size={10} /> Inactive
                                          </span>
                                        )}
                                      </td>

                                      <td className="px-5 py-2 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                          <button
                                            onClick={() => handleEditCategoryClick(child)}
                                            title="Edit Brand / Sub-Type"
                                            className="p-1.5 rounded-lg text-gray-400 hover:text-[#083028] hover:bg-gray-100 transition-colors"
                                          >
                                            <Edit2 size={14} />
                                          </button>
                                          <button
                                            onClick={() => handleDelete(child.id, child.name)}
                                            title="Delete Brand / Sub-Type"
                                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                          >
                                            <Trash2 size={14} />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                              </Fragment>
                            );
                          })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tablet & Mobile Friendly Adaptive View (Screen < 1024px) */}
            <div className="lg:hidden divide-y divide-gray-100 w-full">
              {paginatedParents.map((parent) => {
                const subs = getSubcategories(parent.id);
                const isExpanded = expandedParents[parent.id] !== false;

                return (
                  <div key={parent.id} className="p-3.5 sm:p-4 space-y-3 bg-white hover:bg-gray-50/40 transition">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl overflow-hidden bg-gray-100 relative shrink-0 border border-gray-200">
                          {parent.image ? (
                            <Image src={parent.image} alt={parent.name} fill className="object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#083028] font-bold text-sm bg-[#083028]/10">
                              {parent.name[0]}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-gray-900 text-sm truncate">{parent.name}</h4>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#083028]/10 text-[#083028]">
                              Parent
                            </span>
                            {parent.active ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700">
                                Active
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-gray-100 text-gray-500">
                                Inactive
                              </span>
                            )}
                            <span className="text-[10px] text-gray-400 font-semibold">
                              {subs.length} Subcategories
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          value={orderDrafts[parent.id] ?? ''}
                          onChange={(e) => setOrderDrafts((prev) => ({ ...prev, [parent.id]: e.target.value }))}
                          onBlur={() => handleInlineOrderSave(parent)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          placeholder="#"
                          title="Order"
                          className="w-11 px-1.5 py-1 text-center text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg"
                        />
                        <button
                          onClick={() => handleEditCategoryClick(parent)}
                          title="Edit Parent"
                          className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(parent.id, parent.name)}
                          title="Delete Parent"
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Quick Add Subcategory + Storefront link */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAddChildCategoryClick(parent)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200"
                        >
                          <Plus size={13} /> Add Subcategory
                        </button>

                        <a
                          href={`/category?category=${encodeURIComponent(parent.name)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-gray-500 hover:text-[#083028] flex items-center gap-1 underline underline-offset-2"
                        >
                          View Store <ExternalLink size={11} />
                        </a>
                      </div>

                      {subs.length > 0 && (
                        <button
                          onClick={() => toggleExpand(parent.id)}
                          className="text-xs text-gray-500 font-medium flex items-center gap-1 ml-auto"
                        >
                          {isExpanded ? 'Hide' : 'Show'} Subcategories ({subs.length})
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                      )}
                    </div>

                    {/* Mobile Subcategories & Level-3 Children List */}
                    {isExpanded && subs.length > 0 && (
                      <div className="pl-2 sm:pl-3 border-l-2 border-amber-200 space-y-2 pt-1">
                        {subs.map((sub) => {
                          const grandChildren = getSubcategories(sub.id);
                          return (
                            <div key={sub.id} className="space-y-1.5">
                              <div className="bg-gray-50/80 p-2 sm:p-2.5 rounded-xl flex items-center justify-between gap-2 border border-gray-100">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-gray-200 relative shrink-0">
                                    {sub.image ? (
                                      <Image src={sub.image} alt={sub.name} fill className="object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-amber-800 font-bold text-xs bg-amber-100">
                                        {sub.name[0]}
                                      </div>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-gray-800 truncate">{sub.name}</p>
                                    <a
                                      href={`/category?category=${encodeURIComponent(parent.name)}&subcategory=${encodeURIComponent(sub.name)}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[10px] text-amber-700 hover:underline flex items-center gap-1"
                                    >
                                      View on store <ExternalLink size={9} />
                                    </a>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    onClick={() => handleAddChildCategoryClick(sub)}
                                    title={`Add Brand / Type under ${sub.name}`}
                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-1 rounded-md border border-indigo-200 whitespace-nowrap"
                                  >
                                    <Plus size={11} /> Brand / Type
                                  </button>
                                  <button
                                    onClick={() => handleEditCategoryClick(sub)}
                                    title="Edit Subcategory"
                                    className="p-1 text-gray-500 hover:text-gray-800"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(sub.id, sub.name)}
                                    title="Delete Subcategory"
                                    className="p-1 text-red-500 hover:text-red-700"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>

                              {grandChildren.length > 0 && (
                                <div className="pl-3 border-l-2 border-indigo-200 space-y-1">
                                  {grandChildren.map((child) => (
                                    <div
                                      key={child.id}
                                      className="bg-indigo-50/40 p-2 rounded-lg flex items-center justify-between gap-2 border border-indigo-100"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <CornerDownRight size={12} className="text-indigo-500 shrink-0" />
                                        <span className="text-[11px] font-bold text-gray-800 truncate">{child.name}</span>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          onClick={() => handleEditCategoryClick(child)}
                                          title="Edit Brand / Sub-Type"
                                          className="p-1 text-gray-500 hover:text-gray-800"
                                        >
                                          <Edit2 size={12} />
                                        </button>
                                        <button
                                          onClick={() => handleDelete(child.id, child.name)}
                                          title="Delete Brand / Sub-Type"
                                          className="p-1 text-red-500 hover:text-red-700"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-gray-50/70 border-t border-gray-100 text-xs text-gray-500">
                <div>
                  Showing <strong className="text-gray-800">{(currentPage - 1) * itemsPerPage + 1}</strong> to{' '}
                  <strong className="text-gray-800">{Math.min(currentPage * itemsPerPage, filteredParents.length)}</strong> of{' '}
                  <strong className="text-gray-800">{filteredParents.length}</strong> parent categories
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Previous
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const pageNum = idx + 1;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setPage(pageNum)}
                          className={`w-7 h-7 rounded-lg text-xs font-bold transition ${
                            currentPage === pageNum
                              ? 'bg-[#083028] text-white shadow-2xs'
                              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════════ */}
      {/* UNIFIED PARENT CATEGORY & SUBCATEGORIES MODAL                                */}
      {/* ═════════════════════════════════════════════════════════════════════════════ */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-gray-100 my-auto max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-gray-100 bg-[#FAF8F3]/60 shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-gray-900">
                  {editingCategory
                    ? modalDepth === 2
                      ? `Edit Subcategory: ${editingCategory.name}`
                      : modalDepth === 3
                      ? `Edit Brand / Sub-Type: ${editingCategory.name}`
                      : `Edit Category: ${editingCategory.name}`
                    : 'Create Parent Category'}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {modalDepth === 1
                    ? 'Update parent category details, display order, and its subcategories below.'
                    : modalDepth === 2
                    ? 'Update subcategory details, display order, and add brands or sub-types (e.g. Amul, Macho) below.'
                    : 'Update brand / sub-type details and display order.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div
              ref={modalScrollRef}
              className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-4 sm:space-y-5"
            >
              {error && (
                <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold border border-red-200 flex items-center gap-2">
                  <XCircle size={15} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form id="category-form" onSubmit={handleSave} className="space-y-4">
                {/* Category Name, Slug & Display Order */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                  <div className="sm:col-span-5">
                    <label className="text-xs font-bold text-gray-700 mb-1 block">
                      Category Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="e.g., Men's Fashion, Undergarments, Amul"
                      className="w-full px-4 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] transition font-medium text-gray-800"
                    />
                  </div>

                  <div className={modalDepth === 1 ? 'sm:col-span-4' : 'sm:col-span-7'}>
                    <label className="text-xs font-bold text-gray-700 mb-1 block">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="e.g., mens-fashion"
                      className="w-full px-4 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] transition font-mono text-xs text-gray-700"
                    />
                  </div>

                  {modalDepth === 1 && (
                    <div className="sm:col-span-3">
                      <label className="text-xs font-bold text-gray-700 mb-1 block">
                        Display Order #
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={sortOrder}
                        onChange={(e) => setSortOrder(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                        placeholder="1, 2, 3..."
                        title="1 = First, 2 = Second, 3 = Third on storefront"
                        className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] transition font-bold text-gray-800"
                      />
                    </div>
                  )}
                </div>

                {/* Category Image Upload */}
                <div>
                  <label className="text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                    <span>Category Image</span>
                    <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      ImageKit Cloud Upload
                    </span>
                  </label>

                  {/* Hidden File Input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/webp, image/gif"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileProcess(file);
                    }}
                    className="hidden"
                  />

                  {uploadError && (
                    <div className="mb-2 p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-medium border border-red-200 flex items-center gap-1.5">
                      <XCircle size={14} className="shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {uploadingImage ? (
                    <div className="border-2 border-dashed border-[#083028]/40 bg-[#083028]/5 rounded-2xl p-5 text-center">
                      <Loader2 className="w-7 h-7 text-[#083028] animate-spin mx-auto mb-1.5" />
                      <p className="text-xs font-bold text-gray-800">Uploading to ImageKit...</p>
                      <p className="text-[11px] text-gray-500">Optimizing and storing image securely in the cloud</p>
                    </div>
                  ) : image ? (
                    <div className="border border-gray-200 rounded-2xl p-3 bg-white shadow-xs flex items-center gap-3">
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-gray-100 relative">
                        <img
                          src={image}
                          alt="Category preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-bold">
                          <CheckCircle size={14} />
                          <span>Uploaded to ImageKit</span>
                        </div>
                        <p className="text-[10px] text-gray-400 font-mono truncate mt-0.5" title={image}>
                          {image}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-xs font-semibold text-[#083028] hover:underline"
                          >
                            Change Image
                          </button>
                          <span className="text-gray-300">|</span>
                          <button
                            type="button"
                            onClick={() => setImage('')}
                            className="text-xs font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleFileProcess(file);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all ${
                        isDragging
                          ? 'border-[#083028] bg-[#083028]/10 scale-[1.01]'
                          : 'border-gray-200 hover:border-[#083028]/50 hover:bg-gray-50/80 bg-gray-50/40'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-full bg-[#083028]/10 text-[#083028] flex items-center justify-center mx-auto mb-1.5">
                        <UploadCloud size={20} />
                      </div>
                      <p className="text-xs font-bold text-gray-800">
                        Click to upload category image <span className="font-normal text-gray-500">or drag &amp; drop</span>
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        PNG, JPG, WEBP up to 10MB • Auto-uploaded to ImageKit
                      </p>
                    </div>
                  )}

                  {/* Sample Presets */}
                  {!image && !uploadingImage && (
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      <span className="text-[10px] text-gray-400 font-medium">Or pick sample:</span>
                      {PRESET_IMAGES.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setImage(preset.url)}
                          className="text-[10px] px-2 py-0.5 rounded-lg border border-gray-200 bg-gray-100 text-gray-600 hover:bg-gray-200 transition"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Description & Active Checkbox */}
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-gray-700 mb-1 block">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief description of products in this category..."
                      className="w-full px-4 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] transition text-gray-800 resize-none"
                    />
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    <input
                      type="checkbox"
                      id="catActive"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="w-4 h-4 rounded text-[#083028] focus:ring-[#083028] border-gray-300"
                    />
                    <label htmlFor="catActive" className="text-xs font-bold text-gray-700 cursor-pointer select-none">
                      Active &amp; Visible on Storefront
                    </label>
                  </div>
                </div>

                {/* ═══════════════════════════════════════════════════════════════ */}
                {/* NESTED CATEGORIES SECTION (Subcategories for L1, Brands/Types for L2) */}
                {/* ═══════════════════════════════════════════════════════════════ */}
                {modalDepth < 3 && (
                <div className="pt-4 border-t border-gray-200">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-1.5">
                        <Layers size={16} className={modalDepth === 2 ? 'text-indigo-600' : 'text-amber-600'} />
                        {modalDepth === 2 ? `Brands / Sub-Types (${subcategories.length})` : `Subcategories (${subcategories.length})`}
                      </h4>
                      <p className="text-[11px] text-gray-500">
                        {modalDepth === 2
                          ? 'Add or manage brands / sub-types under this subcategory (e.g. Amul, Macho).'
                          : 'View, update old subcategories or add new subcategories with custom images and order.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addSubcategoryDraft}
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-xl transition shadow-2xs border ${
                        modalDepth === 2
                          ? 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100 border-indigo-200'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-200'
                      }`}
                    >
                      <Plus size={14} /> {modalDepth === 2 ? 'Add Brand / Type' : 'Add Subcategory'}
                    </button>
                  </div>

                  {subcategories.length === 0 ? (
                    <div className="border border-dashed border-gray-200 rounded-2xl p-5 text-center bg-gray-50/50">
                      <p className="text-xs text-gray-500">
                        {modalDepth === 2
                          ? <>No brands / sub-types attached yet. Click <strong className="text-gray-700">&quot;+ Add Brand / Type&quot;</strong> above to add brands or types.</>
                          : <>No subcategories attached yet. Click <strong className="text-gray-700">&quot;+ Add Subcategory&quot;</strong> above to create one.</>}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
                      {subcategories.map((subDraft, idx) => (
                        <div
                          key={subDraft.id || `draft-${idx}`}
                          className={`p-3 sm:p-4 rounded-2xl border transition-all ${
                            subDraft.id
                              ? modalDepth === 2
                                ? 'bg-indigo-50/20 border-indigo-200/80 shadow-2xs'
                                : 'bg-amber-50/20 border-amber-200/80 shadow-2xs'
                              : 'bg-white border-dashed border-[#083028]/30 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1.5 ${
                              modalDepth === 2 ? 'bg-indigo-100/70 text-indigo-800' : 'bg-amber-100/70 text-amber-800'
                            }`}>
                              {subDraft.id
                                ? `Existing ${modalDepth === 2 ? 'Brand / Type' : 'Subcategory'} #${idx + 1}`
                                : `New ${modalDepth === 2 ? 'Brand / Type' : 'Subcategory'} #${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeSubcategoryDraft(idx)}
                              className="text-gray-400 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 transition"
                              title="Delete this item"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                            <div className="sm:col-span-5">
                              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                                {modalDepth === 2 ? 'Brand / Type Name' : 'Subcategory Name'} <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={subDraft.name}
                                onChange={(e) => updateSubcategoryDraft(idx, 'name', e.target.value)}
                                placeholder={modalDepth === 2 ? 'e.g., Amul, Macho' : 'e.g., Undergarments, Banarasi Sarees'}
                                className="w-full px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028] font-medium text-gray-800"
                              />
                            </div>

                            <div className="sm:col-span-6">
                              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                                Slug
                              </label>
                              <input
                                type="text"
                                value={subDraft.slug}
                                onChange={(e) => updateSubcategoryDraft(idx, 'slug', e.target.value)}
                                placeholder="e.g., amul, undergarments"
                                className="w-full px-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl font-mono text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#083028]/20 focus:border-[#083028]"
                              />
                            </div>
                          </div>

                          {/* Subcategory Image Upload */}
                          <div className="mt-3">
                            <label className="text-[11px] font-bold text-gray-700 block mb-1">
                              Image
                            </label>
                            <div className="flex items-center gap-3">
                              {subDraft.image ? (
                                <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-200 relative shrink-0 border border-gray-200">
                                  <img
                                    src={subDraft.image}
                                    alt="Sub preview"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="w-12 h-12 rounded-xl bg-gray-200 flex items-center justify-center text-gray-400 shrink-0">
                                  <ImageIcon size={18} />
                                </div>
                              )}

                              <div className="flex-1 min-w-0 flex items-center gap-2">
                                <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 px-3 py-1.5 rounded-xl hover:bg-gray-100 text-gray-700 shadow-2xs">
                                  {subDraft.uploading ? (
                                    <>
                                      <Loader2 size={13} className="animate-spin text-[#083028]" /> Uploading...
                                    </>
                                  ) : (
                                    <>
                                      <UploadCloud size={14} className="text-[#083028]" /> {subDraft.image ? 'Change Image' : 'Upload Image'}
                                    </>
                                  )}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    disabled={subDraft.uploading}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) handleSubcategoryFileProcess(idx, f);
                                    }}
                                    className="hidden"
                                  />
                                </label>

                                {subDraft.image && (
                                  <button
                                    type="button"
                                    onClick={() => updateSubcategoryDraft(idx, 'image', '')}
                                    className="text-xs text-red-500 hover:underline font-medium"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Bottom Add button for easy access */}
                      <button
                        type="button"
                        onClick={addSubcategoryDraft}
                        className={`w-full py-2.5 border-2 border-dashed rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                          modalDepth === 2
                            ? 'border-indigo-300 hover:border-indigo-400 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-800'
                            : 'border-amber-300 hover:border-amber-400 bg-amber-50/50 hover:bg-amber-50 text-amber-800'
                        }`}
                      >
                        <Plus size={15} /> {modalDepth === 2 ? 'Add Another Brand / Type' : 'Add Another Subcategory'}
                      </button>
                    </div>
                  )}
                </div>
                )}
              </form>
            </div>

            {/* Modal Sticky Footer */}
            <div className="flex items-center justify-end gap-3 px-5 sm:px-7 py-3.5 sm:py-4 border-t border-gray-100 bg-[#FAF8F3]/60 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="px-4 sm:px-5 py-2.5 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-200/60 transition"
              >
                Cancel
              </button>
              <button
                form="category-form"
                type="submit"
                disabled={saving || uploadingImage}
                className="inline-flex items-center gap-2 bg-[#083028] hover:bg-[#051e19] text-white px-5 sm:px-6 py-2.5 rounded-xl text-xs font-semibold transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {(saving || uploadingImage) && <Loader2 size={14} className="animate-spin" />}
                {uploadingImage
                  ? 'Uploading Image...'
                  : saving
                  ? 'Saving...'
                  : editingCategory
                  ? 'Save Changes'
                  : 'Create Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
