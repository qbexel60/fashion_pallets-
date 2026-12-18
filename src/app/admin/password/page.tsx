import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth';
import ChangePasswordForm from './ChangePasswordForm';

export default async function ChangePasswordPage() {
  const session = await getAdminSession();

  if (!session) {
    redirect('/admin/login');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-md mx-auto">
          <Link href="/admin/dashboard" className="text-sm text-gray-300 underline underline-offset-4">
            Back to Dashboard
          </Link>
          <div className="mt-4 bg-white/10 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-white/20">
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">Change Password</h1>
            <p className="text-gray-300 text-sm sm:text-base mb-6">
              Use at least 10 characters. Every other device that is logged in will be logged out.
            </p>
            <ChangePasswordForm />
          </div>
        </div>
      </div>
    </div>
  );
}
