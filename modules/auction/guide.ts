/** What the boards tell a player to do next: plain text from what the player can already see, tested without a browser. */

/**
 * A signing table's two lines on the quay (R1 to R4): who is signed, and what starts the match.
 * With 2 or 3 signed the house fills the table (R3), so nobody waits for a fourth player who is not needed.
 */
export function tableLines(
  t: { readonly table: string; readonly signed: readonly string[]; readonly full: boolean },
  at: { readonly startsIn: number | null; readonly fillsIn: number | null; readonly me: string | undefined },
): readonly [who: string, when: string] {
  const n = t.signed.length;
  const mine = at.me !== undefined && t.signed.includes(at.me);
  const who =
    n === 0 ? `Stand on ${t.table === 'A' ? 'a blue' : 'an orange'} pad to sign.` : t.signed.map((s) => (s === at.me ? `${s} (you)` : s)).join(', ');
  if (t.full) return [who, 'The hall is full: next table in a moment.'];
  if (at.startsIn !== null) return [who, `Match starts in ${at.startsIn} s${mine ? ': stay on your pad' : ''}`];
  if (at.fillsIn !== null) return [who, `Starts at 4. The house fills the seats in ${at.fillsIn} s.`];
  if (n === 1) return [who, 'One more player is enough: the house fills the rest.'];
  return [who, 'Starts with 4, or with 2 and the house.'];
}
