import Link from 'next/link';
import { getAdminSession } from '@/lib/auth';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();

  return (
    <>
      {session?.usesOldPassword && (
        <div role="alert" className="bg-red-700 px-4 py-3 text-center text-sm text-white sm:text-base">
          This account still uses the old setup password, which anyone can read on GitHub.{' '}
          <Link href="/admin/password" className="font-semibold underline underline-offset-4">
            Change it now
          </Link>
        </div>
      )}
      {children}
    </>
  );
}
