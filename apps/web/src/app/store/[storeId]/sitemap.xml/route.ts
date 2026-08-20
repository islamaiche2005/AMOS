import { NextRequest, NextResponse } from 'next/server';

const escapeXml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

export async function GET(request: NextRequest, { params }: { params: { storeId: string } }) {
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  const response = await fetch(`${apiBase}/public/storefront/${encodeURIComponent(params.storeId)}/sitemap`, { cache: 'no-store' });
  if (!response.ok) return new NextResponse('Not found', { status: 404 });
  const payload = await response.json();
  const data = payload?.data ?? payload;
  const origin = request.nextUrl.origin;
  const root = `${origin}/store/${encodeURIComponent(params.storeId)}`;
  const urls = [
    `<url><loc>${escapeXml(root)}</loc></url>`,
    ...(data.products || []).map((product: { slug: string; updatedAt: string }) =>
      `<url><loc>${escapeXml(`${root}/products/${encodeURIComponent(product.slug)}`)}</loc><lastmod>${escapeXml(new Date(product.updatedAt).toISOString())}</lastmod></url>`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`;
  return new NextResponse(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
