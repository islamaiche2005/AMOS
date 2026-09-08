import { ProductForm } from '@/components/products/ProductForm';

export default function ProductPage({ params }: { params: { id: string } }) {
  return <ProductForm productId={params.id} />;
}
