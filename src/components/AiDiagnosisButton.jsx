import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, AlertTriangle } from "lucide-react";

// Genera un diagnóstico técnico con IA y lo escribe en el campo editable.
export default function AiDiagnosisButton({ diagnosis, onGenerated, payload }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState("");

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("aiDiagnosis", payload);
      const text = String(res?.data?.diagnosis || "").trim();
      if (!text) throw new Error(res?.data?.error || "No se pudo generar el diagnóstico.");

      const current = String(diagnosis || "").trim();
      let next = text;
      if (current && current.endsWith(last) && last) {
        // Reemplaza la generación anterior en lugar de acumularla.
        next = `${current.slice(0, current.length - last.length).trim()}\n\n${text}`.trim();
      } else if (current) {
        next = `${current}\n\n${text}`;
      }

      setLast(text);
      onGenerated(next);
    } catch (e) {
      setError(
        e?.response?.data?.error ||
        e?.message ||
        "No se pudo generar el diagnóstico. Puedes continuar y escribirlo manualmente."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={generate}
        disabled={loading}
        className="border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800"
      >
        {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
        {loading ? "Generando..." : "Generar diagnóstico con IA"}
      </Button>
      {error && (
        <p className="text-xs text-red-600 flex items-center gap-1 max-w-xs text-right">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {error}
        </p>
      )}
    </div>
  );
}