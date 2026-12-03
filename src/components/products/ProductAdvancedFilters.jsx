import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlidersHorizontal, ChevronDown, ChevronUp, X, Bike } from "lucide-react";

export default function ProductAdvancedFilters({
  open, onToggle, value, onChange, brandOptions, lineOptions,
  activeCount, onClear, resultCount, totalCount,
}) {
  return (
    <div className="w-full">
      <div className="flex items-center gap-2 flex-wrap">
        <Button variant="outline" onClick={onToggle} className="gap-2">
          <SlidersHorizontal className="w-4 h-4" />
          Filtros avanzados
          {activeCount > 0 && (
            <span className="ml-1 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-amber-500 text-slate-900 text-xs font-bold">
              {activeCount}
            </span>
          )}
          {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </Button>
        {activeCount > 0 && (
          <button type="button" onClick={onClear} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors">
            <X className="w-3.5 h-3.5" /> Limpiar filtros
          </button>
        )}
      </div>

      {open && (
        <div className="mt-3 bg-white rounded-2xl border border-slate-200 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs text-slate-500">Marca</Label>
              <Select value={value.brand} onValueChange={(v) => onChange({ ...value, brand: v })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las marcas</SelectItem>
                  {brandOptions.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-slate-500">Línea de moto</Label>
              <Select
                value={value.line}
                onValueChange={(v) => onChange({ ...value, line: v })}
                disabled={lineOptions.length === 0}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder={lineOptions.length === 0 ? "Sin líneas registradas" : "Todas las líneas"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las líneas</SelectItem>
                  {lineOptions.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-slate-500">Existencia</Label>
              <Select
                value={value.onlyLow ? "low" : "all"}
                onValueChange={(v) => onChange({ ...value, onlyLow: v === "low" })}
              >
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo el inventario</SelectItem>
                  <SelectItem value="low">Solo stock bajo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100 flex-wrap">
            <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              <Bike className="w-3.5 h-3.5" />
              Marca y línea se buscan en la compatibilidad de cada repuesto.
            </p>
            <p className="text-xs font-semibold text-slate-600">
              {resultCount} de {totalCount} productos
            </p>
          </div>
        </div>
      )}
    </div>
  );
}