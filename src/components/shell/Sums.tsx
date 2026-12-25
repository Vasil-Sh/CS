import { Fragment } from "react";
import { money, settled } from "@/components/journal/v4/journalV4Model";
import type { Bet } from "@/types/betting";
import { sumsOf } from "./account";

const tone = (n: number) => (n > 0 ? "is-g" : n < 0 ? "is-r" : "");

/** The profit of the records in their own currency; both $ and ₴ when the
 *  records are in both. */
export function Sums({
  bets,
  className = "",
}: {
  bets: Bet[];
  className?: string;
}) {
  // nothing settled yet: a plain 0, there is no currency to name
  if (!bets.some(settled)) return <b className={className || undefined}>0</b>;
  const sums = sumsOf(bets);
  if (sums.length === 1)
    return (
      <b className={`${className} ${tone(sums[0].sum)}`.trim()}>
        {money(sums[0].sum, sums[0].cur, true)}
      </b>
    );
  return (
    <b className={className || undefined}>
      {sums.map((x, i) => (
        <Fragment key={x.cur}>
          {i > 0 && <i className="mq-dot"> · </i>}
          <span className={tone(x.sum)}>{money(x.sum, x.cur, true)}</span>
        </Fragment>
      ))}
    </b>
  );
}
