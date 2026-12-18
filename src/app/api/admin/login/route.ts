import { NextRequest, NextResponse } from 'next/server';
import { failedAttemptDelay, startAdminSession, verifyAdminCredentials } from '@/lib/auth';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const { name, password } = (body ?? {}) as { name?: unknown; password?: unknown };
  if (typeof name !== 'string' || typeof password !== 'string' || !name.trim() || !password) {
    return NextResponse.json({ error: 'Name and password are required' }, { status: 400 });
  }
  if (name.length > 200 || password.length > 200) {
    return NextResponse.json({ error: 'Wrong username or password' }, { status: 401 });
  }

  try {
    const user = await verifyAdminCredentials(name.trim(), password);
    if (!user) {
      await failedAttemptDelay();
      return NextResponse.json({ error: 'Wrong username or password' }, { status: 401 });
    }

    await startAdminSession(user);
    return NextResponse.json({ success: true, user: { id: user.id, name: user.name } });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Could not log in right now. Please try again.' }, { status: 500 });
  }
}
