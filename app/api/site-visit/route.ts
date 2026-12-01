import { NextRequest, NextResponse } from 'next/server';
import { handleGetVisitors, handlePostVisit } from '@/lib/visitorAnalytics';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(): Promise<NextResponse> {
  return handleGetVisitors();
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handlePostVisit(request);
}
