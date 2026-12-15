import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase';
import { isAdminRequest } from '@/lib/adminSession';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const LOCAL_FILE = path.join(process.cwd(), 'data', 'manufacturers.json');
const VALID_STATUSES = new Set(['pending', 'reviewed', 'approved', 'rejected']);

export interface ManufacturerRecord {
  id: string;
  userId: string;
  companyName: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  productsToSell: string;
  gstNumber: string;
  minOrderQty: string;
  status: string;
  adminNote: string;
  createdAt: string;
}

function readLocalManufacturers(): ManufacturerRecord[] {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

function writeLocalManufacturers(list: ManufacturerRecord[]) {
  try {
    const dir = path.dirname(LOCAL_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch {}
}

function mapDbRow(row: Record<string, unknown>): ManufacturerRecord {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    companyName: String(row.company_name || ''),
    ownerName: String(row.owner_name || ''),
    phone: String(row.phone || ''),
    email: String(row.email || ''),
    address: String(row.address || ''),
    city: String(row.city || ''),
    state: String(row.state || ''),
    pincode: String(row.pincode || ''),
    productsToSell: String(row.products_to_sell || ''),
    gstNumber: String(row.gst_number || ''),
    minOrderQty: String(row.min_order_qty || ''),
    status: String(row.status || 'pending'),
    adminNote: String(row.admin_note || ''),
    createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
  };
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

// GET /api/manufacturers — Admin fetches all manufacturer registrations
export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('manufacturers')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return NextResponse.json(
        {
          manufacturers: data.map((r) => mapDbRow(r as Record<string, unknown>)),
          source: 'supabase',
          needsSqlSetup: false,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (error && isMissingTableError(error.message)) {
      const local = readLocalManufacturers();
      return NextResponse.json(
        {
          manufacturers: local,
          source: 'local',
          needsSqlSetup: true,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    throw new Error(error?.message || 'Database query failed');
  } catch (err: unknown) {
    console.error('[GET /api/manufacturers] Error:', err);
    return NextResponse.json({ error: 'Failed to load manufacturer applications' }, { status: 500 });
  }
}

// POST /api/manufacturers — Submit a manufacturer / supplier application
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));

    const companyName = String(body.companyName || '').trim();
    const ownerName = String(body.ownerName || '').trim();
    const phone = String(body.phone || '').replace(/\s+/g, ' ').trim();
    const email = String(body.email || '').trim();
    const address = String(body.address || '').trim();
    const city = String(body.city || '').trim();
    const state = String(body.state || '').trim();
    const pincode = String(body.pincode || '').replace(/\D/g, '').trim();
    const productsToSell = String(body.productsToSell || '').trim();
    const gstNumber = String(body.gstNumber || '').trim().toUpperCase();
    const minOrderQty = String(body.minOrderQty || '').trim();
    const userId = String(body.userId || '').trim();

    if (!companyName || !ownerName || !phone || !address || !city || !pincode || !productsToSell) {
      return NextResponse.json(
        { error: 'Please fill in all required company, owner, contact, address, and product details.' },
        { status: 400 }
      );
    }

    if (phone.replace(/\D/g, '').length < 10) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit phone number.' },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(pincode)) {
      return NextResponse.json(
        { error: 'Please enter a valid 6-digit pincode.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    try {
      const supabase = getServiceSupabase();
      const { data, error } = await supabase
        .from('manufacturers')
        .insert([
          {
            user_id: userId,
            company_name: companyName,
            owner_name: ownerName,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            products_to_sell: productsToSell,
            gst_number: gstNumber,
            min_order_qty: minOrderQty,
            status: 'pending',
            admin_note: '',
            created_at: now,
          },
        ])
        .select('*')
        .single();

      if (!error && data) {
        return NextResponse.json(
          {
            success: true,
            manufacturer: mapDbRow(data as Record<string, unknown>),
            source: 'supabase',
          },
          { status: 201 }
        );
      }

      if (error && !isMissingTableError(error.message)) {
        throw new Error(error.message);
      }
    } catch (dbErr) {
      const msg = dbErr instanceof Error ? dbErr.message : '';
      if (msg && !isMissingTableError(msg)) {
        throw dbErr;
      }
    }

    // Fallback when manufacturers table hasn't been created in Supabase yet
    const localRecord: ManufacturerRecord = {
      id: crypto.randomUUID(),
      userId,
      companyName,
      ownerName,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      productsToSell,
      gstNumber,
      minOrderQty,
      status: 'pending',
      adminNote: '',
      createdAt: now,
    };

    const existing = readLocalManufacturers();
    existing.unshift(localRecord);
    writeLocalManufacturers(existing);

    return NextResponse.json(
      {
        success: true,
        manufacturer: localRecord,
        source: 'local',
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('[POST /api/manufacturers] Error:', err);
    return NextResponse.json(
      { error: 'Failed to submit manufacturer details. Please try again.' },
      { status: 500 }
    );
  }
}

// PATCH /api/manufacturers — Admin updates manufacturer application status/notes
export async function PATCH(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const id = String(body.id || '').trim();
    const status = String(body.status || '').trim().toLowerCase();
    const adminNote = body.adminNote !== undefined ? String(body.adminNote).trim() : undefined;

    if (!id) {
      return NextResponse.json({ error: 'Manufacturer ID is required.' }, { status: 400 });
    }

    if (status && !VALID_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (status) patch.status = status;
    if (adminNote !== undefined) patch.admin_note = adminNote;

    const supabase = getServiceSupabase();
    const { data, error } = await supabase
      .from('manufacturers')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (!error && data) {
      return NextResponse.json({
        success: true,
        manufacturer: mapDbRow(data as Record<string, unknown>),
      });
    }

    if (error && isMissingTableError(error.message)) {
      const local = readLocalManufacturers();
      const idx = local.findIndex((m) => m.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
      }
      if (status) local[idx].status = status;
      if (adminNote !== undefined) local[idx].adminNote = adminNote;
      writeLocalManufacturers(local);
      return NextResponse.json({ success: true, manufacturer: local[idx] });
    }

    throw new Error(error?.message || 'Failed to update status');
  } catch (err: unknown) {
    console.error('[PATCH /api/manufacturers] Error:', err);
    return NextResponse.json({ error: 'Failed to update manufacturer status' }, { status: 500 });
  }
}
