import React from 'react';
import { PageContainer } from '@/components/dashboard/PageContainer';
import { ContentLayout } from '@/components/dashboard/ContentLayout';
import { SectionHeader } from '@/components/dashboard/SectionHeader';
import { ShippingCompaniesTable } from '@/components/shipping/ShippingCompaniesTable';

export const metadata = {
  title: 'Shipping Companies | AMOS',
};

export default function ShippingPage() {
  return (
    <PageContainer>
      <ContentLayout>
        <SectionHeader title="Shipping Companies" />
        <ShippingCompaniesTable />
      </ContentLayout>
    </PageContainer>
  );
}
