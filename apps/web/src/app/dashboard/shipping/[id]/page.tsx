'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageContainer } from '@/components/dashboard/PageContainer';
import { ContentLayout } from '@/components/dashboard/ContentLayout';
import { SectionHeader } from '@/components/dashboard/SectionHeader';
import { WilayaPricesTable } from '@/components/shipping/WilayaPricesTable';
import { shippingApi } from '@/lib/api/shipping';
import { ShippingCompany } from '@/types/shipping';

export default function ShippingCompanyDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const companyId = id as string;

  const [company, setCompany] = useState<ShippingCompany | null>(null);

  useEffect(() => {
    shippingApi.getCompany(companyId)
      .then(setCompany)
      .catch((err) => {
        console.error(err);
        router.push('/dashboard/shipping');
      });
  }, [companyId, router]);

  if (!company) {
    return (
      <PageContainer>
        <ContentLayout>
          <div>Loading...</div>
        </ContentLayout>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <ContentLayout>
        <div className="flex items-center gap-4 mb-6">
          <button 
            onClick={() => router.push('/dashboard/shipping')}
            className="text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            &larr; Back to Companies
          </button>
        </div>
        
        <SectionHeader 
          title={`Configure ${company.displayName}`} 
          description="Manage Wilaya shipping prices and settings for this company."
        />

        <div className="mt-6">
          <WilayaPricesTable companyId={companyId} />
        </div>
      </ContentLayout>
    </PageContainer>
  );
}
