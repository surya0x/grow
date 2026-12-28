import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import tools from "../admin-tools.module.css";
import { currentMonth, monthLabel, shiftMonth } from "../jadwal/dates";

/** Money already moved, so there is nothing to see after the current month. */
export function MonthNav({ month, path }: { month: string; path: string }) {
  const current = currentMonth();
  return <nav className={tools.actions} aria-label="Pilih bulan">
    <Link className="button secondary" href={`${path}?bulan=${shiftMonth(month, -1)}`} aria-label={monthLabel(shiftMonth(month, -1))}><ArrowLeft size={16} /></Link>
    <strong>{monthLabel(month)}</strong>
    {month < current && <>
      <Link className="button secondary" href={`${path}?bulan=${shiftMonth(month, 1)}`} aria-label={monthLabel(shiftMonth(month, 1))}><ArrowRight size={16} /></Link>
      <Link className="button secondary" href={path}>Bulan ini</Link>
    </>}
  </nav>;
}
