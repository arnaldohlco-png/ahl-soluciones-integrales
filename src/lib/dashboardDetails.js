import { parseAnticipos } from "@/lib/anticipos";

const money = (n) => Number(n) || 0;
const sum = (rows, key) => rows.reduce((s, r) => s + money(r[key]), 0);
const parseItems = (raw) => {
  try { return JSON.parse(raw || "[]"); } catch (_) { return []; }
};

const cText = (key, label, extra = {}) => ({ key, label, ...extra });
const cMoney = (key, label) => ({ key, label, type: "money" });
const cNum = (key, label) => ({ key, label, type: "number" });

const STATUSES = ["Ingresado", "En proceso", "Terminado", "Entregado"];

export function buildDashboardDetails(ctx) {
  const {
    sales, visibleOrders, finalizedOrders, visibleCompleted, customers, motorcycles,
    products, expenses, receivables, invoices, paidInvoices, technicians,
    productCostMap, commissionBaseOf, techPctMap, today, startWeek, startMonth,
  } = ctx;

  const custName = {};
  customers.forEach((c) => { custName[c.id] = c.name || "—"; });
  const motoLabel = {};
  motorcycles.forEach((m) => {
    motoLabel[m.id] = [m.brand, m.line || m.model, m.plate].filter(Boolean).join(" · ") || "—";
  });
  const techName = {};
  technicians.forEach((t) => { techName[t.id] = t.name || "—"; });

  const orderRow = (o) => ({
    orden: o.number || "—",
    cliente: custName[o.customer_id] || "—",
    moto: motoLabel[o.motorcycle_id] || "—",
    estado: o.status || "—",
    tecnico: techName[o.technician_id] || o.mechanic || "—",
    fecha: o.entry_date || "",
  });

  const details = {};

  // ---------- Taller: motos en taller ----------
  const motosRows = visibleOrders
    .filter((o) => o.status === "Ingresado" || o.status === "En proceso")
    .map(orderRow)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  details.motos = {
    title: "Motos en taller",
    subtitle: "Órdenes recibidas y en proceso",
    summary: [{ label: "Motos en taller", value: motosRows.length, type: "count" }],
    columns: [cText("orden", "Orden"), cText("cliente", "Cliente"), cText("moto", "Motocicleta"), cText("estado", "Estado"), cText("tecnico", "Técnico"), cText("fecha", "Ingreso")],
    rows: motosRows,
    empty: "No hay motos en taller.",
    link: { to: "/ordenes", label: "Ver órdenes" },
  };

  // ---------- Taller: órdenes pendientes ----------
  const pendRows = visibleOrders
    .filter((o) => o.status !== "Entregado")
    .map(orderRow)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  details.pendientes = {
    title: "Órdenes pendientes",
    subtitle: "Órdenes sin entregar",
    summary: [
      { label: "Pendientes", value: pendRows.length, type: "count" },
      { label: "En proceso", value: pendRows.filter((r) => r.estado === "En proceso").length, type: "count" },
      { label: "Terminadas", value: pendRows.filter((r) => r.estado === "Terminado").length, type: "count" },
    ],
    columns: [cText("orden", "Orden"), cText("cliente", "Cliente"), cText("moto", "Motocicleta"), cText("estado", "Estado"), cText("tecnico", "Técnico"), cText("fecha", "Ingreso")],
    rows: pendRows,
    empty: "No hay órdenes pendientes.",
    link: { to: "/ordenes", label: "Ver órdenes" },
  };

  // ---------- Taller: ingresos por servicios ----------
  const tallerRows = finalizedOrders.map((o) => {
    const items = parseItems(o.service_items);
    const svcItems = items.filter((it) => it.type === "Servicio");
    const servicios = items.length > 0
      ? svcItems.reduce((s, it) => s + (it.subtotal || 0), 0)
      : Math.max(0, (o.cost || 0) - (o.parts_cost || 0) - (o.lubricants_cost || 0));
    const comision = o.commission_paid
      ? commissionBaseOf(o) * ((techPctMap[o.technician_id] || 0) / 100)
      : 0;
    return {
      orden: o.number || "—",
      cliente: custName[o.customer_id] || "—",
      fecha: o.delivery_date || o.entry_date || "",
      servicios,
      comision,
      neto: servicios - comision,
    };
  }).sort((a, b) => b.fecha.localeCompare(a.fecha));

  const tallerIncome = sum(tallerRows, "servicios");
  const tallerCost = sum(tallerRows, "comision");
  details.taller = {
    title: "Ingresos taller (servicios)",
    subtitle: "Órdenes terminadas y entregadas, solo mano de obra",
    summary: [
      { label: "Ingresos por servicios", value: tallerIncome },
      { label: "Comisiones pagadas", value: tallerCost },
      { label: "Utilidad", value: tallerIncome - tallerCost },
    ],
    columns: [cText("orden", "Orden"), cText("cliente", "Cliente"), cText("fecha", "Fecha"), cMoney("servicios", "Servicios"), cMoney("comision", "Comisión"), cMoney("neto", "Neto")],
    rows: tallerRows,
    total: { label: "Total servicios", value: tallerIncome },
    empty: "Aún no hay órdenes terminadas con servicios.",
    link: { to: "/ordenes", label: "Ver órdenes" },
  };

  // ---------- Almacén: ingresos por productos ----------
  const almacenRows = [];
  const pushProductItems = (doc, date, items) => {
    items
      .filter((it) => it.product_id || it.type === "Producto")
      .forEach((it) => {
        const unitCost = it.product_id ? productCostMap[it.product_id] || 0 : 0;
        almacenRows.push({
          documento: doc,
          fecha: date || "",
          producto: it.name || "—",
          cantidad: it.quantity || 0,
          valor: it.subtotal || 0,
          costo: unitCost * (it.quantity || 0),
        });
      });
  };
  sales.forEach((s) => pushProductItems(s.number || "Venta", s.date, parseItems(s.items)));
  visibleCompleted.forEach((o) => pushProductItems(o.number || "Orden", o.delivery_date || o.entry_date, parseItems(o.service_items)));
  almacenRows.sort((a, b) => b.fecha.localeCompare(a.fecha));

  const storeIncome = sum(almacenRows, "valor");
  const storeCost = sum(almacenRows, "costo");
  details.almacen = {
    title: "Ingresos almacén (productos)",
    subtitle: "Productos vendidos en ventas y en órdenes no convertidas",
    summary: [
      { label: "Ingresos", value: storeIncome },
      { label: "Costo de productos", value: storeCost },
      { label: "Utilidad", value: storeIncome - storeCost },
    ],
    columns: [cText("documento", "Documento"), cText("fecha", "Fecha"), cText("producto", "Producto"), cNum("cantidad", "Cant."), cMoney("valor", "Valor"), cMoney("costo", "Costo")],
    rows: almacenRows,
    total: { label: "Total ingresos", value: storeIncome },
    empty: "No hay productos vendidos registrados.",
    link: { to: "/ventas", label: "Ver ventas" },
  };

  // ---------- Almacén: stock bajo ----------
  const stockRows = products
    .filter((p) => (p.stock || 0) <= (p.min_stock || 5))
    .map((p) => ({
      producto: p.name || "—",
      codigo: p.sku || p.barcode || "—",
      existencia: p.stock || 0,
      minimo: p.min_stock || 5,
    }))
    .sort((a, b) => a.existencia - b.existencia);
  details.stock = {
    title: "Stock bajo",
    subtitle: "Productos en o por debajo del mínimo",
    summary: [
      { label: "Productos", value: stockRows.length, type: "count" },
      { label: "Sin existencias", value: stockRows.filter((r) => r.existencia <= 0).length, type: "count" },
    ],
    columns: [cText("producto", "Producto"), cText("codigo", "Código"), cNum("existencia", "Existencia"), cNum("minimo", "Mínimo")],
    rows: stockRows,
    empty: "No hay productos con stock bajo.",
    link: { to: "/inventario", label: "Ver inventario" },
  };

  // ---------- Almacén: facturas pendientes ----------
  const facturasRows = invoices
    .filter((i) => i.status === "Pendiente")
    .map((i) => ({
      numero: i.number || "—",
      tipo: i.type || "—",
      cliente: i.customer_name || custName[i.customer_id] || "—",
      fecha: i.date || "",
      total: i.total || 0,
    }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  details.facturas = {
    title: "Facturas pendientes",
    subtitle: "Documentos de facturación sin pagar",
    summary: [
      { label: "Facturas", value: facturasRows.length, type: "count" },
      { label: "Total pendiente", value: sum(facturasRows, "total") },
    ],
    columns: [cText("numero", "Número"), cText("tipo", "Tipo"), cText("cliente", "Cliente"), cText("fecha", "Fecha"), cMoney("total", "Total")],
    rows: facturasRows,
    total: { label: "Total pendiente", value: sum(facturasRows, "total") },
    empty: "No hay facturas pendientes.",
    link: { to: "/facturacion", label: "Ver facturación" },
  };

  // ---------- Caja: ventas por periodo ----------
  const buildSalesDetail = (start, title, subtitle) => {
    const rows = [];
    sales
      .filter((s) => (s.date || "") >= start)
      .forEach((s) => rows.push({
        origen: "Venta",
        documento: s.number || "—",
        fecha: s.date || "",
        cliente: s.customer_name || custName[s.customer_id] || "—",
        valor: money(s.total),
      }));
    paidInvoices
      .filter((i) => (i.date || "") >= start)
      .forEach((i) => rows.push({
        origen: i.type || "Factura",
        documento: i.number || "—",
        fecha: i.date || "",
        cliente: i.customer_name || custName[i.customer_id] || "—",
        valor: money(i.total),
      }));
    visibleOrders.forEach((o) => {
      parseAnticipos(o.anticipos)
        .filter((a) => (a.date || "") >= start)
        .forEach((a) => rows.push({
          origen: "Anticipo",
          documento: o.number || "—",
          fecha: a.date || "",
          cliente: custName[o.customer_id] || "—",
          valor: money(a.amount),
        }));
    });
    rows.sort((a, b) => b.fecha.localeCompare(a.fecha));

    const ventas = rows.filter((r) => r.origen === "Venta");
    const facturas = rows.filter((r) => r.origen !== "Venta" && r.origen !== "Anticipo");
    const anticipos = rows.filter((r) => r.origen === "Anticipo");

    return {
      title,
      subtitle,
      summary: [
        { label: "Ventas", value: sum(ventas, "valor") },
        { label: "Facturas", value: sum(facturas, "valor") },
        { label: "Anticipos", value: sum(anticipos, "valor") },
      ],
      columns: [cText("origen", "Origen"), cText("documento", "Documento"), cText("fecha", "Fecha"), cText("cliente", "Cliente"), cMoney("valor", "Valor")],
      rows,
      total: { label: "Total", value: sum(rows, "valor") },
      empty: "No hay ventas registradas en este periodo.",
      link: { to: "/ventas", label: "Ver ventas" },
    };
  };

  details.dia = buildSalesDetail(today, "Ventas del día", "Ventas, facturas pagadas y anticipos de hoy");
  details.semana = buildSalesDetail(startWeek, "Ventas de la semana", "Desde el lunes de esta semana");
  details.mes = buildSalesDetail(startMonth, "Ventas del mes", "Desde el primer día del mes");

  // ---------- Caja: por cobrar ----------
  const cobrarRows = receivables.map((r) => {
    const pays = parseItems(r.payments);
    const abonado = pays.reduce((s, p) => s + money(p.amount), 0);
    return {
      cliente: r.customer_name || custName[r.customer_id] || "—",
      factura: r.invoice_number || "—",
      inicial: money(r.initial_amount),
      abonado,
      saldo: money(r.balance),
      vence: r.due_date || "",
      estado: r.status || "—",
    };
  }).sort((a, b) => b.saldo - a.saldo);
  details.cobrar = {
    title: "Por cobrar",
    subtitle: "Saldos pendientes de clientes",
    summary: [
      { label: "Valor inicial", value: sum(cobrarRows, "inicial") },
      { label: "Abonado", value: sum(cobrarRows, "abonado") },
      { label: "Saldo por cobrar", value: sum(cobrarRows, "saldo") },
    ],
    columns: [cText("cliente", "Cliente"), cText("factura", "Factura"), cMoney("inicial", "Inicial"), cMoney("abonado", "Abonado"), cMoney("saldo", "Saldo"), cText("vence", "Vence"), cText("estado", "Estado")],
    rows: cobrarRows,
    total: { label: "Total por cobrar", value: sum(cobrarRows, "saldo") },
    empty: "No hay cuentas por cobrar.",
    link: { to: "/creditos", label: "Ver créditos" },
  };

  // ---------- Caja: gastos ----------
  const gastosRows = expenses.map((e) => ({
    fecha: e.date || "",
    categoria: e.category || "—",
    descripcion: e.description || "—",
    responsable: e.responsible || "—",
    valor: money(e.amount),
  })).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const gastosTotal = sum(gastosRows, "valor");
  details.gastos = {
    title: "Gastos totales",
    subtitle: "Todos los gastos registrados",
    summary: [
      { label: "Registros", value: gastosRows.length, type: "count" },
      { label: "Total gastos", value: gastosTotal },
      { label: "Del mes", value: sum(expenses.filter((e) => (e.date || "") >= startMonth), "amount") },
    ],
    columns: [cText("fecha", "Fecha"), cText("categoria", "Categoría"), cText("descripcion", "Descripción"), cText("responsable", "Responsable"), cMoney("valor", "Valor")],
    rows: gastosRows,
    total: { label: "Total gastos", value: gastosTotal },
    empty: "No hay gastos registrados.",
    link: { to: "/gastos", label: "Ver gastos" },
  };

  // ---------- Caja: utilidad estimada ----------
  const tallerProfit = tallerIncome - tallerCost;
  const storeProfit = storeIncome - storeCost;
  const utilidadRows = [
    { concepto: "Ingresos taller (servicios)", valor: tallerIncome },
    { concepto: "Comisiones pagadas del taller", valor: -tallerCost },
    { concepto: "Utilidad del taller", valor: tallerProfit },
    { concepto: "Ingresos almacén (productos)", valor: storeIncome },
    { concepto: "Costo de productos", valor: -storeCost },
    { concepto: "Utilidad del almacén", valor: storeProfit },
    { concepto: "Gastos totales", valor: -gastosTotal },
  ];
  details.utilidad = {
    title: "Utilidad estimada",
    subtitle: "Utilidad del taller + utilidad del almacén − gastos",
    summary: [
      { label: "Utilidad taller", value: tallerProfit },
      { label: "Utilidad almacén", value: storeProfit },
      { label: "Gastos", value: gastosTotal },
    ],
    columns: [cText("concepto", "Concepto"), cMoney("valor", "Valor")],
    rows: utilidadRows,
    total: { label: "Utilidad estimada", value: tallerProfit + storeProfit - gastosTotal },
    empty: "Sin movimientos.",
  };

  // ---------- Cinta de órdenes por estado ----------
  STATUSES.forEach((status) => {
    const rows = visibleOrders.filter((o) => o.status === status).map(orderRow)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    details[`estado:${status}`] = {
      title: `Órdenes ${status.toLowerCase()}`,
      subtitle: "Órdenes de servicio en este estado",
      summary: [{ label: status, value: rows.length, type: "count" }],
      columns: [cText("orden", "Orden"), cText("cliente", "Cliente"), cText("moto", "Motocicleta"), cText("tecnico", "Técnico"), cText("fecha", "Ingreso")],
      rows,
      empty: "No hay órdenes en este estado.",
      link: { to: "/ordenes", label: "Ver órdenes" },
    };
  });

  return details;
}