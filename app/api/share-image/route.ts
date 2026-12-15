import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_IMAGE_HOSTS = new Set([
  'ik.imagekit.io',
  'images.unsplash.com',
]);

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url')?.trim();
  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  try {
    let targetUrl: URL;
    if (rawUrl.startsWith('/')) {
      targetUrl = new URL(rawUrl, req.nextUrl.origin);
    } else {
      targetUrl = new URL(rawUrl);
      if (!['http:', 'https:'].includes(targetUrl.protocol)) {
        return NextResponse.json({ error: 'Invalid protocol' }, { status: 400 });
      }
      const isSameOrigin = targetUrl.origin === req.nextUrl.origin;
      if (!isSameOrigin && !ALLOWED_IMAGE_HOSTS.has(targetUrl.hostname.toLowerCase())) {
        return NextResponse.json({ error: 'Host not permitted for share proxy' }, { status: 403 });
      }
    }

    const upstream = await fetch(targetUrl.toString(), {
      cache: 'force-cache',
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: 'Upstream image fetch failed' }, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Upstream resource is not an image' }, { status: 400 });
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (err) {
    console.error('[GET /api/share-image]', err);
    return NextResponse.json({ error: 'Failed to proxy product image' }, { status: 500 });
  }
}
