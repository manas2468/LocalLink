import { redirect } from 'next/navigation';

/**
 * Standalone Platform Admin entry point (/admin) -> /admin/approvals.
 */
export default function AdminRootPage() {
  redirect('/admin/approvals');
}
