/**
 * Key numbers of a monster in large print: a small label over a 32 px number. Used by Zargon's card
 * and the monster note. In normal print the same numbers stay one line of text.
 */
export function StatGrid({
  items,
}: {
  items: readonly { label: string; value: string | number }[];
}) {
  return (
    <dl className="statgrid" data-testid="statgrid">
      {items.map((i) => (
        <div key={i.label}>
          <dt>{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
