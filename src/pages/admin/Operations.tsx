import { AdminLayout } from '@/components/admin/AdminLayout';
import { OperationsBoard } from '@/components/operations/OperationsBoard';
import { NoIndex } from '@/components/seo/NoIndex';
export default function Operations(){return <AdminLayout title="Duties & Operations"><NoIndex/><OperationsBoard management/></AdminLayout>;}
