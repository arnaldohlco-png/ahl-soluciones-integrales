import React, { useState } from "react";
import { AlertTriangle, MessageCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { stayNoticeState, buildStayNoticeMessage, parseStayLog } from "@/lib/stayNotice";

export default function StayNoticeBadge({ order, customer, motorcycle, company, onSent }) {
  const [busy, setBusy] = useState(false);
  const state = stayNoticeState(order);
  if (!state) return null;

  const phone = customer?.whatsapp || customer?.phone;

  const send = async () => {
    const digits = String(phone || "").replace(/\D/g, "");
    if (!digits) {
      alert("El cliente no tiene un teléfono válido registrado.");
      return;
    }
    const full = digits.length === 10 ? `57${digits}` : digits;
    const message = buildStayNoticeMessage({
      customerName: customer?.name,
      companyName: company?.name,
      motorcycle,
      order,
      days: state.days,
    });
    window.open(`https://wa.me/${full}?text=${encodeURIComponent(message)}`, "_blank");

    setBusy(true);
    const now = new Date().toISOString();
    try {
      await base44.entities.ServiceOrder.update(order.id, {
        stay_notice_at: now,
        stay_notice_count: (Number(order.stay_notice_count) || 0) + 1,
        stay_notice_log: JSON.stringify([
          ...parseStayLog(order.stay_notice_log),
          { date: now, result: "enviado_manual", detail: "Aviso abierto en WhatsApp del taller", phone: full },
        ].slice(-10)),
      });
      onSent?.();
    } finally {
      setBusy(false);
    }
  };

  if (state.notified) {
    return (
      <span
        title={`Aviso de permanencia enviado: ${state.lastNotice.toLocaleString("es-CO")} · ${state.days} días en taller`}
        className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200"
      >
        Aviso de custodia
      </span>
    );
  }

  return (
    <>
      <span
        title={`Sin cambios de estado por ${state.days} días`}
        className="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700 border border-rose-200 inline-flex items-center gap-1"
      >
        <AlertTriangle className="w-3 h-3" /> {state.days} días sin movimiento
      </span>
      <button
        onClick={send}
        disabled={busy}
        title="Enviar aviso de permanencia por WhatsApp"
        className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 inline-flex items-center gap-1 disabled:opacity-50"
      >
        <MessageCircle className="w-3 h-3" /> {busy ? "Registrando..." : "Avisar permanencia"}
      </button>
    </>
  );
}