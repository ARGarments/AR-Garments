import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/adminSession';
import { resolveDispatchRouting } from '@/lib/deliveryPartners';
import { fetchLiveDeliveryZones, fetchLiveDeliveryPartners } from '@/lib/zoneSync';

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { pincode } = body;

    if (!pincode || typeof pincode !== 'string') {
      return NextResponse.json({ success: false, error: 'Pincode is required' }, { status: 400 });
    }

    const [zones, partners] = await Promise.all([
      fetchLiveDeliveryZones(),
      fetchLiveDeliveryPartners(),
    ]);

    const decision = resolveDispatchRouting(pincode, zones, partners);

    return NextResponse.json({
      success: true,
      pincode,
      decision,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Error testing dispatch routing' },
      { status: 500 }
    );
  }
}
