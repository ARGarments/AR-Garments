import { getServiceSupabase } from '@/lib/supabase';
import { getProductPath } from '@/lib/productSlug';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const REQUESTS_FILE = path.join(process.cwd(), 'data', 'stock_notify_requests.json');
const USER_NOTIFS_FILE = path.join(process.cwd(), 'data', 'user_notifications.json');

export interface StockNotifyRequest {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  productImage: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  status: 'pending' | 'notified' | 'cancelled' | string;
  adminRead: boolean;
  createdAt: string;
  notifiedAt?: string | null;
  currentStock?: number;
}

export interface UserNotification {
  id: string;
  userId: string;
  customerEmail: string;
  customerPhone: string;
  productId: string;
  productSlug: string;
  productName: string;
  productImage: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

function isMissingTableError(message: string): boolean {
  const lower = (message || '').toLowerCase();
  return (
    lower.includes('does not exist') ||
    lower.includes('could not find the table') ||
    lower.includes('pgrst205') ||
    lower.includes('42p01')
  );
}

function readJsonArray<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

function writeJsonArray<T>(filePath: string, data: T[]) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

function mapDbRequest(row: Record<string, unknown>): StockNotifyRequest {
  return {
    id: String(row.id || ''),
    productId: String(row.product_id || ''),
    variantId: String(row.variant_id || ''),
    productName: String(row.product_name || ''),
    productImage: String(row.product_image || ''),
    userId: String(row.user_id || ''),
    customerName: String(row.customer_name || ''),
    customerEmail: String(row.customer_email || ''),
    customerPhone: String(row.customer_phone || ''),
    status: String(row.status || 'pending'),
    adminRead: Boolean(row.admin_read),
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
    notifiedAt: row.notified_at ? new Date(String(row.notified_at)).toISOString() : null,
  };
}

function mapDbUserNotif(row: Record<string, unknown>): UserNotification {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    customerEmail: String(row.customer_email || ''),
    customerPhone: String(row.customer_phone || ''),
    productId: String(row.product_id || ''),
    productSlug: String(row.product_slug || ''),
    productName: String(row.product_name || ''),
    productImage: String(row.product_image || ''),
    title: String(row.title || 'Back in Stock!'),
    message: String(row.message || ''),
    isRead: Boolean(row.is_read),
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
}

function normalizePhone(phone: string): string {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

/** Create or deduplicate a customer "Notify Me When Available" request. */
export async function createStockNotifyRequest(input: {
  productId: string;
  variantId?: string;
  productName: string;
  productImage?: string;
  userId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
}): Promise<{ request: StockNotifyRequest; alreadyRequested: boolean }> {
  const productId = String(input.productId || '').trim();
  const variantId = String(input.variantId || '').trim();
  const productName = String(input.productName || '').trim() || 'Product';
  const productImage = String(input.productImage || '').trim();
  const userId = String(input.userId || '').trim();
  const customerName = String(input.customerName || '').trim() || 'Customer';
  const customerEmail = String(input.customerEmail || '').trim().toLowerCase();
  const customerPhone = String(input.customerPhone || '').trim();
  const normPhone = normalizePhone(customerPhone);
  const now = new Date().toISOString();

  try {
    const supabase = getServiceSupabase();

    // Check existing pending requests for this product
    const { data: existingList, error: fetchErr } = await supabase
      .from('stock_notify_requests')
      .select('*')
      .eq('product_id', productId)
      .eq('status', 'pending');

    if (fetchErr) {
      if (isMissingTableError(fetchErr.message)) {
        throw new Error('TABLE_MISSING');
      }
      throw new Error(fetchErr.message);
    }

    const match = (existingList || []).find((r) => {
      if (variantId && String(r.variant_id || '') !== variantId) return false;
      if (userId && String(r.user_id || '') === userId) return true;
      if (customerEmail && String(r.customer_email || '').toLowerCase() === customerEmail) return true;
      if (normPhone && normalizePhone(String(r.customer_phone || '')) === normPhone) return true;
      return false;
    });

    if (match) {
      return { request: mapDbRequest(match as Record<string, unknown>), alreadyRequested: true };
    }

    const { data: inserted, error: insertErr } = await supabase
      .from('stock_notify_requests')
      .insert([
        {
          product_id: productId,
          variant_id: variantId,
          product_name: productName,
          product_image: productImage,
          user_id: userId,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          status: 'pending',
          admin_read: false,
          created_at: now,
        },
      ])
      .select('*')
      .single();

    if (insertErr) {
      if (isMissingTableError(insertErr.message)) {
        throw new Error('TABLE_MISSING');
      }
      throw new Error(insertErr.message);
    }

    return {
      request: mapDbRequest(inserted as Record<string, unknown>),
      alreadyRequested: false,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg !== 'TABLE_MISSING' && !isMissingTableError(msg)) {
      throw err;
    }
  }

  // Fallback to local JSON if SQL migration hasn't been executed yet
  const local = readJsonArray<StockNotifyRequest>(REQUESTS_FILE);
  const existingLocal = local.find((r) => {
    if (r.productId !== productId || r.status !== 'pending') return false;
    if (variantId && r.variantId !== variantId) return false;
    if (userId && r.userId === userId) return true;
    if (customerEmail && r.customerEmail.toLowerCase() === customerEmail) return true;
    if (normPhone && normalizePhone(r.customerPhone) === normPhone) return true;
    return false;
  });

  if (existingLocal) {
    return { request: existingLocal, alreadyRequested: true };
  }

  const newReq: StockNotifyRequest = {
    id: crypto.randomUUID(),
    productId,
    variantId,
    productName,
    productImage,
    userId,
    customerName,
    customerEmail,
    customerPhone,
    status: 'pending',
    adminRead: false,
    createdAt: now,
    notifiedAt: null,
  };
  local.unshift(newReq);
  writeJsonArray(REQUESTS_FILE, local);
  return { request: newReq, alreadyRequested: false };
}

/** Fetch restock alerts for the Admin top-bar notification bell. */
export async function getAdminStockNotifications(): Promise<{
  requests: StockNotifyRequest[];
  unreadCount: number;
  pendingCount: number;
}> {
  let requests: StockNotifyRequest[] = [];
  let usedLocal = false;

  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('stock_notify_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!error && Array.isArray(data)) {
      requests = data.map((r) => mapDbRequest(r as Record<string, unknown>));
    } else if (error && isMissingTableError(error.message)) {
      usedLocal = true;
    }
  } catch {
    usedLocal = true;
  }

  if (usedLocal) {
    requests = readJsonArray<StockNotifyRequest>(REQUESTS_FILE);
  }

  // Enrich with live stock from products table
  try {
    const productIds = Array.from(new Set(requests.map((r) => r.productId).filter(Boolean)));
    if (productIds.length > 0) {
      const supabase = getServiceSupabase();
      const { data: prodRows } = await supabase
        .from('products')
        .select('id, stock')
        .in('id', productIds);
      const stockMap = new Map<string, number>();
      for (const p of prodRows || []) {
        stockMap.set(String(p.id), Number(p.stock) || 0);
      }
      requests = requests.map((r) => ({
        ...r,
        currentStock: stockMap.get(r.productId) ?? 0,
      }));
    }
  } catch {}

  const unreadCount = requests.filter((r) => !r.adminRead && r.status === 'pending').length;
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return { requests, unreadCount, pendingCount };
}

/** Fetch notifications and pending product IDs for a logged-in customer. */
export async function getUserStockNotifications(user: {
  userId?: string;
  email?: string;
  phone?: string;
}): Promise<{
  notifications: UserNotification[];
  unreadCount: number;
  pendingProductIds: string[];
}> {
  const userId = String(user.userId || '').trim();
  const email = String(user.email || '').trim().toLowerCase();
  const normPhone = normalizePhone(user.phone || '');

  if (!userId && !email && !normPhone) {
    return { notifications: [], unreadCount: 0, pendingProductIds: [] };
  }

  let notifications: UserNotification[] = [];
  let pendingRequests: StockNotifyRequest[] = [];
  let usedLocal = false;

  try {
    const supabase = getServiceSupabase();
    const { data: notifData, error: notifErr } = await supabase
      .from('user_notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (notifErr && isMissingTableError(notifErr.message)) {
      usedLocal = true;
    } else if (!notifErr && Array.isArray(notifData)) {
      notifications = notifData
        .map((r) => mapDbUserNotif(r as Record<string, unknown>))
        .filter((n) => {
          if (userId && n.userId === userId) return true;
          if (email && n.customerEmail.toLowerCase() === email) return true;
          if (normPhone && normalizePhone(n.customerPhone) === normPhone) return true;
          return false;
        });
    }

    if (!usedLocal) {
      const { data: reqData, error: reqErr } = await supabase
        .from('stock_notify_requests')
        .select('*')
        .eq('status', 'pending');
      if (!reqErr && Array.isArray(reqData)) {
        pendingRequests = reqData
          .map((r) => mapDbRequest(r as Record<string, unknown>))
          .filter((r) => {
            if (userId && r.userId === userId) return true;
            if (email && r.customerEmail.toLowerCase() === email) return true;
            if (normPhone && normalizePhone(r.customerPhone) === normPhone) return true;
            return false;
          });
      }
    }
  } catch {
    usedLocal = true;
  }

  if (usedLocal) {
    notifications = readJsonArray<UserNotification>(USER_NOTIFS_FILE).filter((n) => {
      if (userId && n.userId === userId) return true;
      if (email && n.customerEmail.toLowerCase() === email) return true;
      if (normPhone && normalizePhone(n.customerPhone) === normPhone) return true;
      return false;
    });

    pendingRequests = readJsonArray<StockNotifyRequest>(REQUESTS_FILE).filter((r) => {
      if (r.status !== 'pending') return false;
      if (userId && r.userId === userId) return true;
      if (email && r.customerEmail.toLowerCase() === email) return true;
      if (normPhone && normalizePhone(r.customerPhone) === normPhone) return true;
      return false;
    });
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const pendingProductIds = Array.from(new Set(pendingRequests.map((r) => r.productId)));

  return { notifications, unreadCount, pendingProductIds };
}

export async function markAdminNotificationsRead(id?: string): Promise<void> {
  try {
    const supabase = getServiceSupabase();
    let query = supabase.from('stock_notify_requests').update({ admin_read: true });
    query = id ? query.eq('id', id) : query.eq('admin_read', false);
    const { error } = await query;
    if (!error) return;
    if (!isMissingTableError(error.message)) return;
  } catch {}

  const local = readJsonArray<StockNotifyRequest>(REQUESTS_FILE);
  const updated = local.map((r) => (!id || r.id === id ? { ...r, adminRead: true } : r));
  writeJsonArray(REQUESTS_FILE, updated);
}

export async function markUserNotificationsRead(
  user: { userId?: string; email?: string; phone?: string },
  id?: string
): Promise<void> {
  const userId = String(user.userId || '').trim();
  const email = String(user.email || '').trim().toLowerCase();
  const normPhone = normalizePhone(user.phone || '');
  if (!userId && !email && !normPhone) return;

  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('user_notifications')
      .select('id, user_id, customer_email, customer_phone, is_read')
      .eq('is_read', false);

    if (!error && Array.isArray(data)) {
      const targetIds = data
        .filter((row) => {
          if (id && String(row.id) !== id) return false;
          if (userId && String(row.user_id || '') === userId) return true;
          if (email && String(row.customer_email || '').toLowerCase() === email) return true;
          if (normPhone && normalizePhone(String(row.customer_phone || '')) === normPhone) return true;
          return false;
        })
        .map((row) => String(row.id));

      if (targetIds.length > 0) {
        await supabase.from('user_notifications').update({ is_read: true }).in('id', targetIds);
      }
      return;
    }
    if (error && !isMissingTableError(error.message)) return;
  } catch {}

  const local = readJsonArray<UserNotification>(USER_NOTIFS_FILE);
  const updated = local.map((n) => {
    if (id && n.id !== id) return n;
    const belongs =
      (userId && n.userId === userId) ||
      (email && n.customerEmail.toLowerCase() === email) ||
      (normPhone && normalizePhone(n.customerPhone) === normPhone);
    return belongs ? { ...n, isRead: true } : n;
  });
  writeJsonArray(USER_NOTIFS_FILE, updated);
}

/**
 * Called automatically whenever product or variant stock becomes > 0.
 * Finds all waiting customers in stock_notify_requests, sends them a "Back in Stock!"
 * user_notifications record, and marks their request as 'notified'.
 */
export async function triggerRestockNotifications(params: {
  productId: string;
  variantId?: string;
  newStock: number;
  productName?: string;
  productImage?: string;
}): Promise<{ notifiedCount: number }> {
  const { productId, variantId, newStock } = params;
  if (!productId || !Number.isFinite(newStock) || newStock <= 0) {
    return { notifiedCount: 0 };
  }

  const now = new Date().toISOString();

  // Resolve latest product name & image if not provided
  let resolvedName = params.productName || '';
  let resolvedImage = params.productImage || '';
  try {
    if (!resolvedName || !resolvedImage) {
      const supabase = getServiceSupabase();
      const { data: prod } = await supabase
        .from('products')
        .select('name, image')
        .eq('id', productId)
        .maybeSingle();
      if (prod) {
        resolvedName = resolvedName || String(prod.name || '');
        resolvedImage = resolvedImage || String(prod.image || '');
      }
    }
  } catch {}

  let usedLocal = false;
  try {
    const supabase = getServiceSupabase();
    const { data: pendingRows, error: fetchErr } = await supabase
      .from('stock_notify_requests')
      .select('*')
      .eq('product_id', productId)
      .eq('status', 'pending');

    if (fetchErr) {
      if (isMissingTableError(fetchErr.message)) {
        usedLocal = true;
      } else {
        throw new Error(fetchErr.message);
      }
    } else if (Array.isArray(pendingRows) && pendingRows.length > 0) {
      const matching = pendingRows.filter((row) => {
        const rowVar = String(row.variant_id || '').trim();
        if (!variantId) return true;
        return rowVar === '' || rowVar === variantId;
      });

      if (matching.length === 0) return { notifiedCount: 0 };

      const notifInserts = matching.map((row) => {
        const pName = resolvedName || String(row.product_name || 'Product');
        const pImage = resolvedImage || String(row.product_image || '');
        const pSlug = getProductPath({ id: productId, name: pName });
        return {
          user_id: String(row.user_id || ''),
          customer_email: String(row.customer_email || ''),
          customer_phone: String(row.customer_phone || ''),
          product_id: productId,
          product_slug: pSlug,
          product_name: pName,
          product_image: pImage,
          title: 'Back in Stock!',
          message: `${pName} is now available (${newStock} in stock). Order before it sells out again!`,
          is_read: false,
          created_at: now,
        };
      });

      const { error: insErr } = await supabase.from('user_notifications').insert(notifInserts);
      if (insErr && isMissingTableError(insErr.message)) {
        usedLocal = true;
      } else if (!insErr) {
        const ids = matching.map((r) => String(r.id));
        await supabase
          .from('stock_notify_requests')
          .update({ status: 'notified', admin_read: true, notified_at: now })
          .in('id', ids);
        return { notifiedCount: matching.length };
      }
    } else {
      return { notifiedCount: 0 };
    }
  } catch (err) {
    console.warn('[triggerRestockNotifications] DB warning:', err);
  }

  if (usedLocal) {
    const requests = readJsonArray<StockNotifyRequest>(REQUESTS_FILE);
    const matching = requests.filter((r) => {
      if (r.productId !== productId || r.status !== 'pending') return false;
      if (!variantId) return true;
      return r.variantId === '' || r.variantId === variantId;
    });

    if (matching.length === 0) return { notifiedCount: 0 };

    const notifs = readJsonArray<UserNotification>(USER_NOTIFS_FILE);
    for (const r of matching) {
      const pName = resolvedName || r.productName || 'Product';
      const pImage = resolvedImage || r.productImage || '';
      notifs.unshift({
        id: crypto.randomUUID(),
        userId: r.userId,
        customerEmail: r.customerEmail,
        customerPhone: r.customerPhone,
        productId,
        productSlug: getProductPath({ id: productId, name: pName }),
        productName: pName,
        productImage: pImage,
        title: 'Back in Stock!',
        message: `${pName} is now available (${newStock} in stock). Order before it sells out again!`,
        isRead: false,
        createdAt: now,
      });
    }
    writeJsonArray(USER_NOTIFS_FILE, notifs);

    const matchedIds = new Set(matching.map((m) => m.id));
    const updatedReqs = requests.map((r) =>
      matchedIds.has(r.id) ? { ...r, status: 'notified', adminRead: true, notifiedAt: now } : r
    );
    writeJsonArray(REQUESTS_FILE, updatedReqs);
    return { notifiedCount: matching.length };
  }

  return { notifiedCount: 0 };
}
