import React, { useEffect, useState } from "react";
import { countUnits } from "@/lib/itemsCount";
import FaultChecklist from "@/components/FaultChecklist";
import { pendingFaults, pendingMessage, parseFaults } from "@/lib/faultChecklist";
import AiDiagnosisButton from "@/components/AiDiagnosisButton";
import { useNavigate, useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { fetchAll } from "@/lib/entityLoader";
import { fetchAllCustomers } from "@/lib/customersLoader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2, Wrench, Search, FileText, ShoppingCart, Printer, Receipt, AlertTriangle, Phone, PackageCheck, ShieldCheck, Send } from "lucide-react";
import { nowLocalISO, todayLocalKey, nowLocalTime } from "@/lib/localDate";
import ExportImport from "@/components/ExportImport";
import ServiceItemsEditor from "@/components/ServiceItemsEditor";
import OrderPhotosUploader from "@/components/OrderPhotosUploader";
import SignaturePad from "@/components/SignaturePad";
import WhatsAppButton from "@/components/WhatsAppButton";
import StayNoticeBadge from "@/components/StayNoticeBadge";
import SearchableSelect from "@/components/SearchableSelect";
import PrintableDocument from "@/components/PrintableDocument";
import DocumentHistory from "@/components/DocumentHistory";
import { History } from "lucide-react";
import AnticiposEditor from "@/components/AnticiposEditor";
import AnticipoReceipt from "@/components/AnticipoReceipt";
import WarrantyDocument from "@/components/WarrantyDocument";
import { sumAnticipos, parseAnticipos, isAnticipoMovement, ANTICIPO_PREFIX } from "@/lib/anticipos";
import { buildDocMessage } from "@/lib/docMessages";
import { getNextDocNumber, getPrefix } from "@/lib/docNumbering";
import { fetchAllProducts } from "@/lib/productsLoader";
import { matchAny } from "@/lib/search";
import { isTerceroItem } from "@/lib/terceros";
import { registerForPayment } from "@/lib/cashRegister";
import { useConfirm } from "@/components/ConfirmProvider";

const serviceTypes = ["Mantenimiento", "Reparación", "Diagnóstico", "Cambio de aceite", "Frenos", "Motor", "Eléctrico", "Personalizado"];
const statuses = ["Ingresado", "En proceso", "Terminado", "Entregado"];
const isFinal = (o) => o.status === "Terminado" || o.status === "Entregado";
const LOCK_MSG = "Documento cerrado: no se puede editar, eliminar ni cambiar su estado. Para devoluciones o ajustes use una nota crédito o débito.";
const fuelLevels = ["1/4", "1/2", "3/4", "Full"];

const empty = {
  motorcycle_id: "", customer_id: "", service_type: "Mantenimiento", description: "",
  status: "Ingresado", technician_id: "", mechanic: "", entry_date: "", entry_time: "",
  fuel_level: "1/2", visual_condition: "", accessories: "",
  customer_complaint: "", reported_fault: "", technical_diagnosis: "", recommendations: "",
  tests_performed: "", labor_description: "", labor_cost: "", parts_cost: "", lubricants_cost: "",
  hours_worked: "", technician_commission: "", work_done: "", delivery_recommendations: "",
  warranty: "", delivery_date: "", cost: "", parts_used: "",
  previous_mileage: "", current_mileage: "", kms_traveled: 0, oil_change_interval: 1000, next_oil_change: "",
  photos: "[]", anticipos: "[]", admin_footer: "",
  customer_signature: "", technician_signature: "",
  fault_answer: "", fault_checklist: "[]"
};

export default function ServiceOrders() {
  const [orders, setOrders] = useState([]);
  const [motos, setMotos] = useState([]);
  const [stayBusy, setStayBusy] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [company, setCompany] = useState(null);
  const [serviceItems, setServiceItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [printOrder, setPrintOrder] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [warrantyOrder, setWarrantyOrder] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [sales, setSales] = useState([]);
  const [extraTypes, setExtraTypes] = useState([]);
  const navigate = useNavigate();
  const confirm = useConfirm();

  const load = async () => {
    setLoading(true);
    try {
      const [o, m, c, t, p, sv, comp, inv, sal] = await Promise.all([
      fetchAll("ServiceOrder"),
      fetchAll("Motorcycle"),
      fetchAllCustomers(),
      fetchAll("Technician"),
      fetchAllProducts(),
      fetchAll("Service"),
      base44.entities.Company.list("-created_date", 10),
      fetchAll("Invoice"),
      fetchAll("Sale")]
      );
      setOrders(o);setMotos(m);setCustomers(c);setTechnicians(t);
      setProducts(p);setServices(sv);if (comp.length > 0) setCompany(comp[0]);
      setInvoices(inv);setSales(sal);
      const custom = [...new Set(o.map((x) => x.service_type).filter(Boolean))].filter((t) => !serviceTypes.includes(t));
      setExtraTypes(custom);
    } catch (e) {console.error(e);}
    setLoading(false);
  };

  useEffect(() => {load();}, []);

  // Auto-fill cost from selected products/services
  useEffect(() => {
    const total = serviceItems.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
    if (total > 0) setForm((f) => ({ ...f, cost: total }));
  }, [serviceItems]);

  const motoLabel = (id) => {
    const m = motos.find((x) => x.id === id);
    return m ? `${m.brand} ${m.model} (${m.plate || "sin placa"})` : "—";
  };
  const customerName = (id) => customers.find((c) => c.id === id)?.name || "—";
  const customerPhone = (id) => {const c = customers.find((x) => x.id === id);return c?.whatsapp || c?.phone || "";};
  const buildOrderMsg = (o) => {
    const moto = motos.find((m) => m.id === o.motorcycle_id);
    const motoInfo = moto ? `${moto.brand} ${moto.model}${moto.plate ? ` (Placa: ${moto.plate})` : ""}` : "";
    return `Hola ${customerName(o.customer_id)}, te informamos que tu motocicleta ${motoInfo} tiene el estado: ${o.status}. Tipo de servicio: ${o.service_type}. Saludos, HR MOTOCICLETAS`;
  };
  const technicianName = (id) => technicians.find((t) => t.id === id)?.name || "";

  const createCustomer = async (name) => {
    const c = await base44.entities.Customer.create({ name });
    setCustomers((prev) => [c, ...prev]);
    return { id: c.id, label: c.name, sublabel: c.document_number || c.phone || "" };
  };
  const createTechnician = async (name) => {
    const t = await base44.entities.Technician.create({ name, status: "Activo" });
    setTechnicians((prev) => [t, ...prev]);
    return { id: t.id, label: t.name, sublabel: [t.document_number, t.specialty].filter(Boolean).join(" · ") };
  };
  const createServiceType = async (name) => {
    setExtraTypes((prev) => prev.includes(name) ? prev : [...prev, name]);
    return { id: name, label: name };
  };

  const itemsTotal = (o) => {
    try {
      const items = JSON.parse(o.service_items || "[]");
      const t = items.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
      return t > 0 ? t : o.cost || 0;
    } catch {return o.cost || 0;}
  };

  const openNew = () => {
    const today = todayLocalKey();
    const now = nowLocalTime();
    setForm({ ...empty, entry_date: today, entry_time: now, admin_footer: company?.footer_text || "" });
    setServiceItems([]);setEditing(null);setOpen(true);
  };
  // Atajo Ctrl+O: abrir formulario de nueva orden (evento global o navegación desde otra página)
  const openNewRef = React.useRef(openNew);
  openNewRef.current = openNew;
  const location = useLocation();
  useEffect(() => {
    const h = () => openNewRef.current();
    window.addEventListener("new-service-order", h);
    return () => window.removeEventListener("new-service-order", h);
  }, []);
  useEffect(() => {
    if (!loading && location.state?.newOrder) {
      openNewRef.current();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [loading, location.state]);

  const openEdit = (o) => {
    setForm({
      motorcycle_id: o.motorcycle_id || "", customer_id: o.customer_id || "",
      service_type: o.service_type || "Mantenimiento", description: o.description || "",
      status: o.status || "Ingresado", technician_id: o.technician_id || "",
      mechanic: o.mechanic || "", entry_date: o.entry_date || "", entry_time: o.entry_time || "",
      fuel_level: o.fuel_level || "1/2", visual_condition: o.visual_condition || "", accessories: o.accessories || "",
      customer_complaint: o.customer_complaint || "", reported_fault: o.reported_fault || "",
      technical_diagnosis: o.technical_diagnosis || "", recommendations: o.recommendations || "",
      tests_performed: o.tests_performed || "", labor_description: o.labor_description || "",
      labor_cost: o.labor_cost ?? "", parts_cost: o.parts_cost ?? "", lubricants_cost: o.lubricants_cost ?? "",
      hours_worked: o.hours_worked ?? "", technician_commission: o.technician_commission ?? "",
      work_done: o.work_done || "", delivery_recommendations: o.delivery_recommendations || "",
      warranty: o.warranty || "", delivery_date: o.delivery_date || "",
      cost: o.cost ?? "", parts_used: o.parts_used || "",
      previous_mileage: o.previous_mileage ?? "", current_mileage: o.current_mileage ?? "", kms_traveled: o.kms_traveled ?? 0,
      oil_change_interval: o.oil_change_interval || 1000, next_oil_change: o.next_oil_change ?? "",
      photos: o.photos || "[]", anticipos: o.anticipos || "[]", admin_footer: o.admin_footer || company?.footer_text || "",
      customer_signature: o.customer_signature || "", technician_signature: o.technician_signature || "",
      fault_answer: o.fault_answer || "", fault_checklist: o.fault_checklist || "[]"
    });
    try {setServiceItems(JSON.parse(o.service_items || "[]"));} catch {setServiceItems([]);}
    setEditing(o);setOpen(true);
  };

  const onMotoChange = (motoId) => {
    const m = motos.find((x) => x.id === motoId);
    // Km anterior = current_mileage de la última orden de esta moto
    const motoOrders = orders.filter((o) => o.motorcycle_id === motoId && o.current_mileage);
    const lastOrder = motoOrders.sort((a, b) => (b.entry_date || "").localeCompare(a.entry_date || ""))[0];
    const prevKm = lastOrder ? Number(lastOrder.current_mileage) : "";
    setForm({ ...form, motorcycle_id: motoId, customer_id: m?.customer_id || form.customer_id, previous_mileage: prevKm, kms_traveled: prevKm ? Math.max(0, (Number(form.current_mileage) || 0) - Number(prevKm)) : 0 });
  };

  const onCurrentMileageChange = (val) => {
    const prev = Number(form.previous_mileage) || 0;
    const cur = Number(val) || 0;
    setForm({ ...form, current_mileage: val, kms_traveled: Math.max(0, cur - prev), next_oil_change: cur + (Number(form.oil_change_interval) || 0) });
  };

  const numFields = ["labor_cost", "parts_cost", "lubricants_cost", "hours_worked", "technician_commission", "cost", "previous_mileage", "current_mileage", "kms_traveled", "oil_change_interval", "next_oil_change"];

  // Cada servicio debe tener técnico asignado para cerrar la orden (excepto los de categoría "Terceros")
  const servicesWithoutTech = (itemsJson) => {
    let items = [];
    try {items = typeof itemsJson === "string" ? JSON.parse(itemsJson || "[]") : itemsJson || [];} catch {items = [];}
    return items.
    filter((it) => String(it.type || "").toLowerCase() === "servicio").
    filter((it) => !it.technician_id && !isTerceroItem(it, services)).
    map((it) => it.name || "Servicio");
  };
  const techMessage = (names) => `No se puede cerrar la orden: cada servicio necesita un técnico asignado.\n\nServicios sin técnico:\n- ${names.join("\n- ")}`;

  const save = async () => {
    if (!form.motorcycle_id || !form.customer_id) return;
    if (!editing && !form.fault_answer) {alert("Indica si el cliente reporta fallas (Sí o No) antes de guardar la orden.");return;}
    if (form.status === "Terminado" || form.status === "Entregado") {
      const noTech = servicesWithoutTech(serviceItems);
      if (noTech.length) {alert(techMessage(noTech));return;}
    }
    if (form.status === "Entregado") {
      const pending = pendingFaults(form);
      if (pending.length) {alert(pendingMessage(pending));return;}
    }
    setSaving(true);
    const nextOil = (Number(form.current_mileage) || 0) + (Number(form.oil_change_interval) || 0);
    const payload = { ...form, service_items: JSON.stringify(serviceItems), next_oil_change: nextOil };
    if (payload.status === "Entregado" && !payload.delivery_date) payload.delivery_date = todayLocalKey();
    if (!editing || editing.status !== payload.status) payload.status_since = nowLocalISO();
    numFields.forEach((f) => {payload[f] = Number(payload[f]) || 0;});
    try {
      let orderId = editing?.id || null;
      let orderNumber = editing?.number || "";
      if (editing) {
        await base44.entities.ServiceOrder.update(editing.id, payload);
      } else {
        orderNumber = await getNextDocNumber("ServiceOrder", getPrefix(company, "order"));
        const created = await base44.entities.ServiceOrder.create({ ...payload, number: orderNumber });
        orderId = created.id;
      }
      // Registrar en caja solo los anticipos NUEVOS (no presentes en los previos)
      const prevKey = (a) => JSON.stringify({ date: a.date || "", amount: Number(a.amount) || 0, method: a.method || "" });
      const previos = new Set(parseAnticipos(editing?.anticipos).map(prevKey));
      const nuevos = parseAnticipos(payload.anticipos).filter((a) => !previos.has(prevKey(a)) && (Number(a.amount) || 0) > 0);
      await Promise.all(nuevos.map((a) =>
      base44.entities.CashMovement.create({
        date: nowLocalISO(),
        type: "Entrada",
        category: "Venta",
        amount: Number(a.amount) || 0,
        description: `${ANTICIPO_PREFIX} N° ${orderNumber} - ${customerName(form.customer_id)}`,
        payment_method: a.method || "Efectivo",
        register_type: registerForPayment(a.method || "Efectivo", "Caja almacén"),
        bank_account: a.bank || undefined,
        reference_id: orderId
      })
      ));
      setOpen(false);await load();
    } catch (e) {console.error(e);alert("Error al guardar");}
    setSaving(false);
  };

  const remove = async (o) => {
    if (isFinal(o)) {alert(LOCK_MSG);return;}
    const hasAnticipos = sumAnticipos(o.anticipos) > 0;
    if (!(await confirm({
      title: "¿Eliminar esta orden de servicio?",
      description: hasAnticipos ? `Se devolverán al cliente los anticipos registrados ($${sumAnticipos(o.anticipos).toLocaleString("es-CO")}) y saldrán de la caja o banco que los recibió.` : undefined,
      confirmText: "Sí, eliminar", cancelText: "No", variant: "destructive"
    }))) return;
    if (hasAnticipos) {
      const movs = await fetchAll("CashMovement");
      const linked = movs.filter((m) => m.reference_id === o.id);
      const entradas = linked.filter((m) => m.type === "Entrada" && isAnticipoMovement(m));
      const devueltas = linked.filter((m) => m.type === "Salida" && (m.description || "").startsWith("Devolución anticipo"));
      const usadas = new Set();
      const porDevolver = entradas.filter((e) => {
        const d = devueltas.find((x) => !usadas.has(x.id) && x.amount === e.amount && x.payment_method === e.payment_method && x.bank_account === e.bank_account);
        if (d) {usadas.add(d.id);return false;}
        return true;
      });
      if (porDevolver.length) {
        await base44.entities.CashMovement.bulkCreate(porDevolver.map((e) => ({
          date: nowLocalISO(),
          type: "Salida",
          category: "Otro egreso",
          amount: e.amount,
          description: `Devolución anticipo orden N° ${o.number || ""} - ${customerName(o.customer_id)}`,
          payment_method: e.payment_method,
          register_type: e.register_type,
          bank_account: e.bank_account || undefined,
          reference_id: o.id
        })));
      }
    }
    await base44.entities.ServiceOrder.delete(o.id);
    await load();
  };

  const cycleStatus = async (o) => {
    const idx = statuses.indexOf(o.status);
    if (idx < 0 || idx >= 2) return; // el ciclo se detiene en "Terminado"; "Entregado" se alcanza solo con el botón Entregar
    const next = statuses[idx + 1];
    if (next === "Terminado") {
      const noTech = servicesWithoutTech(o.service_items);
      if (noTech.length) {alert(techMessage(noTech));return;}
    }
    if (!(await confirm({ title: "¿Cambiar el estado de la orden?", description: `De "${o.status}" a "${next}"`, confirmText: "Sí", cancelText: "No" }))) return;
    await base44.entities.ServiceOrder.update(o.id, { status: next, status_since: nowLocalISO() });
    await load();
  };

  const entregar = async (o) => {
    const pending = pendingFaults(o);
    if (pending.length) {alert(pendingMessage(pending));return;}
    const noTech = servicesWithoutTech(o.service_items);
    if (noTech.length) {alert(techMessage(noTech));return;}
    if (!(await confirm({ title: "¿Marcar esta orden como entregada?", description: "Confirma que la motocicleta fue entregada al cliente.", confirmText: "Sí, entregar", cancelText: "No" }))) return;
    await base44.entities.ServiceOrder.update(o.id, { status: "Entregado", delivery_date: todayLocalKey(), status_since: nowLocalISO() });
    await load();
  };

  const convertToQuotation = async (o) => {
    if (!(await confirm({ title: "¿Convertir esta orden en cotización?", confirmText: "Sí", cancelText: "No" }))) return;
    try {
      const items = JSON.parse(o.service_items || "[]");
      const subtotal = items.reduce((s, i) => s + (i.subtotal || 0), 0) || o.cost || 0;
      const chargesIva = company ? company.charges_iva ?? company.document_type === "Persona jurídica" : true;
      const iva = chargesIva ? Math.round(subtotal * 0.19) : 0;
      await base44.entities.Invoice.create({
        customer_id: o.customer_id, customer_name: customerName(o.customer_id),
        type: "Cotización", number: await getNextDocNumber("Invoice", getPrefix(company, "quote")),
        date: todayLocalKey(),
        items: o.service_items || JSON.stringify([{ name: o.service_type, quantity: 1, unit_price: o.cost, subtotal: o.cost }]),
        subtotal, iva, total: subtotal + iva, anticipo: sumAnticipos(o.anticipos), status: "Pendiente", related_order_id: o.id
      });
      await load();
      alert("Cotización creada correctamente");
    } catch (e) {console.error(e);alert("Error al crear cotización");}
  };

  const cobrar = async (o) => {
    if (!(await confirm({ title: "¿Cobrar esta orden de servicio?", description: "Se enviará al POS para registrar el cobro.", confirmText: "Sí, cobrar", cancelText: "No" }))) return;
    let items = [];
    try {items = JSON.parse(o.service_items || "[]");} catch {items = [];}
    navigate("/ventas", {
      state: {
        fromQuote: {
          id: null,
          related_order_id: o.id,
          items,
          customer_id: o.customer_id,
          customer_name: customerName(o.customer_id),
          anticipos: o.anticipos || "[]"
        }
      }
    });
  };

  // Órdenes con venta/factura vinculada (habilita el botón Entregar)
  const convertedOrderIds = new Set([
  ...invoices.map((i) => i.related_order_id).filter(Boolean),
  ...sales.map((s) => s.related_order_id).filter(Boolean)]
  );
  const filtered = orders.filter((o) => {
    const matchSearch = matchAny(search, o.service_type, motoLabel(o.motorcycle_id), customerName(o.customer_id), o.number, o.description);
    // Las entregadas solo aparecen bajo el filtro "Entregado"; no en la lista general
    if (filterStatus === "all") return matchSearch && o.status !== "Entregado";
    if (filterStatus === "Entregado") return matchSearch && o.status === "Entregado";
    return matchSearch && o.status === filterStatus;
  });

  // En el formulario, "Entregado" solo se permite si la orden ya tiene venta/factura vinculada (o ya está entregada)
  const editingHasLink = editing && (convertedOrderIds.has(editing.id) || editing.status === "Entregado");
  const formStatuses = editingHasLink ? statuses : statuses.filter((s) => s !== "Entregado");

  const runStayNotices = async () => {
    setStayBusy(true);
    try {
      const res = await base44.functions.invoke("notifyStay", {});
      const d = res.data || {};
      if (d.missingService) {
        alert("No hay un servicio de WhatsApp conectado todavía. Los avisos quedaron registrados en cada orden y se enviarán cuando se configure el servicio en Secrets.");
      } else if (!d.eligible) {
        alert("No hay órdenes con más de 2 días sin cambio de estado.");
      } else {
        alert(`Avisos de permanencia: ${d.sent || 0} enviados, ${d.failed || 0} fallidos, ${d.noPhone || 0} sin teléfono válido.`);
      }
      await load();
    } catch (e) {
      alert(e?.response?.data?.error || "No se pudieron enviar los avisos de permanencia.");
    } finally {
      setStayBusy(false);
    }
  };

  const statusColors = {
    "Ingresado": "bg-blue-100 text-blue-700 border-blue-200",
    "En proceso": "bg-amber-100 text-amber-700 border-amber-200",
    "Terminado": "bg-emerald-100 text-emerald-700 border-emerald-200",
    "Entregado": "bg-slate-200 text-slate-700 border-slate-300"
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      <div className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Órdenes de Servicio</h1>
            <p className="text-slate-500 mt-1">{filtered.length} {filtered.length === 1 ? "orden" : "órdenes"} en lista</p>
          </div>
          <Button onClick={openNew} className="bg-amber-500 hover:bg-amber-600 text-slate-900 shrink-0">
            <Plus className="w-4 h-4 mr-1" /> <span className="hidden sm:inline">Nueva Orden</span><span className="sm:hidden">Nueva</span>
          </Button>
        </div>
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setHistoryOpen(true)}><History className="w-4 h-4 mr-1" /> Historial</Button>
          <Button variant="outline" onClick={runStayNotices} disabled={stayBusy}><Send className="w-4 h-4 mr-1" /> {stayBusy ? "Enviando..." : "Avisos de permanencia"}</Button>
          <ExportImport entityName="ServiceOrder" fields={["motorcycle_id", "customer_id", "service_type", "description", "status", "technician_id", "mechanic", "entry_date", "delivery_date", "cost", "previous_mileage", "current_mileage", "oil_change_interval", "next_oil_change", "parts_used"]} />
        </div>
      </div>

      <div className="space-y-3 mb-4">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input placeholder="Buscar orden..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-1 bg-white border border-slate-200 rounded-lg p-1 overflow-x-auto -mx-1 px-1">
          {["all", ...statuses].map((s) =>
          <button key={s} onClick={() => setFilterStatus(s)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${filterStatus === s ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"}`}>
              {s === "all" ? "Todas" : s}
            </button>
          )}
        </div>
      </div>

      {loading ?
      <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-slate-200 border-t-amber-500 rounded-full animate-spin" /></div> :
      filtered.length === 0 ?
      <div className="text-center py-20 text-slate-400">
          <Wrench className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No hay órdenes de servicio</p>
        </div> :

      <div className="space-y-3">
          {filtered.map((o) =>
        <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-3 flex-1 min-w-[240px]">
                  <div className="w-11 h-11 rounded-xl bg-slate-900 flex items-center justify-center shrink-0">
                    <Wrench className="w-5 h-5 text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-slate-900">{o.service_type}</h3>
                      <button onClick={() => cycleStatus(o)}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium border cursor-pointer hover:opacity-80 ${statusColors[o.status] || "bg-slate-100"}`}
                  title="Click para cambiar estado">{o.status}</button>
                      <StayNoticeBadge
                        order={o}
                        customer={customers.find((c) => c.id === o.customer_id)}
                        motorcycle={motos.find((m) => m.id === o.motorcycle_id)}
                        company={company}
                        onSent={load} />
                    
                    </div>
                    <p className="text-sm text-slate-600 mt-0.5">{motoLabel(o.motorcycle_id)}</p>
                    <p className="text-xs text-slate-400">Cliente: {customerName(o.customer_id)}</p>
                    {technicianName(o.technician_id) && <p className="text-xs text-slate-400">Técnico: {technicianName(o.technician_id)}</p>}
                    {o.description && <p className="text-sm text-slate-500 mt-1 line-clamp-2">{o.description}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-4 ml-auto">
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">${itemsTotal(o).toLocaleString("es-CO")}</p>
                    <p className="text-xs text-slate-500">Total ítems: {countUnits(o.service_items)}</p>
                    {sumAnticipos(o.anticipos) > 0 && <p className="text-xs text-emerald-600 font-medium">Anticipo: ${sumAnticipos(o.anticipos).toLocaleString("es-CO")}</p>}
                    {o.mechanic && <p className="text-xs text-slate-400">{o.mechanic}</p>}
                    {o.entry_date && <p className="text-xs text-slate-400">Ingreso: {o.entry_date}</p>}
                    {o.delivery_date && <p className="text-xs text-slate-400">Entrega: {o.delivery_date}</p>}
                  </div>
                  <div className="flex gap-1">
                    {customerPhone(o.customer_id) &&
                <a href={`tel:${customerPhone(o.customer_id).replace(/\s+/g, "")}`} title="Llamar al cliente" className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"><Phone className="w-4 h-4" /></a>
                }
                    <WhatsAppButton phone={customerPhone(o.customer_id)} message={buildDocMessage("order", o, company, { motorcycle: motos.find((m) => m.id === o.motorcycle_id), customer: customers.find((c) => c.id === o.customer_id) })} label="Enviar por WhatsApp" />
                    {sumAnticipos(o.anticipos) > 0 &&
                <button onClick={() => setReceiptOrder(o)} title="Recibo de anticipos" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"><Receipt className="w-4 h-4" /></button>
                }
                    <button onClick={() => setWarrantyOrder(o)} title="Términos y Condiciones de Garantía" className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><ShieldCheck className="w-4 h-4" /></button>
                    <button onClick={() => setPrintOrder(o)} title="Imprimir" className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"><Printer className="w-4 h-4" /></button>
                    {o.status === "Terminado" &&
                <>
                        <button onClick={() => convertToQuotation(o)} title="Convertir a cotización" className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"><FileText className="w-4 h-4" /></button>
                        {!convertedOrderIds.has(o.id) &&
                  <button onClick={() => cobrar(o)} title="Cobrar en POS" className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"><ShoppingCart className="w-4 h-4" /></button>
                  }
                        {convertedOrderIds.has(o.id) &&
                  <button onClick={() => entregar(o)} title="Marcar como entregada" className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"><PackageCheck className="w-4 h-4" /></button>
                  }
                      </>
                }
                    <button onClick={() => openEdit(o)} title="Editar" className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"><Pencil className="w-4 h-4" /></button>
                    {!isFinal(o) &&
                <button onClick={() => remove(o)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                }
                  </div>
                </div>
              </div>
            </div>
        )}
        </div>
      }

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!flex !flex-col w-screen max-w-none h-[100dvh] max-h-[100dvh] sm:max-w-none sm:rounded-none rounded-none p-4 md:p-6 gap-4" onOpenAutoFocus={(e) => {
          const el = document.querySelector(editing ? "[data-autofocus-items] input" : "[data-autofocus-customer] input");
          if (el) { e.preventDefault(); el.focus(); }
        }}>
          <DialogHeader className="shrink-0 pr-8"><DialogTitle>{editing ? "Editar Orden de Servicio" : "Nueva Orden de Servicio"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2 flex-1 min-h-0 overflow-y-auto pr-2 w-full max-w-6xl mx-auto">
            <div className="grid grid-cols-2 gap-3">
              <SearchableSelect
                label="Motocicleta"
                placeholder="Buscar por placa, marca o modelo..."
                value={form.motorcycle_id}
                onValueChange={(id) => onMotoChange(id)}
                required
                hideUntilSearch
                items={motos.map((m) => ({ id: m.id, label: `${m.brand} ${m.model}`, sublabel: m.plate ? `Placa: ${m.plate}` : "Sin placa" }))} />
              
              <div data-autofocus-customer><SearchableSelect
                label="Cliente"
                placeholder="Buscar cliente..."
                value={form.customer_id}
                onValueChange={(v) => {
                  const mine = motos.filter((m) => m.customer_id === v);
                  const keep = mine.some((m) => m.id === form.motorcycle_id);
                  if (mine.length === 1 && !keep) onMotoChange(mine[0].id);
                  else if (!keep && form.motorcycle_id) setForm({ ...form, customer_id: v, motorcycle_id: "" });
                  else setForm({ ...form, customer_id: v });
                }}
                onCreate={createCustomer}
                createLabel="Crear cliente"
                required
                items={customers.map((c) => ({ id: c.id, label: c.name, sublabel: c.document_number || c.phone }))} /></div>
              
            </div>
            {form.customer_id && (() => {
              const mine = motos.filter((m) => m.customer_id === form.customer_id);
              return (
                <div>
                  <Label>Motos del cliente</Label>
                  {mine.length === 0 ?
                  <p className="text-xs text-slate-400 mt-1">Este cliente no tiene motos registradas.</p> :
                  <div className="flex flex-wrap gap-2 mt-1">
                    {mine.map((m) =>
                    <button type="button" key={m.id} onClick={() => onMotoChange(m.id)}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors ${form.motorcycle_id === m.id ? "border-amber-500 bg-amber-50" : "border-slate-200 hover:bg-slate-50"}`}>
                        <span className="block text-sm font-bold tracking-wider text-slate-900">{m.plate || "SIN PLACA"}</span>
                        <span className="block text-xs text-slate-500">{[m.brand, m.line, m.model].filter(Boolean).join(" ")}</span>
                      </button>
                    )}
                  </div>}
                </div>);
            })()}
            <div className="grid grid-cols-3 gap-3">
              <SearchableSelect
                label="Tipo de servicio"
                placeholder="Buscar o crear tipo..."
                value={form.service_type}
                onValueChange={(v) => setForm({ ...form, service_type: v })}
                onCreate={createServiceType}
                createLabel="Crear tipo"
                items={[...serviceTypes, ...extraTypes].map((t) => ({ id: t, label: t }))} />
              
              <div>
                <Label>Estado</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>{formStatuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <SearchableSelect
                label="Técnico responsable"
                placeholder="Buscar técnico..."
                value={form.technician_id}
                onValueChange={(v) => setForm({ ...form, technician_id: v })}
                onCreate={createTechnician}
                createLabel="Crear técnico"
                items={technicians.filter((t) => t.status === "Activo").map((t) => ({ id: t.id, label: t.name, sublabel: [t.document_number, t.specialty].filter(Boolean).join(" · ") }))} />
              
            </div>
            <div className="hidden"><Label>Descripción del trabajo</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1" rows={2} /></div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Recepción</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div><Label>Fecha ingreso</Label><Input type="date" value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} className="mt-1" /></div>
                <div><Label>Hora</Label><Input type="time" value={form.entry_time} onChange={(e) => setForm({ ...form, entry_time: e.target.value })} className="mt-1" /></div>
                <div>
                  <Label>Combustible</Label>
                  <Select value={form.fuel_level} onValueChange={(v) => setForm({ ...form, fuel_level: v })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>{fuelLevels.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div><Label>Fecha entrega</Label><Input type="date" value={form.delivery_date} onChange={(e) => setForm({ ...form, delivery_date: e.target.value })} className="mt-1" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div><Label>Estado visual</Label><Input value={form.visual_condition} onChange={(e) => setForm({ ...form, visual_condition: e.target.value })} className="mt-1" placeholder="Rayones, abolladuras..." /></div>
                <div><Label>Accesorios entregados</Label><Input value={form.accessories} onChange={(e) => setForm({ ...form, accessories: e.target.value })} className="mt-1" placeholder="Espejos, llaves, etc." /></div>
              </div>
              <div className="mt-3">
                <Label>Fotos de la moto</Label>
                <div className="mt-1">
                  <OrderPhotosUploader value={form.photos} onChange={(v) => setForm({ ...form, photos: v })} />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Kilometraje y mantenimiento</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div><Label>Km anterior</Label><Input type="number" value={form.previous_mileage} onChange={(e) => setForm({ ...form, previous_mileage: e.target.value, kms_traveled: Math.max(0, (Number(form.current_mileage) || 0) - (Number(e.target.value) || 0)) })} className="mt-1" /></div>
                <div><Label>Km actual</Label><Input type="number" value={form.current_mileage} onChange={(e) => onCurrentMileageChange(e.target.value)} className="mt-1" /></div>
                <div><Label>Km recorridos</Label><Input type="number" value={form.kms_traveled} readOnly className="mt-1 bg-amber-50 font-semibold" placeholder="Auto" /></div>
                <div>
                  <Label>Intervalo aceite</Label>
                  <Select value={String(form.oil_change_interval)} onValueChange={(v) => setForm({ ...form, oil_change_interval: Number(v), next_oil_change: (Number(form.current_mileage) || 0) + Number(v) })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1000">1000 km</SelectItem>
                      <SelectItem value="1500">1500 km</SelectItem>
                      <SelectItem value="2000">2000 km</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Próx. cambio</Label><Input type="number" value={form.current_mileage && form.oil_change_interval ? Number(form.current_mileage) + Number(form.oil_change_interval) : ""} readOnly className="mt-1 bg-slate-50" placeholder="Auto" /></div>
              </div>
              {form.current_mileage && form.oil_change_interval &&
              <p className="text-xs text-amber-600 mt-2 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Próximo cambio de aceite: {(Number(form.current_mileage) + Number(form.oil_change_interval)).toLocaleString()} km</p>
              }
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Productos y servicios</p>
              <ServiceItemsEditor items={serviceItems} setItems={setServiceItems} products={products} services={services} technicians={technicians.filter((t) => t.status === "Activo")} /> 

            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Diagnóstico</p>
              <div className="space-y-3">
                
                <FaultChecklist answer={form.fault_answer} value={form.fault_checklist} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />
                <div>
                  <div className="flex items-end justify-between gap-2 flex-wrap">
                    <Label>Diagnóstico técnico</Label>
                    {form.fault_answer === "si" &&
                    <AiDiagnosisButton
                      diagnosis={form.technical_diagnosis}
                      onGenerated={(text) => setForm((f) => ({ ...f, technical_diagnosis: text }))}
                      payload={{
                        motorcycle: motos.find((m) => m.id === form.motorcycle_id) || {},
                        service_type: form.service_type,
                        description: form.description,
                        customer_complaint: form.customer_complaint,
                        faults: (() => {
                          const t = parseFaults(form.fault_checklist).map((f) => f.text).filter(Boolean);
                          return t.length ? t : [form.reported_fault].filter(Boolean);
                        })()
                      }} />
                    }
                  </div>
                  <Textarea value={form.technical_diagnosis} onChange={(e) => setForm({ ...form, technical_diagnosis: e.target.value })} className="mt-1" rows={3} placeholder={form.fault_answer === "si" ? "Escribe el diagnóstico o genéralo con IA" : ""} />
                </div>
                


                
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              
              






              
              
              
            </div>

            <div className="border-t border-slate-100 pt-3">
              <AnticiposEditor value={form.anticipos} onChange={(v) => setForm({ ...form, anticipos: v })} />
            </div>

            






            

              <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Firmas digitales</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SignaturePad label="Firma del cliente" value={form.customer_signature} onChange={(v) => setForm({ ...form, customer_signature: v })} height={110} />
              <SignaturePad label="Firma del técnico" value={form.technician_signature} onChange={(v) => setForm({ ...form, technician_signature: v })} height={110} />
              </div>
              </div>
              </div>
              <DialogFooter className="shrink-0 border-t border-slate-100 pt-3">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={saving || !form.motorcycle_id || !form.customer_id} className="bg-amber-500 hover:bg-amber-600 text-slate-900">{saving ? "Guardando..." : "Guardar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {receiptOrder &&
      <AnticipoReceipt
        order={receiptOrder}
        company={company}
        motorcycle={motos.find((m) => m.id === receiptOrder.motorcycle_id)}
        customer={customers.find((c) => c.id === receiptOrder.customer_id)}
        onClose={() => setReceiptOrder(null)} />
      }

      {warrantyOrder &&
      <WarrantyDocument
        order={warrantyOrder}
        company={company}
        motorcycle={motos.find((m) => m.id === warrantyOrder.motorcycle_id)}
        customer={customers.find((c) => c.id === warrantyOrder.customer_id)}
        technician={technicians.find((t) => t.id === warrantyOrder.technician_id)}
        onClose={() => {setWarrantyOrder(null);load();}} />
      }

      <DocumentHistory open={historyOpen} onOpenChange={setHistoryOpen} />

      {printOrder &&
      <PrintableDocument
        type="order"
        doc={printOrder}
        company={company}
        extras={{ motorcycle: motos.find((m) => m.id === printOrder.motorcycle_id), customer: customers.find((c) => c.id === printOrder.customer_id), technician: technicians.find((t) => t.id === printOrder.technician_id), technicians }}
        onClose={() => setPrintOrder(null)} />

      }
    </div>);

}