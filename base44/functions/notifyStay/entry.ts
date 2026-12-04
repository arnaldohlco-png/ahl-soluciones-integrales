import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { secrets } from 'base44:runtime';

const TZ = 'America/Bogota';
const OPEN_STATUSES = ['Ingresado', 'En proceso', 'Terminado'];
const IDLE_DAYS = 2;
const CUSTODY_FEE = 5000;
const MAX_ORDERS = 120;
const BATCH = 5;

const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

const fmtDate = (v) => {
  const d = toDate(v);
  if (!d) return '';
  return new Intl.DateTimeFormat('es-CO', { timeZone: TZ, day: '2-digit', month: 'long', year: 'numeric' }).format(d);
};

const money = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;

const normPhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  if (digits.startsWith('57') && digits.length >= 12) return digits;
  return '57' + digits.replace(/^0+/, '');
};

const parseLog = (s) => {
  try {
    const a = JSON.parse(s || '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};

const buildMessage = ({ customerName, companyName, moto, order, days }) => {
  const bike = [moto?.brand, moto?.line || moto?.model].filter(Boolean).join(' ') || 'motocicleta';
  const plate = moto?.plate ? ` de placa ${moto.plate}` : '';
  const since = fmtDate(order.status_since || order.entry_date || order.created_date);
  return `Hola ${customerName || 'cliente'}, le saludamos de ${companyName || 'el taller'}.

Le informamos que su ${bike}${plate} permanece en nuestras instalaciones desde el ${since} (orden de servicio N° ${order.number || 's/n'}), sin cambios en su estado por ${days} días.

Le recordamos:
1. La motocicleta debe retirarse oportunamente una vez finalizado el servicio.
2. La responsabilidad y los riesgos asociados a la permanencia del vehículo en el taller recaen sobre el cliente.
3. A partir del tercer día siguiente a este aviso se cobrará un cargo de custodia de ${money(CUSTODY_FEE)} COP por cada día adicional de permanencia.
4. Le recomendamos retirar objetos de valor, mantener actualizados sus datos de contacto y coordinar previamente con el taller la fecha y hora de retiro.
5. Si el trabajo aún está en curso, puede escribirnos para conocer su avance.

Si ya coordinó el retiro o tiene alguna duda, responda a este mensaje. Gracias.`;
};

async function sendWhatsApp(phone, text) {
  const token = secrets.get('WHATSAPP_TOKEN');
  const phoneId = secrets.get('WHATSAPP_PHONE_NUMBER_ID');
  if (!token || !phoneId) return { ok: false, reason: 'sin_servicio' };

  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone,
        type: 'text',
        text: { preview_url: false, body: text },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, reason: data?.error?.message || `HTTP ${res.status}` };
    return { ok: true, id: data?.messages?.[0]?.id || '' };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'administrador', 'gerente'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dryRun === true;

    const now = new Date();

    const ordersRes = await base44.asServiceRole.entities.ServiceOrder.filter(
      { status: { $in: OPEN_STATUSES } },
      { sort: 'created_date', limit: MAX_ORDERS }
    );
    const orders = ordersRes?.items || (Array.isArray(ordersRes) ? ordersRes : []);

    const eligible = [];
    for (const o of orders) {
      const base = toDate(o.status_since) || toDate(o.entry_date) || toDate(o.created_date);
      if (!base) continue;
      const elapsed = now.getTime() - base.getTime();
      if (elapsed < IDLE_DAYS * 24 * 60 * 60 * 1000) continue;

      const lastNotice = toDate(o.stay_notice_at);
      if (lastNotice && lastNotice.getTime() >= base.getTime()) continue; // ya avisado en este período
      if (lastNotice && now.getTime() - lastNotice.getTime() < 20 * 60 * 60 * 1000) continue; // una vez al día

      eligible.push({ order: o, base, days: Math.floor(elapsed / (24 * 60 * 60 * 1000)) });
    }

    if (!eligible.length) {
      return Response.json({ checked: orders.length, eligible: 0, sent: 0, failed: 0, noPhone: 0, missingService: false });
    }

    const customerIds = [...new Set(eligible.map((e) => e.order.customer_id).filter(Boolean))];
    const motoIds = [...new Set(eligible.map((e) => e.order.motorcycle_id).filter(Boolean))];

    const [customers, motos, companyList] = await Promise.all([
      customerIds.length ? base44.asServiceRole.entities.Customer.filter({ id: { $in: customerIds } }) : [],
      motoIds.length ? base44.asServiceRole.entities.Motorcycle.filter({ id: { $in: motoIds } }) : [],
      base44.asServiceRole.entities.Company.list('-created_date', 1),
    ]);

    const customerById = new Map((Array.isArray(customers) ? customers : customers?.items || []).map((c) => [c.id, c]));
    const motoById = new Map((Array.isArray(motos) ? motos : motos?.items || []).map((m) => [m.id, m]));
    const company = (Array.isArray(companyList) ? companyList : companyList?.items || [])[0] || null;

    let sent = 0;
    let failed = 0;
    let noPhone = 0;
    let missingService = false;
    const previews = [];

    for (let i = 0; i < eligible.length; i += BATCH) {
      const batch = eligible.slice(i, i + BATCH);
      const results = await Promise.allSettled(batch.map(async ({ order, days }) => {
        const customer = customerById.get(order.customer_id);
        const phone = normPhone(customer?.whatsapp || customer?.phone);

        if (!phone) {
          await base44.asServiceRole.entities.ServiceOrder.update(order.id, {
            stay_notice_log: JSON.stringify([...parseLog(order.stay_notice_log), {
              date: now.toISOString(), result: 'sin_telefono', detail: 'El cliente no tiene WhatsApp o teléfono válido', phone: '',
            }].slice(-10)),
          });
          return 'noPhone';
        }

        const message = buildMessage({
          customerName: customer?.name,
          companyName: company?.name,
          moto: motoById.get(order.motorcycle_id),
          order,
          days,
        });

        if (dryRun) {
          previews.push({ order: order.number, phone, message });
          return 'preview';
        }

        const result = await sendWhatsApp(phone, message);
        if (!result.ok && result.reason === 'sin_servicio') missingService = true;

        const entry = { date: now.toISOString(), result: result.ok ? 'enviado' : 'fallido', detail: result.reason || '', phone };
        const patch = {
          stay_notice_log: JSON.stringify([...parseLog(order.stay_notice_log), entry].slice(-10)),
        };
        if (result.ok) {
          patch.stay_notice_at = now.toISOString();
          patch.stay_notice_count = (Number(order.stay_notice_count) || 0) + 1;
        }
        await base44.asServiceRole.entities.ServiceOrder.update(order.id, patch);

        return result.ok ? 'sent' : 'failed';
      }));

      for (const r of results) {
        const value = r.status === 'fulfilled' ? r.value : 'failed';
        if (value === 'sent') sent += 1;
        else if (value === 'noPhone') noPhone += 1;
        else if (value === 'failed') failed += 1;
      }
    }

    return Response.json({
      checked: orders.length,
      eligible: eligible.length,
      sent,
      failed,
      noPhone,
      missingService,
      dryRun,
      previews: previews.length ? previews : undefined,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}