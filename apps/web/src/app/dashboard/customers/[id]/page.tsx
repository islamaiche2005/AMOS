import { CustomerOperations } from '../../../../components/operations/CustomerOperations';

export const metadata = {
  title: 'Customer Details | AMOS',
};

export default function CustomerDetailsPage({
  params,
}: {
  params: { id: string };
}) {
  return <CustomerOperations initialCustomerId={params.id} />;
}
