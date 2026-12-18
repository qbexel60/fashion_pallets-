import { NextRequest, NextResponse } from 'next/server';
import { changeAdminPassword, failedAttemptDelay, getAdminSession, startAdminSession } from '@/lib/auth';
import { newPasswordProblem } from '@/lib/password';

// Changes the logged-in admin's password. Every other session ends; this device gets a new one.
export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const { currentPassword, newPassword } = (body ?? {}) as { currentPassword?: unknown; newPassword?: unknown };
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword) {
    return NextResponse.json({ error: 'Enter your current password and a new one.' }, { status: 400 });
  }
  const problem = newPasswordProblem(newPassword);
  if (problem) {
    return NextResponse.json({ error: problem }, { status: 400 });
  }
  if (newPassword === currentPassword) {
    return NextResponse.json({ error: 'The new password must be different from the current one.' }, { status: 400 });
  }

  try {
    const user = await changeAdminPassword(session.id, currentPassword, newPassword);
    if (!user) {
      await failedAttemptDelay();
      return NextResponse.json({ error: 'Your current password is not right.' }, { status: 400 });
    }

    await startAdminSession(user);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ error: 'Could not change the password. Please try again.' }, { status: 500 });
  }
}
