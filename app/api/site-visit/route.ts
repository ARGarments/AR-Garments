import { NextRequest, NextResponse } from 'next/server';
import { handleGetVisitors, handlePostVisit } from '@/lib/visitorAnalytics';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleGetVisitors(request);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handlePostVisit(request);
}
