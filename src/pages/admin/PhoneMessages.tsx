import { AdminLayout } from '@/components/admin/AdminLayout';
import { PhoneMessagesBoard } from '@/components/phone-messages/PhoneMessagesBoard';
import { NoIndex } from '@/components/seo/NoIndex';
export default function PhoneMessages() { return <AdminLayout title="Phone Messages"><NoIndex /><PhoneMessagesBoard management /></AdminLayout>; }
