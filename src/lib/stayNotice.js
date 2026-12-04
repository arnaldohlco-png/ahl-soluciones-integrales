const OPEN_STATUSES = ["Ingresado", "En proceso", "Terminado"];
const IDLE_DAYS = 2;
export const CUSTODY_FEE = 5000;

const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

const fmtDate = (v) => {
  const d = toDate(v);
  if (!d) return "";
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "long", year: "numeric" }).format(d);
};

const money = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;

// Estado del aviso de permanencia de una orden: null si no aplica
export function stayNoticeState(order) {
  if (!order || !OPEN_STATUSES.includes(order.status)) return null;
  const base = toDate(order.status_since) || toDate(order.entry_date) || toDate(order.created_date);
  if (!base) return null;
  const days = Math.floor((Date.now() - base.getTime()) / (24 * 60 * 60 * 1000));
  if (days < IDLE_DAYS) return null;
  const lastNotice = toDate(order.stay_notice_at);
  const notified = !!lastNotice && lastNotice.getTime() >= base.getTime();
  return { days, base, notified, lastNotice };
}

export function buildStayNoticeMessage({ customerName, companyName, motorcycle, order, days }) {
  const bike = [motorcycle?.brand, motorcycle?.line || motorcycle?.model].filter(Boolean).join(" ") || "motocicleta";
  const plate = motorcycle?.plate ? ` de placa ${motorcycle.plate}` : "";
  const since = fmtDate(order?.status_since || order?.entry_date || order?.created_date);
  return `Hola ${customerName || "cliente"}, le saludamos de ${companyName || "el taller"}.

Le informamos que su ${bike}${plate} permanece en nuestras instalaciones desde el ${since} (orden de servicio N° ${order?.number || "s/n"}), sin cambios en su estado por ${days} días.

Le recordamos:
1. La motocicleta debe retirarse oportunamente una vez finalizado el servicio.
2. La responsabilidad y los riesgos asociados a la permanencia del vehículo en el taller recaen sobre el cliente.
3. A partir del tercer día siguiente a este aviso se cobrará un cargo de custodia de ${money(CUSTODY_FEE)} COP por cada día adicional de permanencia.
4. Le recomendamos retirar objetos de valor, mantener actualizados sus datos de contacto y coordinar previamente con el taller la fecha y hora de retiro.
5. Si el trabajo aún está en curso, puede escribirnos para conocer su avance.

Si ya coordinó el retiro o tiene alguna duda, responda a este mensaje. Gracias.`;
}

export function parseStayLog(raw) {
  try {
    const arr = JSON.parse(raw || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}