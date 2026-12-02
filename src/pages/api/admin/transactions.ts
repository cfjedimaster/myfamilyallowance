import type { APIRoute } from 'astro';
import { db } from '../../../../db';
import { transactions } from '../../../../db/schema';
import { requireParentUser } from '../../../lib/auth';
import { getOwnedKid } from '../../../lib/data';
import { formatMoney, parseMoneyInput } from '../../../lib/money';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const user = await requireParentUser(cookies);
  if (!user) {
    return redirect('/auth/google');
  }

  const form = await request.formData();
  const kidId = String(form.get('kidId') || '');
  const rawAmount = parseMoneyInput(String(form.get('amount') || ''));
  const action = String(form.get('action') || '');
  const memoRaw = String(form.get('memo') || '').trim();
  const memo = memoRaw ? memoRaw.slice(0, 200) : null;

  if (!kidId) {
    return redirect('/admin?error=' + encodeURIComponent('Missing kid.'));
  }

  const owned = await getOwnedKid(user.id, kidId);
  if (!owned) {
    return new Response('Forbidden', { status: 403 });
  }

  if (action !== 'add' && action !== 'deduct') {
    return redirect('/admin?error=' + encodeURIComponent('Choose Add or Deduct.'));
  }

  if (rawAmount === null || rawAmount <= 0) {
    return redirect(
      '/admin?error=' + encodeURIComponent('Enter an amount greater than $0.00.'),
    );
  }

  const amount = action === 'deduct' ? -rawAmount : rawAmount;

  await db.insert(transactions).values({
    kidId,
    amountCents: amount,
    memo,
    fromAllowance: false,
  });

  const message =
    action === 'deduct'
      ? `Deducted ${formatMoney(rawAmount)} from ${owned.name}.`
      : `Added ${formatMoney(rawAmount)} to ${owned.name}.`;

  return redirect('/admin?ok=' + encodeURIComponent(message));
};
