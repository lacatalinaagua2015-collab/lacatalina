// ════════════════════════════════════════════════════════════════════
// ◆  03-utils.js — funciones puras / helpers de datos (SIN JSX):
//    direccionCliente, KEY_PROD_ENV, prestadoClienteDe,
//    debounceSave, useLS, s (estilos), calcVenta, comprimirFoto,
//    extraerCoordsDeURL, buscarCliente.
//    Los componentes de UI compartidos (CambioEnvasePanel, FotoClienteModal,
//    PieEnvases, FormCliente, HeaderApp, etc.) están en 04-componentes.js.
// ════════════════════════════════════════════════════════════════════

// ── Muestra la fecha y hora real del teléfono de un registro (ej: "19/6/2026 · 14:30", sin segundos) ──
// ── Arma la dirección completa de un cliente, combinando TODOS los campos
//    que tenga cargados — sector, manzana, lote, casa/dpto, calle, número,
//    barrio. No todos los clientes usan los mismos campos (unos tienen
//    calle y número, otros manzana/lote/sector de un barrio popular, otros
//    le suman casa o depto) — esta función junta lo que haya, sin dejar
//    afuera nada de lo cargado. Usarla en TODOS lados en vez de armar la
//    dirección a mano cada vez.
function direccionCliente(c) {
  if (!c) return "";
  const partes = [];
  if (c.calle) {
    partes.push(`${c.calle} ${c.nro || ""}`.trim());
  } else if (c.manzana || c.lote || c.sector) {
    let base = "";
    if (c.sector) base += `S${c.sector} `;
    if (c.manzana) base += `Mz ${c.manzana} `;
    if (c.lote) base += `L ${c.lote}`;
    if (base.trim()) partes.push(base.trim());
  }
  if (c.aclaracion) partes.push(c.aclaracion);
  if (c.barrio) partes.push(c.barrio);
  return partes.join(" · ");
}
let KEY_PROD_ENV = {
  "Sifón 1.5L": "sifon",
  "Bidón 10L": "bidon10",
  "Bidón 20L": "bidon20",
  "Dispenser": "dispenser"
};
// ── Pedido de Guillermo (19/11/2026): poder agregar un producto nuevo
//    (bidón 12L, sifón 500ml, dispenser frío-calor...) y que el stock y los
//    envases prestados lo manejen solos, sin tocar código. Antes, stock y
//    comodato SOLO conocían estas 4 claves fijas.
//
//    claveStockDeProducto(p): la "clave" con la que se guarda el stock/
//    comodato de un producto. Para los 4 de siempre, es la MISMA clave de
//    toda la vida (sifon/bidon10/bidon20/dispenser) — así los datos ya
//    guardados no se tocan. Para cualquier producto nuevo, se genera sola
//    ("prod_<id>"), sin que yo tenga que tocar código.
function claveStockDeProducto(p) {
  if (!p) return null;
  if (typeof CLAVE_LEGACY_POR_NOMBRE !== "undefined" && CLAVE_LEGACY_POR_NOMBRE[p.nombre]) {
    return CLAVE_LEGACY_POR_NOMBRE[p.nombre];
  }
  return "prod_" + p.id;
}
// Reconstruye KEY_PROD_ENV (nombre de producto -> clave de stock) para TODOS
// los productos actuales, no solo los 4 de siempre. Se llama cada vez que
// cambia la lista de productos (ver 14-app.js). Como KEY_PROD_ENV se
// reasigna (no se muta), cualquier función que lo lea en el momento (todas
// lo hacen así, ninguna lo guarda en una variable al cargar) ve siempre la
// versión más nueva.
function actualizarKeyProdEnv(productos) {
  const nuevo = {};
  (productos || []).forEach(p => {
    if (p.trackStock === false) return;
    nuevo[p.nombre] = claveStockDeProducto(p);
  });
  KEY_PROD_ENV = nuevo;
}
// ── Pedido de Guillermo (19/11/2026, "terminalo completo"): lo mismo para
//    el cierre del día / carga por día (07-menu.js, 06-stock.js,
//    12-config.js), que usaba sus propias 3 claves fijas (soda/b10/b20) sin
//    relación con las de stock. Un producto nuevo que se carga al camión
//    participa del mismo cierre que sifón/bidón10/bidón20: se suma a la
//    carga diaria, vuelve, se compara contra su Base de sodería y mueve
//    Depósito igual que los de siempre.
//
//    productosDeCarga(productos): productos que van al camión y entran al
//    cierre del día — todos los que tienen stock propio, MENOS el
//    dispenser (no se carga ni se "llena" a diario, es un caso aparte).
//    claveCargaDeProducto(p): la clave corta de siempre (soda/b10/b20) para
//    los 3 de siempre; para cualquier producto nuevo, usa directamente su
//    propia clave de stock (prod_<id> o la legacy), que ya es única.
function productosDeCarga(productos) {
  return (productos || []).filter(p => p.trackStock !== false && !p.esDispenser);
}
function claveCargaDeProducto(p) {
  if (!p) return null;
  if (typeof PL_LEGACY_POR_NOMBRE !== "undefined" && PL_LEGACY_POR_NOMBRE[p.nombre]) {
    return PL_LEGACY_POR_NOMBRE[p.nombre];
  }
  return claveStockDeProducto(p);
}
// ── Cuánto tiene PRESTADO un cliente de un producto ("sifon"|"bidon10"|
//    "bidon20"|"dispenser"). Se lee directo de c.prestado (campo que se
//    mantiene solo, sumando/restando en cada venta — ver
//    aplicarMovimientoEnvases en 14-app.js). Si el cliente todavía no tiene
//    ese campo (no tuvo ventas con envases desde que se agregó este modelo),
//    se calcula del historial de ventas de ese cliente + el ajuste manual
//    (c.envAjuste) como referencia inicial. Usar SIEMPRE esta función en vez
//    de recalcular a mano — así todas las pantallas muestran el mismo número.
function prestadoClienteDe(c, k, ventasHistoricas) {
  if (c.prestado && c.prestado[k] !== undefined) return c.prestado[k];
  let n = 0;
  (ventasHistoricas || []).forEach(v => {
    if (v.clienteId !== c.id) return;
    (v.envPrest || []).forEach(e => {
      if (KEY_PROD_ENV[e.prod] === k) n += Number(e.cant) || 0;
    });
    (v.envDev || []).forEach(e => {
      if (KEY_PROD_ENV[e.prod] === k) n -= Number(e.cant) || 0;
    });
  });
  return Math.max(0, n + (Number(c.envAjuste?.[k]) || 0));
}
// Reconstruye cuánto era el saldo de un cliente ANTES de una venta/cobro/
// ajuste puntual que no tiene guardado su propio "saldoAntes" (registros de
// antes del 03/12/2026 14:26, cuando se empezó a guardar ese dato en cada
// uno — ver comentario en registrarVenta, 14-app.js. Caso real: "Colima",
// venta de las 10:14 ese mismo día, antes del arreglo).
// Cada registro que afecta el saldo (venta, cobro de deuda, ajuste, cambio
// de envase) ya guarda su propio "saldoDelta" — cuánto sumó o restó al
// saldo en su momento. Entonces el saldo ACTUAL del cliente siempre es:
//   saldoActual = saldoAntes(v) + (suma de saldoDelta de v y todo lo que
//   pasó DESPUÉS, por id — que es un timestamp creciente)
// Despejando: saldoAntes(v) = saldoActual − esa misma suma. No hace falta
// tocar la base de datos ni saber el saldo "original" del cliente, solo lo
// que pasó desde v hasta ahora — por eso esto se puede calcular siempre,
// al vuelo, con los mismos datos que ya se tienen en pantalla.
function reconstruirSaldoAntes(v, c, ventasHistoricas) {
  if (!c) return 0;
  const posteriores = (ventasHistoricas || []).filter(x => x.clienteId === c.id && x.id >= v.id);
  const sumaPosterior = posteriores.reduce((a, x) => a + (Number(x.saldoDelta) || 0), 0);
  return (Number(c.saldo) || 0) - sumaPosterior;
}
// Resumen de plata/entregas de UNA planilla (dia+fecha), para la "Planilla
// general" que junta 2 repartos de dias distintos con la misma fecha real
// (pedido de Guillermo, 2026-12-07: reparto de Martes hecho a la mañana del
// Miércoles + reparto propio del Miércoles al mediodía, misma fecha
// calendario, planillas separadas). Misma lógica de pertenencia que usa
// PlanillaDelDia (clientesDia = clientes cuyo día fijo es este "dia"), pero
// simplificada: sólo plata/cantidad, sin desglose de "otro día" ni envases
// -- eso se sigue viendo en el detalle de cada planilla por separado.
function calcResumenDiaPlanilla(dia, fecha, ventas, clientes) {
  const clientesDia = new Set((clientes || []).filter(c => c.dia === dia).map(c => c.id));
  const ventasPropias = (ventas || []).filter(v => clientesDia.has(v.clienteId) && v.fechaKey === fecha && !v._esMixtoTrans);
  const cobEfectivo = ventasPropias.filter(v => v.pago === "contado").reduce((a, v) => {
    const esMixto = (Number(v.montoTrans) || 0) > 0;
    return a + (esMixto ? Number(v.montoEfec) || 0 : (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0);
  }, 0);
  const cobTransBruto = ventasPropias.reduce((a, v) => {
    if (v.pago === "transferencia") return a + ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0);
    if (v.pago === "contado" && (Number(v.montoTrans) || 0) > 0) return a + (Number(v.montoTrans) || 0);
    return a;
  }, 0);
  const cobTransNeto = cobTransBruto - Math.round(cobTransBruto * 0.025);
  const cobFiado = ventasPropias.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
  return {
    dia,
    fecha,
    cantEntregas: ventasPropias.length,
    cobEfectivo,
    cobTransNeto,
    cobFiado,
    totalCobrado: cobEfectivo + cobTransNeto
  };
}
// Pedido de Guillermo (29/12/2026): al terminar el reparto de un día (ej.
// Martes), poder sumar manualmente el de OTRO día que quedó atrasado (ej.
// Viernes, por un feriado) a la MISMA planilla de hoy, sin tener que volver
// a cargar el camión. Para armar el selector hace falta saber, para un día
// cualquiera, cuántos clientes le quedan sin atender -- misma lógica que el
// cartel rojo del Menú (estadoPorDia en 07-menu.js), pero sin la ventana de
// "sólo esta semana" (ahí se oculta a propósito pasada una semana para no
// acumular íconos; acá, al revés, justamente se busca poder alcanzar un día
// de la semana pasada) y sin el color/hora del cartel, que no hacen falta.
function clientesPendientesDeDia(dia, clientes, ventas, noVisitas) {
  const hoy0 = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const hoyFechaKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const dowTarget = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"].indexOf(dia);
  const cur = new Date(hoy0);
  while (cur.getDay() !== dowTarget) cur.setDate(cur.getDate() - 1);
  const ultimaFechaKey = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
  // Mismo cálculo que noLeTocaQuincenal de 08-clientes.js / estadoPorDia de
  // 07-menu.js, usando la fecha de ESTE día de la semana como referencia.
  const noLeTocaQuincenal = c => {
    if (c.frecuencia !== "quincenal") return false;
    const reales = (ventas || []).filter(v => v.clienteId === c.id && !v._esCobro && !v._esAjuste && !v._esAjusteEnvases && !v._esCambio && !v._esMixtoTrans && v.fechaKey);
    if (!reales.length) return false;
    const ultimaFk = reales.reduce((a, v) => v.fechaKey > a ? v.fechaKey : a, reales[0].fechaKey);
    const diasDesde = Math.floor((new Date(ultimaFechaKey + "T12:00:00") - new Date(ultimaFk + "T12:00:00")) / 86400000);
    return diasDesde < 10;
  };
  const clientesD = (clientes || []).filter(c => c.dia === dia && !c._retirado && c.creadoFecha !== hoyFechaKey && !noLeTocaQuincenal(c));
  const ventasDIds = new Set((ventas || []).filter(v => v.fechaKey >= ultimaFechaKey).map(v => v.clienteId));
  const noVisitasDIds = new Set((noVisitas || []).filter(v => v.fecha >= ultimaFechaKey && (v.motivo === "noesta2" || v.motivo === "noquiso")).map(v => v.clienteId));
  const pendientes = clientesD.filter(c => !ventasDIds.has(c.id) && !noVisitasDIds.has(c.id));
  return { ultimaFechaKey, pendientes };
}
function debounceSave(fn) {
  _saveQueue = fn;
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    const f = _saveQueue;
    _saveQueue = null;
    _saveTimer = null;
    if (f) f();
  }, 1200);
}
window.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && _saveQueue) {
    const f = _saveQueue;
    _saveQueue = null;
    if (_saveTimer) {
      clearTimeout(_saveTimer);
      _saveTimer = null;
    }
    f();
  }
});
// Pedido de Guillermo (31/12/2026): relevamiento físico de envases dos
// veces al año — primeras 2 semanas de enero y primeras 2 semanas de junio.
// Devuelve el "período" actual como string "AAAA-01"/"AAAA-06", o null si
// hoy no cae en ninguna de esas dos ventanas (así el resto del código solo
// necesita comparar/chequear un string, sin repetir la lógica de fechas).
function periodoRelevamientoDeFecha(fecha) {
  const dia = fecha.getDate();
  const mes = fecha.getMonth() + 1;
  const anio = fecha.getFullYear();
  if (dia <= 14 && (mes === 1 || mes === 6)) {
    return `${anio}-${mes === 1 ? "01" : "06"}`;
  }
  return null;
}
function useLS(key, fallback) {
  const [val, setVal] = useState(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? JSON.parse(s) : fallback;
    } catch {
      return fallback;
    }
  });
  // Acepta un valor directo O una función (prev => nuevoValor).
  // La forma función es la segura: React siempre le pasa el estado MÁS
  // reciente, incluso si hay varias llamadas seguidas antes de re-renderizar
  // (evita perder cambios cuando dos acciones se disparan rápido).
  const save = v => {
    setVal(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      // ACÁ PASABA ALGO FEO: si el equipo estaba lleno, el guardado fallaba,
      // el catch vacío se comía el error y la venta quedaba en pantalla como
      // si se hubiera guardado. Con señal se salvaba igual (sube a la nube),
      // pero sin señal quedaba sólo en memoria: cerrabas la app y no existía
      // más. Ahora, si no entra, se hace lugar tirando los respaldos locales
      // (que son copias, no datos originales) y se reintenta; si sigue sin
      // entrar, se avisa en pantalla en vez de fingir que se guardó.
      let guardado = false;
      try {
        localStorage.setItem(key, JSON.stringify(next));
        guardado = true;
      } catch (e) {
        try {
          Object.keys(localStorage).filter(k => k.startsWith("lc_backup_")).forEach(k => localStorage.removeItem(k));
          localStorage.setItem(key, JSON.stringify(next));
          guardado = true;
        } catch (e2) {}
      }
      if (window._lcAvisarEspacio) window._lcAvisarEspacio(guardado ? null : key);
      return next;
    });
  };
  return [val, save];
}
const s = {
  app: {
    maxWidth: 480,
    margin: "0 auto",
    background: "var(--color-background-primary)",
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column"
  },
  header: {
    background: "var(--color-background-secondary)",
    borderBottom: "0.5px solid var(--color-border-tertiary)",
    padding: "10px 14px",
    display: "flex",
    alignItems: "center",
    gap: 8,
    position: "sticky",
    top: 0,
    zIndex: 10
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: 500,
    color: "var(--color-text-primary)",
    flex: 1
  },
  backBtn: {
    background: "var(--color-background-tertiary)",
    border: "none",
    cursor: "pointer",
    padding: "6px 12px",
    color: "var(--color-text-secondary)",
    fontSize: 13,
    borderRadius: 8,
    display: "flex",
    alignItems: "center",
    gap: 4,
    fontWeight: 500
  },
  screen: {
    flex: 1,
    paddingBottom: 40
  },
  card: {
    background: "var(--color-background-secondary)",
    border: "0.5px solid var(--color-border-tertiary)",
    borderRadius: 12,
    padding: "10px 14px",
    margin: "6px 14px"
  },
  label: {
    fontSize: 11,
    color: "var(--color-text-secondary)",
    marginBottom: 3,
    display: "block"
  },
  input: {
    width: "100%",
    padding: "8px 10px",
    border: "0.5px solid var(--color-border-secondary)",
    borderRadius: 8,
    fontSize: 14,
    background: "var(--color-background-tertiary)",
    color: "var(--color-text-primary)",
    outline: "none",
    boxSizing: "border-box"
  },
  inputNum: {
    padding: "7px 8px",
    border: "0.5px solid var(--color-border-secondary)",
    borderRadius: 8,
    fontSize: 14,
    background: "var(--color-background-tertiary)",
    color: "var(--color-text-primary)",
    outline: "none",
    textAlign: "right",
    width: "100%",
    boxSizing: "border-box"
  },
  btn: {
    border: "0.5px solid var(--color-border-secondary)",
    borderRadius: 8,
    padding: "6px 12px",
    fontSize: 12,
    cursor: "pointer",
    background: "var(--color-background-tertiary)",
    color: "var(--color-text-secondary)"
  },
  btnPrimary: {
    background: "#185FA5",
    color: "#e2eaf4",
    border: "none",
    borderRadius: 8,
    padding: "12px 20px",
    fontSize: 14,
    fontWeight: 500,
    cursor: "pointer",
    width: "100%"
  },
  btnDanger: {
    background: "var(--color-background-danger)",
    color: "var(--color-text-danger)",
    border: "0.5px solid var(--color-border-danger)",
    borderRadius: 8,
    padding: "5px 10px",
    fontSize: 12,
    cursor: "pointer"
  },
  row: {
    display: "flex",
    gap: 8,
    alignItems: "center"
  },
  grid2: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 8
  },
  grid3: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: 6
  },
  metricCard: {
    background: "var(--color-background-tertiary)",
    borderRadius: 8,
    padding: "10px 12px"
  },
  metricLabel: {
    fontSize: 11,
    color: "var(--color-text-secondary)",
    marginBottom: 3
  },
  metricVal: {
    fontSize: 17,
    fontWeight: 500,
    color: "var(--color-text-primary)"
  },
  badge: c => ({
    fontSize: 10,
    fontWeight: 500,
    padding: "2px 7px",
    borderRadius: 6,
    background: `var(--color-background-${c})`,
    color: `var(--color-text-${c})`
  }),
  tag: {
    fontSize: 13,
    fontWeight: 500,
    color: "var(--color-text-secondary)",
    background: "var(--color-background-tertiary)",
    borderRadius: 8,
    padding: "3px 9px"
  },
  divider: {
    borderTop: "0.5px solid var(--color-border-tertiary)",
    margin: "10px 0"
  },
  sectionTitle: {
    fontSize: 10,
    color: "var(--color-text-tertiary)",
    padding: "12px 14px 4px",
    fontWeight: 500,
    textTransform: "uppercase",
    letterSpacing: "0.07em",
    display: "block"
  },
  select: {
    width: "100%",
    padding: "8px 10px",
    border: "0.5px solid var(--color-border-secondary)",
    borderRadius: 8,
    fontSize: 14,
    background: "var(--color-background-tertiary)",
    color: "var(--color-text-primary)",
    outline: "none",
    boxSizing: "border-box"
  },
  tabBar: {
    display: "flex",
    borderBottom: "0.5px solid var(--color-border-tertiary)",
    padding: "0 14px",
    gap: 4,
    background: "var(--color-background-secondary)"
  },
  tab: a => ({
    padding: "9px 12px",
    fontSize: 13,
    cursor: "pointer",
    border: "none",
    background: "none",
    color: a ? "var(--color-text-primary)" : "var(--color-text-tertiary)",
    fontWeight: a ? 500 : 400,
    borderBottom: a ? "2px solid #5daaff" : "2px solid transparent"
  })
};
// "s" recién se acaba de definir — si el tema guardado tiene relieve
// (Panel Industrial / Aluminio), la primera llamada en 01-temas.js no pudo
// mutar card/btn/btnPrimary porque "s" todavía no existía. La repetimos acá.
try {
  aplicarTemaLC(getTemaLC());
} catch {}
function calcVenta(detalle, pago, montoPagado, saldoAplicado, productos) {
  const bruto = detalle.reduce((a, d) => a + d.total, 0);
  const desc = 0; // retención solo en planilla, no afecta el monto de la venta
  const neto = bruto - desc;
  const aPagar = neto - (saldoAplicado || 0);
  const pagadoNum = pago === "fiado" ? 0 : montoPagado !== "" && !isNaN(Number(montoPagado)) ? Number(montoPagado) : aPagar;
  const saldoDelta = pagadoNum - neto;
  const costo = detalle.reduce((a, d) => {
    const p = productos.find(x => x.nombre === d.nombre);
    return a + (p ? p.costo * d.cantidad : 0);
  }, 0);
  return {
    bruto,
    desc,
    neto,
    aPagar,
    pagadoNum,
    saldoDelta,
    costo,
    ganancia: neto - costo
  };
}

// Comprime imagen a max 800px y calidad 0.75 antes de guardar
// maxW/quality bajados (antes 800/0.75) — con muchas fotos por cliente
// (domicilio + comodato) el espacio de localStorage se llena rápido. A
// 640px y calidad 0.55 el texto/firma del comodato se sigue leyendo bien,
// pero cada foto pesa bastante menos (aprox. la mitad o menos).
function comprimirFoto(file, maxW = 640, quality = 0.55) {
  return new Promise(resolve => {
    const r = new FileReader();
    r.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxW / img.width);
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(file);
  });
}

// Extrae coordenadas (lat,lng) de un link/texto de Google Maps. Devuelve {lat,lng} o null.
function extraerCoordsDeURL(url) {
  if (!url || typeof url !== "string") return null;
  let m;
  m = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) return {
    lat: +m[1],
    lng: +m[2]
  };
  m = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (m) return {
    lat: +m[1],
    lng: +m[2]
  };
  m = url.match(/[?&](?:q|ll|destination)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) return {
    lat: +m[1],
    lng: +m[2]
  };
  m = url.match(/(-?\d{1,2}\.\d{4,}),\s*(-?\d{1,3}\.\d{4,})/);
  if (m) return {
    lat: +m[1],
    lng: +m[2]
  };
  return null;
}

// ════════════════════════════════════════════════════════════════════
// ◆  buscarCliente — búsqueda UNIFICADA priorizando el DOMICILIO
//    Devuelve: 2 = coincide el domicilio · 1 = coincide nombre/tel/notas · 0 = no
//    Entiende: "juramento 59", "mz f l 28", "policial 3", barrios, sectores...
//    Ignora tildes/ñ tanto en lo buscado como en lo guardado (normalizar):
//    antes buscar "maria" NO encontraba a "María" — muy común al tipear
//    rápido desde el celular, sin tildes.
// ════════════════════════════════════════════════════════════════════
function _normalizarBusqueda(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
function buscarCliente(c, q) {
  const t = _normalizarBusqueda(q).trim();
  if (!t) return 1; // sin búsqueda: todos pasan
  const domicilio = _normalizarBusqueda([c.calle, c.nro, c.calle && c.nro ? `${c.calle} ${c.nro}` : "", c.barrio, c.sector, c.aclaracion, c.manzana, c.lote, c.manzana ? `mz ${c.manzana}` : "", c.lote ? `l ${c.lote}` : "", c.manzana && c.lote ? `mz ${c.manzana} l ${c.lote}` : "", c.manzana && c.lote ? `manzana ${c.manzana} lote ${c.lote}` : ""].filter(Boolean).join(" · "));
  if (domicilio.includes(t)) return 2;
  if (_normalizarBusqueda(c.nombre).includes(t)) return 1;
  if (String(c.telefono || "").includes(t)) return 1;
  if (_normalizarBusqueda(c.notas).includes(t)) return 1;
  return 0;
}

// ════════════════════════════════════════════════════════════════════
// ◆  Mensaje de WhatsApp para transferencias pendientes de confirmar —
//    UN SOLO lugar para el texto, usado desde cualquier pantalla donde
//    aparezca una transferencia sin confirmar (Planilla del día,
//    Confirmaciones, Clientes del día): cambiarlo acá lo cambia en todas.
//    Recibe una o varias ventas del MISMO cliente (agrupa cantidades de
//    un mismo producto si viene repartido en más de una venta) y devuelve
//    el texto ya codificado, listo para el href de wa.me.
// ════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// ◆  Mensaje de WhatsApp para preguntarle a un cliente si necesita que le
//    lleven algo — usado desde el botón 💬 de Clientes del día. Según lo
//    que el cliente tenga cargado como fijo (sifón = soda; bidón 10L/20L
//    o dispenser = agua) arma la pregunta con lo que corresponde.
// ════════════════════════════════════════════════════════════════════
// Pedido de Guillermo (21/11/2026): los mensajes de WhatsApp siempre
// decían "Buen día" sin importar la hora real a la que se mandan (de
// tarde, de siesta, de noche). Saludo según franja horaria, compartido
// por cualquier mensaje armado acá.
function saludoSegunHora() {
  const h = new Date().getHours();
  if (h >= 6 && h < 12) return "Buen día";
  if (h >= 12 && h < 20) return "Buenas tardes";
  return "Buenas noches";
}
function armarMsjPedidoWA(c) {
  const tieneAgua = Number(c?.bidon10) > 0 || Number(c?.bidon20) > 0 || Number(c?.dispenser) > 0;
  const tieneSoda = Number(c?.sifon) > 0;
  const que = tieneAgua && tieneSoda ? "que te lleve agua y soda esta semana" : tieneAgua ? "que te lleve agua esta semana" : tieneSoda ? "que te lleve soda esta semana" : "que te pase a dejar algo esta semana";
  const texto = `${saludoSegunHora()}, estimado cliente de La Catalina! ¿Necesitás ${que}?`;
  return encodeURIComponent(texto);
}
function armarMsjTransferWA(ventas) {
  const lista = ventas || [];
  const porNombre = {};
  lista.forEach(v => {
    (v.detalle || []).forEach(d => {
      // La parte transferencia de un pago MIXTO no lleva detalle propio (es
      // un registro aparte solo para el seguimiento del cobro): se ignora
      // acá, no acumula como si fuera un producto entregado.
      if (!d || !(d.cantidad > 0) || /^Pago mixto/.test(d.nombre || "")) return;
      porNombre[d.nombre] = (porNombre[d.nombre] || 0) + d.cantidad;
    });
  });
  const items = Object.keys(porNombre).map(nombre => `${porNombre[nombre]} ${nombre}`);
  const itemsTxt = items.length ? items.reduce((acc, txt, i) => i === 0 ? txt : i === items.length - 1 ? `${acc} y ${txt}` : `${acc}, ${txt}`, "") : "";
  const total = lista.reduce((a, v) => a + ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0), 0);
  const texto = itemsTxt ? `${saludoSegunHora()}, estimado cliente! Hoy le dejé ${itemsTxt}, lo que da un total de ${fmt(total)}. Muchas gracias!` : `${saludoSegunHora()}, estimado cliente! Le escribo de La Catalina por la transferencia de hoy, de ${fmt(total)}. Muchas gracias!`;
  return encodeURIComponent(texto);
}

