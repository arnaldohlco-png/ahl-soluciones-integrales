import React, { useState } from "react";
import IndicatorDetailDialog from "@/components/dashboard/IndicatorDetailDialog";
import {
  DollarSign, TrendingUp, TrendingDown, Clock, Wrench, Package, AlertTriangle,
  ShoppingCart, Bike, CreditCard, FileText, ClipboardList, Menu, Lock, HardHat, Wallet } from
"lucide-react";
import { Image } from "@/components/ui/image";
import { momentBogota } from "@/lib/localDate";

const TALLER_IMG = "https://media.base44.com/images/public/6aa16a1f0b9991c625ec0ea5/a556eaa89_generated_26d55a75.jpg";
const ALMACEN_IMG = "https://media.base44.com/images/public/6aa16a1f0b9991c625ec0ea5/879ac11be_generated_0e1d5e15.jpg";
const CAJA_IMG = "https://media.base44.com/images/public/6aa16a1f0b9991c625ec0ea5/20c32a444_generated_d9adb1cd.jpg";

const fmt = (n) => `$${(n || 0).toLocaleString("es-CO", { minimumFractionDigits: 0 })}`;
const DAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const STATUS_META = {
  "Ingresado": { color: "#60a5fa", icon: ClipboardList },
  "En proceso": { color: "#FFB703", icon: Wrench },
  "Terminado": { color: "#34d399", icon: HardHat },
  "Entregado": { color: "#cbd5e1", icon: Bike }
};

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB703]";
const panel = "bg-white border border-[#d3d9de] rounded-2xl overflow-hidden shadow-[0_6px_18px_rgba(30,35,42,0.08)] flex flex-col min-h-0";
const tile = `flex flex-col justify-between gap-1 rounded-lg bg-[#F3F5F7] border border-[#e2e7ea] border-l-[3px] border-l-[#FFB703] px-3 py-2 no-underline text-[#1E232A] cursor-pointer transition-[background-color,box-shadow] duration-[180ms] hover:bg-white hover:shadow-[0_4px_12px_rgba(30,35,42,0.12)] active:bg-[#e8ecef] ${focus}`;
const kDark = `flex flex-col justify-between gap-1 rounded-lg bg-[#2a313a] border border-[#3a434e] text-white px-3 py-2 no-underline cursor-pointer transition-[background-color,box-shadow] duration-[180ms] hover:bg-[#343c47] hover:shadow-[0_4px_12px_rgba(0,0,0,0.3)] active:bg-[#20262d] ${focus}`;
const lb = "text-[10px] font-extrabold tracking-[0.12em] uppercase text-[#5b646d] leading-tight";
const lbK = "text-[10px] font-extrabold tracking-[0.12em] uppercase text-[#aeb8c1] leading-tight";
const num = "text-[30px] font-black leading-none tracking-[-0.04em]";
const money = "text-[22px] font-black leading-none tracking-[-0.03em]";
const hint = "text-[10px] font-black tracking-[0.03em] text-[#a87300]";

function Bars({ heights }) {
  return (
    <div className="flex items-end gap-[3px] h-[18px] ml-auto">
      {heights.map((h, i) =>
      <i key={i} className={`w-1.5 rounded-t-sm bd-grow ${i % 2 === 0 ? "bg-[#1E232A]" : "bg-[#FFB703]"}`} style={{ height: `${h}%` }} />
      )}
    </div>);
}

function AreaHeader({ icon: Icon, title, image, dark }) {
  return (
    <div className={`flex items-stretch overflow-hidden border-b-2 border-[#FFB703] shrink-0 ${dark ? "bg-[#2a313a]" : "bg-[#1E232A]"} text-white`}>
      <div className="w-9 bg-[#FFB703] text-[#1E232A] flex items-center justify-center shrink-0"><Icon className="w-[18px] h-[18px]" strokeWidth={2.4} /></div>
      <h2 className="flex-1 flex items-center px-3 text-[11px] font-black tracking-[0.28em] uppercase">{title}</h2>
      <Image src={image} alt={title} fittingType="fill" className="w-[110px] h-9 shrink-0 hidden sm:block" />
    </div>);
}

export default function BipolarDashboard({ d, company, canClose, onCloseShift, onOpenMenu, onRestore }) {
  const now = momentBogota();
  const [detail, setDetail] = useState(null);
  const openDetail = (key) => setDetail(d.details?.[key] || null);
  const info = [
  company?.document_number && `NIT/C.C.: ${company.document_number}`,
  company?.phone,
  company?.email,
  [company?.address, company?.city].filter(Boolean).join(" · ")].
  filter(Boolean).join("  ·  ");

  return (
    <div className="min-h-[100dvh] lg:min-h-[100dvh] bg-[#E5E9EC] text-[#1E232A] px-3 py-3 md:px-6 md:py-4 flex flex-col gap-3 font-sans">

      {/* Encabezado compacto */}
      <div className="dash-rise flex items-center gap-3 bg-white border border-[#d3d9de] rounded-xl px-3 py-2.5 md:px-4 shadow-[0_6px_18px_rgba(30,35,42,0.08)] shrink-0">
        {company?.logo ?
        <img src={company.logo} alt="Logo" className="w-11 h-11 object-contain shrink-0 rounded-full" /> :

        <div className="w-11 h-11 rounded-full bg-[#E5E9EC] flex items-center justify-center shrink-0"><Bike className="w-5 h-5" /></div>
        }
        <div className="flex-1 min-w-0">
          <h1 className="font-black tracking-[0.05em] uppercase leading-tight text-[18px] md:text-[22px] truncate">{company?.name || "Mi Taller"}</h1>
          <p className="text-[10px] md:text-[11px] font-semibold text-[#5b646d] leading-tight truncate mt-0.5">{info}</p>
        </div>

        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F3F5F7] border border-[#e2e7ea] shrink-0">
          <i className="w-1 h-7 bg-[#FFB703] rounded-sm" />
          <div className="flex flex-col leading-none">
            <b className="hidden sm:block text-[10px] font-black tracking-[0.16em] uppercase text-[#b07d00]">{DAYS[now.day()]}</b>
            <span className="text-sm sm:text-base font-black tracking-[-0.01em] sm:mt-1">{now.format("DD/MM/YYYY")}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canClose &&
          <button type="button" onClick={onCloseShift} className={`bd-pulse h-10 px-3 rounded-lg bg-[#FFB703] text-[#1E232A] flex items-center gap-2 text-[11px] font-black tracking-[0.08em] uppercase cursor-pointer transition-[background-color,box-shadow] duration-[180ms] hover:bg-[#ffc83a] hover:shadow-[0_4px_12px_rgba(255,183,3,0.4)] active:bg-[#e5a200] hidden ${focus}`}>
              <Lock className="w-4 h-4" strokeWidth={2.2} /><span className="hidden sm:inline">Cerrar turno</span>
            </button>
          }
          <button type="button" onClick={onOpenMenu} aria-label="Abrir menú" className={`h-10 px-3 rounded-lg bg-[#1E232A] text-white flex items-center gap-2 text-[11px] font-black tracking-[0.08em] uppercase cursor-pointer transition-[background-color,box-shadow] duration-[180ms] hover:bg-[#2e353e] active:bg-[#12161a] ${focus}`}>
            <Menu className="w-4 h-4 text-[#FFB703]" strokeWidth={2.4} /><span className="hidden sm:inline">Menú</span>
          </button>
          {canClose &&
          <button type="button" onClick={onRestore} title="Restaurar copia de seguridad" aria-label="Restaurar copia de seguridad" className={`h-10 w-10 rounded-lg border border-[#d3d9de] bg-white text-[#8a939c] flex items-center justify-center cursor-pointer transition-[color,background-color] duration-[180ms] hover:text-[#1E232A] hover:bg-[#eef1f3] hidden ${focus}`}>
              <Lock className="w-4 h-4" strokeWidth={2} />
            </button>
          }
        </div>
      </div>

      {/* Cinta de órdenes por estado */}
      <div className="dash-rise flex flex-col sm:flex-row sm:items-center gap-2 bg-[#1E232A] rounded-xl px-3 py-2 shadow-[0_8px_20px_rgba(30,35,42,0.2)] shrink-0" style={{ animationDelay: "0.08s" }}>
        <div className="font-black tracking-[0.2em] uppercase text-[#FFB703] whitespace-nowrap text-[11px] px-1">Órdenes por estado</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
          {Object.entries(STATUS_META).map(([status, meta]) => {
            const Icon = meta.icon;
            return (
              <button key={status} type="button" onClick={() => openDetail(`estado:${status}`)} className={`w-full flex items-center gap-2 bg-[#2a313a] border border-[#3a434e] rounded-full px-3 py-1.5 no-underline text-white cursor-pointer transition-[background-color,box-shadow] duration-[180ms] hover:bg-[#343c47] active:bg-[#20262d] ${focus}`}>
                <Icon className="w-[16px] h-[16px] shrink-0" style={{ color: meta.color }} strokeWidth={2} />
                <b className="text-xl font-black leading-none tracking-[-0.03em]">{d.ordersByStatus?.[status] || 0}</b>
                <span className="text-[10px] font-extrabold tracking-[0.1em] uppercase text-[#c3ccd4] truncate">{status}</span>
              </button>);
          })}
        </div>
      </div>

      {/* Dos columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1 min-h-0">

        {/* Operaciones */}
        <div className="flex flex-col gap-3 min-h-0">
          <section className={`dash-rise ${panel} flex-1`} style={{ animationDelay: "0.16s" }}>
            <AreaHeader icon={Wrench} title="Taller" image={TALLER_IMG} />
            <div className="flex-1 min-h-0 p-2.5 grid grid-cols-2 auto-rows-fr gap-2">
              <button type="button" onClick={() => openDetail("motos")} className={`${tile} w-full text-left`}>
                <div className="flex items-center gap-2">
                  <Bike className="w-5 h-5 shrink-0 text-[#FFB703]" />
                  <span className={num}>{d.motosInWorkshopCount}</span>
                  <Bars heights={[30, 55, 40, 80, 60]} />
                </div>
                <span className={lb}>Motos en taller</span>
              </button>
              <button type="button" onClick={() => openDetail("pendientes")} className={`${tile} w-full text-left`}>
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 shrink-0 text-blue-500" />
                  <span className={num}>{d.pendingOrders}</span>
                  <Bars heights={[50, 35, 70, 45, 90]} />
                </div>
                <span className={lb}>Órdenes pendientes</span>
              </button>
              <button type="button" onClick={() => openDetail("taller")} className={`${tile} w-full text-left col-span-2`}>
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-500" />
                  <span className={money}>{fmt(d.workshopIncome)}</span>
                </div>
                <span className={lb}>Ingresos taller (servicios)</span>
                <span className={hint}>Utilidad: {fmt(d.workshopProfit)}</span>
              </button>
            </div>
          </section>

          <section className={`dash-rise ${panel} flex-1`} style={{ animationDelay: "0.24s" }}>
            <AreaHeader icon={Package} title="Almacén" image={ALMACEN_IMG} />
            <div className="flex-1 min-h-0 p-2.5 grid grid-cols-2 auto-rows-fr gap-2">
              <button type="button" onClick={() => openDetail("almacen")} className={`${tile} w-full text-left col-span-2`}>
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-emerald-500" />
                  <span className={money}>{fmt(d.storeIncome)}</span>
                </div>
                <span className={lb}>Ingresos almacén (productos)</span>
                <span className={hint}>Utilidad: {fmt(d.storeProfit)}</span>
              </button>
              <button type="button" onClick={() => openDetail("stock")} className={`${tile} w-full text-left`}>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 shrink-0 text-red-500" />
                  <span className={num}>{d.lowStock?.length || 0}</span>
                  <Bars heights={[85, 60, 95, 70, 100]} />
                </div>
                <span className={lb}>Stock bajo</span>
              </button>
              <button type="button" onClick={() => openDetail("facturas")} className={`${tile} w-full text-left`}>
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 shrink-0 text-purple-500" />
                  <span className={num}>{d.pendingInvoices}</span>
                </div>
                <span className={lb}>Facturas pendientes</span>
              </button>
            </div>
          </section>
        </div>

        {/* Caja */}
        <section className={`dash-rise bg-[#1E232A] rounded-2xl flex flex-col min-h-0 shadow-[0_14px_34px_rgba(30,35,42,0.3)] text-white`} style={{ animationDelay: "0.32s" }}>
          <AreaHeader icon={Wallet} title="Caja" image={CAJA_IMG} dark />
          <div className="flex-1 min-h-0 p-2.5 grid grid-cols-2 auto-rows-fr gap-2">
            <button type="button" onClick={() => openDetail("dia")} className={`col-span-2 w-full text-left flex flex-col justify-between gap-1 rounded-lg bg-[#FFB703] border border-[#FFB703] text-[#1E232A] px-4 py-3 cursor-pointer transition-shadow hover:shadow-[0_6px_16px_rgba(255,183,3,0.45)] ${focus}`}>
              <div className="flex items-center gap-2"><ShoppingCart className="w-4 h-4 shrink-0" strokeWidth={2.2} /><span className="text-[10px] font-extrabold tracking-[0.14em] uppercase">Ventas del día</span></div>
              <span className="text-[36px] md:text-[44px] font-black leading-[1.05] tracking-[-0.045em]">{fmt(d.salesToday)}</span>
            </button>

            <button type="button" onClick={() => openDetail("semana")} className={`${kDark} w-full text-left`}>
              <div className="flex items-center gap-2"><TrendingUp className="w-4 h-4 shrink-0" strokeWidth={2.2} /><span className={lbK}>Ventas semana</span></div>
              <span className={money}>{fmt(d.salesWeek)}</span>
            </button>
            <button type="button" onClick={() => openDetail("mes")} className={`${kDark} w-full text-left`}>
              <div className="flex items-center gap-2"><DollarSign className="w-4 h-4 shrink-0" strokeWidth={2.2} /><span className={lbK}>Ventas mes</span></div>
              <span className={money}>{fmt(d.salesMonth)}</span>
            </button>

            <button type="button" onClick={() => openDetail("cobrar")} className={`${kDark} w-full text-left`}>
              <div className="flex items-center gap-2"><CreditCard className="w-4 h-4 shrink-0 text-purple-400" strokeWidth={2.2} /><span className={lbK}>Por cobrar</span></div>
              <span className={money}>{fmt(d.totalReceivables)}</span>
            </button>
            <button type="button" onClick={() => openDetail("gastos")} className={`${kDark} w-full text-left`}>
              <div className="flex items-center gap-2"><TrendingDown className="w-4 h-4 shrink-0 text-red-400" strokeWidth={2.2} /><span className={lbK}>Gastos totales</span></div>
              <span className={money}>{fmt(d.totalExpenses)}</span>
            </button>

            <button type="button" onClick={() => openDetail("utilidad")} className="col-span-2 w-full flex items-center justify-between gap-3 rounded-lg bg-white text-[#1E232A] px-4 py-2.5 cursor-pointer transition-shadow hover:shadow-[0_6px_16px_rgba(0,0,0,0.25)]">
              <div className="flex items-center gap-2"><DollarSign className="w-4 h-4 shrink-0" strokeWidth={2.2} /><span className={lb}>Utilidad estimada</span></div>
              <span className="text-[26px] md:text-[32px] font-black leading-none tracking-[-0.04em]">{fmt(d.estimatedProfit)}</span>
            </button>
          </div>
          <div className="h-1.5 mx-2.5 mb-2.5 rounded-sm" style={{ background: "repeating-linear-gradient(135deg,#FFB703 0 14px,#1E232A 14px 28px)" }} />
        </section>
      </div>

      <IndicatorDetailDialog detail={detail} onClose={() => setDetail(null)} />
    </div>);

}