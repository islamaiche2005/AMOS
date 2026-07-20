import React from 'react';
import { PageContainer } from '@/components/dashboard/PageContainer';
import { ContentLayout } from '@/components/dashboard/ContentLayout';
import { SectionHeader } from '@/components/dashboard/SectionHeader';
import { EmptyState } from '@/components/dashboard/StateComponents';

export default function MarketingPage() {
  return (
    <PageContainer>
      <ContentLayout>
        <SectionHeader title="Marketing" />
        <EmptyState 
          title="Coming Soon" 
          description="This section is currently under construction."
        />
      </ContentLayout>
    </PageContainer>
  );
}
