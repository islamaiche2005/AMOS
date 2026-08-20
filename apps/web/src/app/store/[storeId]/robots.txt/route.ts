import { NextRequest, NextResponse } from 'next/server';

export function GET(request: NextRequest, { params }: { params: { storeId: string } }) {
  const pathRoot = `/store/${encodeURIComponent(params.storeId)}`;
  const absoluteRoot = `${request.nextUrl.origin}${pathRoot}`;
  return new NextResponse(`User-agent: *\nAllow: ${pathRoot}\nDisallow: ${pathRoot}/cart\nDisallow: ${pathRoot}/checkout\nDisallow: ${pathRoot}/success\nSitemap: ${absoluteRoot}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
