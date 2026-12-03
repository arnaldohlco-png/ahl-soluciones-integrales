import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const clean = (value, max) => String(value ?? "").trim().slice(0, max);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));

    const faults = (Array.isArray(body.faults) ? body.faults : [])
      .map((f) => clean(f, 300))
      .filter(Boolean)
      .slice(0, 15);

    if (!faults.length) {
      return Response.json({ error: 'No hay fallas reportadas para analizar.' }, { status: 400 });
    }

    const moto = body.motorcycle || {};
    const bike = [
      clean(moto.brand, 40),
      clean(moto.line, 60) || clean(moto.model, 60),
      moto.year ? clean(moto.year, 4) : "",
      moto.displacement ? `${Number(moto.displacement) || ""} cc` : "",
      moto.mileage ? `${Number(moto.mileage) || 0} km` : "",
    ].filter(Boolean).join(" ");

    const prompt = `Eres un mecánico experto en motocicletas, con amplia experiencia en talleres de Colombia.

Datos de la motocicleta: ${bike || "no especificados"}
Tipo de servicio: ${clean(body.service_type, 60) || "no especificado"}
Motivo o queja del cliente: ${clean(body.customer_complaint, 500) || "no registrado"}
Descripción del trabajo: ${clean(body.description, 500) || "no registrada"}

Fallas reportadas por el cliente:
- ${faults.join("\n- ")}

Redacta el diagnóstico técnico en español, en texto plano (sin asteriscos, sin negritas, sin tablas, sin viñetas con guiones), con exactamente estas tres secciones y máximo 4 puntos numerados en cada una:
POSIBLES CAUSAS
1. ...
SOLUCIONES RECOMENDADAS
1. ...
CÓMO PREVENIR LA FALLA
1. ...

Sé concreto y práctico, menciona piezas o sistemas específicos de la moto cuando aplique, y no inventes datos que no se te dieron. Máximo 220 palabras en total.`;

    const raw = await base44.asServiceRole.integrations.Core.InvokeLLM({ prompt });
    const diagnosis = String(raw ?? "").trim();

    if (!diagnosis) {
      return Response.json({ error: 'La IA no devolvió un diagnóstico.' }, { status: 502 });
    }

    return Response.json({ diagnosis });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}