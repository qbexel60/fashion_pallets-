'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const inputClass =
  'w-full px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white text-base placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500';

export default function ChangePasswordForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setDone(false);

    if (newPassword.length < 10) {
      setError('Use at least 10 characters.');
      return;
    }
    if (newPassword !== repeatPassword) {
      setError('The two new passwords are not the same.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        setDone(true);
        setCurrentPassword('');
        setNewPassword('');
        setRepeatPassword('');
        router.refresh();
      } else if (response.status === 401) {
        router.push('/admin/login');
      } else {
        setError(data.error || 'Could not change the password. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="current-password" className="block text-sm font-medium text-gray-300 mb-2">
          Current password
        </label>
        <input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="new-password" className="block text-sm font-medium text-gray-300 mb-2">
          New password
        </label>
        <input
          id="new-password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={200}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="repeat-password" className="block text-sm font-medium text-gray-300 mb-2">
          New password again
        </label>
        <input
          id="repeat-password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={200}
          value={repeatPassword}
          onChange={(e) => setRepeatPassword(e.target.value)}
          required
          className={inputClass}
        />
      </div>

      {error && (
        <div role="alert" className="bg-red-500/20 border border-red-500 text-red-200 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
      {done && (
        <div
          role="status"
          className="bg-green-500/20 border border-green-500 text-green-200 px-4 py-3 rounded-lg text-sm"
        >
          Password changed. Other devices are logged out.
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold py-3 rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving ? 'Saving...' : 'Change Password'}
      </button>
    </form>
  );
}
