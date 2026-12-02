import React from "react";
import { Link } from "react-router-dom";
import { X, ArrowRight, Layers } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

const fmt = (n) => `$${Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;
const numFmt = (n) => Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 });
const MAX_ROWS = 300;

function SummaryCard({ item }) {
  return (
    <div className="rounded-lg bg-[#F3F5F7] border border-[#e2e7ea] border-l-[3px] border-l-[#FFB703] px-3 py-2">
      <p className="text-[9px] font-extrabold tracking-[0.12em] uppercase text-[#5b646d] leading-tight">{item.label}</p>
      <p className="text-[17px] font-black leading-tight tracking-[-0.03em] text-[#1E232A] mt-1">
        {item.type === "count" ? numFmt(item.value) : fmt(item.value)}
      </p>
    </div>
  );
}

function Cell({ col, row }) {
  const value = row[col.key];
  if (col.type === "money") {
    return <td className="px-2.5 py-1.5 text-right tabular-nums font-bold whitespace-nowrap">{fmt(value)}</td>;
  }
  if (col.type === "number") {
    return <td className="px-2.5 py-1.5 text-right tabular-nums font-bold whitespace-nowrap">{numFmt(value)}</td>;
  }
  return <td className="px-2.5 py-1.5 truncate max-w-[180px]">{value === "" || value === undefined || value === null ? "—" : value}</td>;
}

function DetailBody({ detail, onClose }) {
  const rows = detail.rows || [];
  const visibleRows = rows.slice(0, MAX_ROWS);

  return (
    <>
      <div className="bg-[#1E232A] text-white px-4 py-3 flex items-start gap-3 border-b-2 border-[#FFB703]">
        <div className="w-9 h-9 rounded-lg bg-[#FFB703] text-[#1E232A] flex items-center justify-center shrink-0">
          <Layers className="w-[18px] h-[18px]" strokeWidth={2.4} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[9px] font-black tracking-[0.22em] uppercase text-[#FFB703]">Detalle del indicador</p>
          <DialogTitle className="text-lg font-black tracking-[-0.02em] leading-tight text-white">{detail.title}</DialogTitle>
          {detail.subtitle && <p className="text-[11px] font-semibold text-[#aeb8c1] mt-0.5">{detail.subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="w-8 h-8 rounded-lg bg-[#2a313a] border border-[#3a434e] flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-[#343c47]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="overflow-y-auto max-h-[78vh] bg-white">
        {detail.summary?.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 pb-0">
            {detail.summary.map((item) => <SummaryCard key={item.label} item={item} />)}
          </div>
        )}

        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm font-semibold text-[#5b646d]">{detail.empty || "Sin registros."}</p>
        ) : (
          <div className="p-3">
            <div className="border border-[#e2e7ea] rounded-lg overflow-hidden">
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="bg-[#F3F5F7] text-[#5b646d]">
                    {detail.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-2.5 py-2 font-extrabold tracking-[0.08em] uppercase text-[9px] whitespace-nowrap ${col.type === "money" || col.type === "number" ? "text-right" : "text-left"}`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, i) => (
                    <tr key={i} className="border-t border-[#eef1f3] odd:bg-white even:bg-[#fafbfc]">
                      {detail.columns.map((col) => <Cell key={col.key} col={col} row={row} />)}
                    </tr>
                  ))}
                </tbody>
                {detail.total && (
                  <tfoot>
                    <tr className="bg-[#1E232A] text-white">
                      <td className="px-2.5 py-2 font-extrabold uppercase tracking-[0.08em] text-[10px]" colSpan={detail.columns.length - 1}>
                        {detail.total.label}
                      </td>
                      <td className="px-2.5 py-2 text-right font-black tabular-nums whitespace-nowrap">{fmt(detail.total.value)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <p className="mt-2 text-[10px] font-semibold text-[#8a939c]">
              {rows.length > MAX_ROWS
                ? `Mostrando ${MAX_ROWS} de ${rows.length} registros.`
                : `${rows.length} ${rows.length === 1 ? "registro" : "registros"}.`}
            </p>
          </div>
        )}
      </div>

      {detail.link && (
        <div className="px-3 pb-3">
          <Link
            to={detail.link.to}
            onClick={onClose}
            className="flex items-center justify-center gap-2 h-10 rounded-lg bg-[#FFB703] text-[#1E232A] text-[11px] font-black tracking-[0.08em] uppercase no-underline transition-colors hover:bg-[#ffc83a]"
          >
            {detail.link.label}
            <ArrowRight className="w-4 h-4" strokeWidth={2.4} />
          </Link>
        </div>
      )}
    </>
  );
}

export default function IndicatorDetailDialog({ detail, onClose }) {
  return (
    <Dialog open={!!detail} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden [&>button]:hidden">
        {detail && <DetailBody detail={detail} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}