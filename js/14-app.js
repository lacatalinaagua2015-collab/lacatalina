// ════════════════════════════════════════════════════════════════════
// ◆  14-app.js — Componente App principal
// ════════════════════════════════════════════════════════════════════

// Versión visible de la app — pedido de Guillermo (29/12/2026): no había
// forma de saber, mirando la app, si una actualización subida a GitHub ya
// llegó al dispositivo o si sigue viendo una versión vieja. Se muestra en
// la pantalla de Ingresar y en el Menú. BUMPEAR ESTE NÚMERO (y el mismo en
// sw.js, const CACHE) cada vez que se sube un cambio real — si en el
// celular/PC aparece un número viejo después de recargar, significa que la
// actualización todavía no llegó.
const APP_VERSION = "v258";

// Al cobrar una deuda, marca las ventas fiado más viejas del cliente como
// pagadas (o parcialmente pagadas) en orden FIFO, hasta agotar el monto
// cobrado. No toca ventas que no sean fiado, ni cobros/ajustes/cambios.
function aplicarCobroAVentasFiado(ventasPrev, clienteId, monto) {
  let restante = Number(monto) || 0;
  const idsAfectados = [];
  const cambios = {};
  // montosAplicados: cuánto de ESTE cobro puntual se aplicó a cada venta —
  // se guarda en el registro del cobro (_montosAplicados) para poder
  // revertir exactamente esto (y nada más) si después se edita el monto
  // del cobro. Sin esto, revertir a ciegas podía pisar el pago parcial de
  // OTRO cobro anterior sobre la misma venta.
  const montosAplicados = {};
  const pendientes = ventasPrev.filter(v => v.clienteId === clienteId && v.pago === "fiado" && !v._esCobro && !v._esAjuste && !v._esCambio && !v._pagada).sort((a, b) => (a.id || 0) - (b.id || 0));
  for (const v of pendientes) {
    if (restante <= 0) break;
    const yaPagado = Number(v._montoPagadoAcum) || 0;
    const debe = (Number(v.neto) || 0) - yaPagado;
    if (debe <= 0) continue;
    if (restante >= debe) {
      cambios[v.id] = {
        _pagada: true,
        _montoPagadoAcum: Number(v.neto) || 0,
        _upd: Date.now()
      };
      montosAplicados[v.id] = debe;
      restante -= debe;
    } else {
      cambios[v.id] = {
        _pagada: false,
        _montoPagadoAcum: yaPagado + restante,
        _upd: Date.now()
      };
      montosAplicados[v.id] = restante;
      restante = 0;
    }
    idsAfectados.push(v.id);
  }
  const ventasActualizadas = ventasPrev.map(v => cambios[v.id] ? {
    ...v,
    ...cambios[v.id]
  } : v);
  return {
    ventasActualizadas,
    idsAfectados,
    montosAplicados
  };
}

// Revierte exactamente lo que una aplicación de aplicarCobroAVentasFiado le
// hizo a cada venta fiado afectada (restando montosAplicados[id] de
// _montoPagadoAcum y recalculando _pagada) — usado al editar o borrar un
// cobro para no dejar ventas marcadas como pagadas de más.
function revertirAplicacionCobro(ventasPrev, montosAplicados) {
  if (!montosAplicados) return ventasPrev;
  return ventasPrev.map(v => {
    const aplicado = Number(montosAplicados[v.id]) || 0;
    if (aplicado <= 0) return v;
    const nuevoAcum = Math.max(0, (Number(v._montoPagadoAcum) || 0) - aplicado);
    return {
      ...v,
      _montoPagadoAcum: nuevoAcum,
      _pagada: nuevoAcum >= (Number(v.neto) || 0) && nuevoAcum > 0,
      _upd: Date.now()
    };
  });
}

// KEY_PROD_ENV está definido en 03-utils.js (se comparte, mismo alcance global).

// Prestado histórico de un cliente para un producto — se usa UNA sola vez,
// para sembrar el campo c.prestado la primera vez que se toca ese cliente
// con este sistema. Después, c.prestado se mantiene solo con sumas y restas
// directas (ya no hace falta recorrer todo el historial de nuevo).
function prestadoHistoricoDe(ventasPrev, clienteId, k) {
  let n = 0;
  (ventasPrev || []).forEach(v => {
    if (v.clienteId !== clienteId) return;
    (v.envPrest || []).forEach(e => {
      if (KEY_PROD_ENV[e.prod] === k) n += Number(e.cant) || 0;
    });
    (v.envDev || []).forEach(e => {
      if (KEY_PROD_ENV[e.prod] === k) n -= Number(e.cant) || 0;
    });
  });
  return Math.max(0, n);
}

// Aplica el movimiento de envases de UNA venta al cliente:
// - Préstamo: se suma directo a c.prestado[k].
// - Devolución: primero descuenta de c.prestado[k]. Si devuelve más de lo
//   que tenía prestado, el resto se descuenta del stock FIJO del cliente
//   (c.sifon/bidon10/bidon20) — ya no es devolver un préstamo, es que se
//   queda con menos envases propios.
function aplicarMovimientoEnvases(clientesPrev, ventasPrev, clienteId, envPrest, envDev) {
  return (clientesPrev || []).map(c => {
    if (c.id !== clienteId) return c;
    const prestado = {
      sifon: c.prestado?.sifon,
      bidon10: c.prestado?.bidon10,
      bidon20: c.prestado?.bidon20,
      dispenser: c.prestado?.dispenser
    };
    // "fijo" (envases propios del cliente, no prestados) se arma solo, a
    // partir de los campos reales del cliente (c[k]) — así sirve para
    // CUALQUIER producto, no solo sifon/bidon10/bidon20 (antes "dispenser"
    // tampoco se ajustaba acá — se corrige de paso, ver 19/11/2026).
    const fijo = {};
    const fijoDe = k => fijo[k] !== undefined ? fijo[k] : (fijo[k] = Number(c[k]) || 0);
    const seed = k => {
      if (prestado[k] === undefined) prestado[k] = prestadoHistoricoDe(ventasPrev, clienteId, k);
    };
    (envPrest || []).forEach(e => {
      const k = KEY_PROD_ENV[e.prod];
      const cant = Number(e.cant) || 0;
      if (!k || cant <= 0) return;
      seed(k);
      prestado[k] += cant;
    });
    (envDev || []).forEach(e => {
      const k = KEY_PROD_ENV[e.prod];
      let cant = Number(e.cant) || 0;
      if (!k || cant <= 0) return;
      seed(k);
      const deLoPrestado = Math.min(prestado[k], cant);
      prestado[k] -= deLoPrestado;
      cant -= deLoPrestado;
      if (cant > 0) fijo[k] = Math.max(0, fijoDe(k) - cant);
    });
    ["sifon", "bidon10", "bidon20", "dispenser"].forEach(k => {
      if (prestado[k] === undefined) prestado[k] = c.prestado?.[k] || 0;
    });
    return {
      ...c,
      prestado,
      ...fijo
    };
  });
}

// Busca el próximo cliente pendiente del día (sin venta ni "no quiso"/"no
// está" x2 registrados hoy) para saltar automático después de marcar "no
// está" o "no quiere". Los marcados "no está" (una sola vez) van de segunda
// prioridad, así se los visita al final en vez de saltarlos del todo.
function siguientePendienteId(clientes, ventas, noVisitasHoy, dia, fecha, excluirId) {
  const clientesDia = (clientes || []).filter(c => c.dia === dia).sort((a, b) => (a.orden || 9999) - (b.orden || 9999));
  const ventasIds = new Set((ventas || []).filter(v => v.fechaKey === fecha && v.dia === dia && !v._esCobro && !v._esAjuste && !v._esMixtoTrans).map(v => v.clienteId));
  const noVMap = {};
  (noVisitasHoy || []).filter(v => v.dia === dia && v.fecha === fecha).forEach(v => {
    noVMap[v.clienteId] = v.motivo;
  });
  const terminados = new Set(clientesDia.filter(c => ventasIds.has(c.id) || noVMap[c.id] === "noquiso" || noVMap[c.id] === "noesta2").map(c => c.id));
  const normalPend = clientesDia.filter(c => !terminados.has(c.id) && noVMap[c.id] !== "noesta" && c.id !== excluirId);
  const noestaPend = clientesDia.filter(c => noVMap[c.id] === "noesta" && !terminados.has(c.id) && c.id !== excluirId);
  const sig = normalPend[0] || noestaPend[0];
  return sig ? sig.id : null;
}

// Barra de pestañas del hub de Clientes (Todos · Fiados · Dormidos · Mapa)
function ClientesTabs({
  activo,
  onIr
}) {
  const tabs = [["todos", "👥", "Todos", "gestionClientes"], ["fiados", "💰", "Fiados", "fiadosPendientes"], ["dormidos", "😴", "Dormidos", "clientesDormidos"], ["dispenser", "🌡", "Dispenser", "dispensersFrioCalor"], ["mapa", "🗺", "Mapa", "mapaClientes"]];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 4,
      padding: "8px 8px",
      borderBottom: "0.5px solid var(--color-border-tertiary)",
      background: "var(--color-background-secondary)"
    }
  }, tabs.map(([id, ico, lbl, pant]) => /*#__PURE__*/React.createElement("button", {
    key: id,
    onClick: () => activo !== id && onIr && onIr(pant),
    style: {
      flex: 1,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 2,
      padding: "6px 2px",
      borderRadius: 9,
      cursor: "pointer",
      border: "none",
      background: activo === id ? "var(--color-background-tertiary)" : "transparent",
      borderBottom: activo === id ? "2px solid var(--color-accent-solid)" : "2px solid transparent"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16
    }
  }, ico), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      fontWeight: activo === id ? 600 : 400,
      color: activo === id ? "var(--color-text-primary)" : "var(--color-text-tertiary)"
    }
  }, lbl))));
}
let _catIdSeq = 0;
function nuevoIdCat() {
  _catIdSeq = (_catIdSeq + 1) % 1000;
  return Date.now() * 1000 + _catIdSeq;
}

// ── Context para bajar datos/handlers GLOBALES sin prop-drilling ──────────
// Antes ListaClientes/DetalleCliente/FiadosPendientes/ClientesDormidos recibían
// productos, todasVentas, recordatorios y onPerdida (registrarPerdida) como props
// sueltas repetidas en cada pantalla. Ahora los leen de acá. Se mantiene fallback
// a props dentro de cada componente, así nada se rompe si alguna sigue pasándose.
const DatosAppContext = React.createContext(null);
// Dedupe defensivo de mantVeh por contenido (protege contra duplicados
// que puedan seguir existiendo en Firestore mientras no se terminen de
// borrar, evita QuotaExceededError en localStorage sin importar cuántos
// documentos duplicados haya del lado del servidor).
function _lcHashCorto(str) {
  var h = 0;
  for (var i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) | 0; }
  return Math.abs(h).toString(36);
}
function _lcDedupMantVeh(arr) {
  if (!Array.isArray(arr)) return [];
  const vistos = new Set();
  const limpio = [];
  arr.forEach(function (rOriginal) {
    // MIGRACIÓN 2026-10-16: se unificaron categorías del vehículo — pedido
    // del usuario: "preventivo" es lo mismo que "aceite", y "embrague" pasa
    // a ser un caso particular de "reparación" (junto con batería/cubiertas,
    // ahora elegibles ahí). Los registros viejos se reclasifican solos acá,
    // que es el único lugar por el que pasan todas las lecturas/guardados.
    let r = rOriginal;
    if (r && r.tipo === "preventivo") {
      r = { ...r, tipo: "aceite" };
    } else if (r && r.tipo === "embrague") {
      r = { ...r, tipo: "reparacion", descripcion: r.descripcion || "Cambio de embrague" };
    }
    const firma = JSON.stringify({
      km: r && r.km,
      fecha: r && r.fecha,
      costo: r && r.costo,
      proximo: r && r.proximo,
      // Antes decía "r.desc" (campo que nunca existió — el real es
      // "descripcion") así que la firma nunca distinguía por descripción,
      // solo por tipo. Con "reparación" ahora agrupando embrague/batería/
      // cubiertas, dos reparaciones distintas el mismo día con mismo
      // costo/km/próximo se habrían confundido como duplicadas.
      desc: r && (r.descripcion || r.tipo) || ''
    });
    // REPORTADO 2026-10-16: seguían apareciendo registros repetidos. Antes
    // acá solo se dedupeaba por id cuando existía — pero el caso real es
    // una pantalla de Configuración que queda abierta mientras otro
    // dispositivo sincroniza algo nuevo; al cargar un registro ahí, se
    // guarda de nuevo la lista vieja (sin lo que llegó de afuera) MÁS lo
    // nuevo, y lo que ya estaba "resucita" con un id distinto al original.
    // Dedupear siempre por contenido (ignorando el id) agarra ese caso
    // también — dos registros genuinamente distintos nunca comparten
    // km+fecha+costo+próximo+descripción.
    if (!vistos.has(firma)) {
      vistos.add(firma);
      limpio.push(r && r.id != null ? r : { ...r, id: 'mv_' + _lcHashCorto(firma) });
    }
  });
  return limpio;
}

function App() {
  const [pantalla, setPantalla] = useState(() => {
    const h = window.location.hash.slice(1) || "portada";
    const needsDia = ["diaPrincipal", "selectorFechaClientes", "selectorFechaPlanilla", "inicioReparto", "clientes", "detalleCliente", "venta", "planilla"]; // historial does NOT need dia
    const savedDia = (() => {
      try {
        return JSON.parse(localStorage.getItem("cat_dia_actual") || '""');
      } catch {
        return "";
      }
    })();
    if (needsDia.includes(h) && !savedDia) return "portada";
    return h;
  });
  const [diaActual, setDiaActual] = useLS("cat_dia_actual", "");
  // Pedido del usuario (2026-10-30): se sube acá (antes vivía local en
  // MenuDias) para poder forzarlo abierto al volver de "Confirmaciones" —
  // ver onVolver de pantalla "confirmacionesDia" más abajo.
  const [mostrarTransferencias, setMostrarTransferencias] = React.useState(false);
  // Reset diaActual when it's invalid
  React.useEffect(() => {
    if (diaActual && !DIAS.includes(diaActual)) setDiaActual("");
  }, []);
  const [fechaActual, setFechaActual] = useLS("cat_fecha_actual", ""); // ISO date key YYYY-MM-DD
  // Pedido de Guillermo (29/12/2026): resumen de solo lectura de un reparto
  // atrasado que se atendio dentro de OTRA sesion (ver _origenDia/_origenFecha
  // en registrarVenta) -- se llega desde SelectorFecha ("Fechas de visita")
  // cuando una fecha quedo resuelta en otra sesion y nunca tuvo su propia
  // planilla. Solo guarda que mostrar, no es un estado persistente.
  const [resumenOtroDiaInfo, setResumenOtroDiaInfo] = React.useState(null);
  // Pedido de Guillermo (29/12/2026): al terminar de atender a todos los
  // clientes de hoy, poder sumar manualmente el reparto de OTRO día que
  // quedó atrasado (ej. Viernes por un feriado) a esta MISMA sesión, sin
  // tener que cargar el camión de nuevo ("Inicio del reparto") para ese
  // otro día. Guarda, por día+fecha de HOY, qué otros días se agregaron.
  // Solo local (no sincroniza a la nube): es una comodidad de la sesión de
  // reparto en curso, no un dato de negocio.
  const [arrastreManual, setArrastreManual] = useLS("cat_arrastre_manual_v1", {});
  const claveSesionArrastre = `${diaActual}_${fechaActual}`;
  const diasAgregadosHoy = arrastreManual[claveSesionArrastre] || [];
  const agregarOtroReparto = dia => {
    setArrastreManual(prev => ({
      ...prev,
      [claveSesionArrastre]: [...(prev[claveSesionArrastre] || []), dia]
    }));
  };
  const quitarOtroReparto = dia => {
    setArrastreManual(prev => ({
      ...prev,
      [claveSesionArrastre]: (prev[claveSesionArrastre] || []).filter(d => d !== dia)
    }));
  };
  const [fechaObj, setFechaObj] = useState(null);
  // De donde vino la seleccion de fecha ("planilla" o "clientes") - para que
  // el paso de "Inicio del reparto" (cuando el dia aun no se cargo) sepa a
  // donde volver despues: directo a la planilla, o a la lista de clientes.
  const [origenFecha, setOrigenFecha] = useState("clientes");
  // Si se entró a "clientes" con el atajo directo desde el menú (tocando el
  // día, cuando el camión ya estaba cargado hoy — salta diaPrincipal y
  // selectorFechaClientes), "Volver" tiene que volver directo al menú
  // también. Si no, "Volver" quedaba yendo por el camino largo de siempre
  // (selectorFechaClientes → diaPrincipal → menu = 3 pasos) aunque entrar
  // había sido 1 solo paso.
  const [origenClientes, setOrigenClientes] = useState(null);
  // Antes había 2 pantallas de perfil de cliente casi idénticas: una para
  // cuando entrabas desde Clientes del día ("detalleCliente") y otra para
  // Gestión/Agenda/Mapa/Dormidos ("detalleDesdeGestion") — se unificaron en
  // una sola ("detalleCliente"); origenDetalle guarda de dónde viniste para
  // que "Volver" y "Eliminar cliente" te devuelvan ahí.
  const [origenDetalle, setOrigenDetalle] = useState("clientes");
  // A dónde vuelve "Volver" desde la pantalla de venta (NuevaVenta) — cada
  // punto de entrada la setea antes de irA("venta"). rutaDiariaVenta indica
  // si esta carga es parte del recorrido diario real (auto-avanza al
  // siguiente cliente pendiente al guardar/saltar) o una visita puntual
  // (Gestión/Agenda/Mapa/Dormidos: guarda y vuelve, sin recorrer la ruta).
  const [volverVentaA, setVolverVentaA] = useState("detalleCliente");
  const [rutaDiariaVenta, setRutaDiariaVenta] = useState(true);
  const [clienteId, setClienteId] = useState(null);
  // Recordatorio armado por voz (Jarvis LC) a la espera de que lo revisen
  // y guarden a mano en la pantalla de Agenda.
  const [jarvisAgendaInicial, setJarvisAgendaInicial] = useState(null);
  // Acceso biométrico ya superado en esta sesión. Vive en memoria a propósito:
  // al cerrar la app del todo vuelve a pedir huella.
  const [accesoOk, setAccesoOk] = React.useState(false);
  // Aviso de "no hay lugar en el equipo". Lo prende useLS (03-utils.js) cuando
  // un guardado local no entra, y lo apaga solo en cuanto uno vuelve a entrar.
  const [sinEspacio, setSinEspacio] = React.useState(false);
  React.useEffect(() => {
    // El aviso llega desde adentro de un updater de React, así que se difiere
    // un tick: cambiar estado en pleno render tira warning y puede perderse.
    window._lcAvisarEspacio = clave => {
      setTimeout(() => setSinEspacio(prev => clave ? true : prev ? false : prev), 0);
    };
    return () => {
      window._lcAvisarEspacio = null;
    };
  }, []);
  const [noVisitas, setNoVisitas] = useLS("cat_novisitas_v1", []);
  // Registro de envases perdidos — rotos durante el reparto, o no
  // recuperados al eliminar un cliente (se mudó y no avisó, etc). Se
  // descuentan del stock real y quedan anotados acá para poder revisar
  // después cuánto se está perdiendo y por qué.
  const [perdidas, setPerdidas] = useLS("cat_perdidas_v1", []);
  const registrarPerdida = (items, motivo, clienteNombre) => {
    // items: {sifon,bidon10,bidon20,dispenser} — cantidades perdidas de cada producto
    setPerdidas(prev => {
      const next = [...prev, {
        id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        fecha: new Date().toISOString(),
        motivo,
        clienteNombre: clienteNombre || null,
        sifon: items.sifon || 0,
        bidon10: items.bidon10 || 0,
        bidon20: items.bidon20 || 0,
        dispenser: items.dispenser || 0,
        _upd: Date.now()
      }];
      syncData({
        perdidas: next
      });
      return next;
    });
  };
  // Pedido de Guillermo (20/11/2026): cuando la sodería le cobra de más al
  // llenar, queda un crédito a favor (en envases) para la próxima carga.
  // Se registra acá (lista aparte, sincronizada) y la Planilla del día lo
  // muestra como aviso en cualquier día posterior hasta que lo aplique.
  const [creditosSoderia, setCreditosSoderia] = useLS("cat_creditos_soderia_v1", []);
  // Pedido de Guillermo (26/12/2026): cuando un día de reparto queda
  // pendiente (ej. feriado, o no salió ese día) y decide NO visitar a
  // todos esos clientes antes de que vuelva a tocarle ese día, puede
  // "saltearlo" a mano para sacar el cartel rojo del Menú sin tener que
  // marcar visitas falsas -- los clientes siguen disponibles para
  // cargarles venta normalmente desde Clientes/Gestión.
  // Append-only (nunca se edita ni se borra desde la UI): alcanza con
  // unir por id, igual que perdidas/creditosSoderia.
  const [diasSalteados, setDiasSalteados] = useLS("cat_dias_salteados_v1", []);
  const registrarSalteoDia = (dia, fechaKey) => {
    const id = dia + "_" + fechaKey;
    setDiasSalteados(prev => {
      if ((prev || []).some(s => s.id === id)) return prev;
      const next = [...(prev || []), {
        id,
        dia,
        fechaKey,
        fecha: new Date().toISOString(),
        _upd: Date.now()
      }];
      syncData({
        diasSalteados: next
      });
      return next;
    });
  };
  const registrarCreditoSoderia = (item) => {
    setCreditosSoderia(prev => {
      const next = [...prev, {
        id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        fecha: item.fecha || new Date().toISOString().slice(0, 10),
        tipo: item.tipo || "",
        cantidad: Number(item.cantidad) || 0,
        monto: Number(item.monto) || 0,
        nota: item.nota || "",
        usado: false,
        usadoEnFecha: null,
        _upd: Date.now()
      }];
      syncData({
        creditosSoderia: next
      });
      return next;
    });
  };
  const aplicarCreditoSoderia = (id, fechaAplicacion) => {
    setCreditosSoderia(prev => {
      const next = prev.map(c => c.id === id ? {
        ...c,
        usado: true,
        usadoEnFecha: fechaAplicacion || null,
        _upd: Date.now()
      } : c);
      syncData({
        creditosSoderia: next
      });
      return next;
    });
  };
  const revertirCreditoSoderia = id => {
    setCreditosSoderia(prev => {
      const next = prev.map(c => c.id === id ? {
        ...c,
        usado: false,
        usadoEnFecha: null,
        _upd: Date.now()
      } : c);
      syncData({
        creditosSoderia: next
      });
      return next;
    });
  };
  // Registro de movimientos de dispenser (comodato) — préstamo/retiro directo
  // al cliente, por día. Antes esto solo tocaba cliente.dispenser sin dejar
  // rastro; para poder informar cuánto se prestó/retiró en el Cierre del día
  // (pedido del usuario, junto con sifón/bidones) se guarda acá un historial
  // liviano, sin tocar el modelo de c.prestado/c.dispenser existente.
  const [dispMovs, setDispMovs] = useLS("cat_dispmovs_v1", []);
  const registrarDispMov = (clienteId, clienteNombre, delta) => {
    if (!delta) return;
    setDispMovs(prev => {
      const next = [...prev, {
        id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        fechaKey: new Date().toLocaleDateString("en-CA"),
        clienteId,
        clienteNombre: clienteNombre || null,
        delta,
        _upd: Date.now()
      }];
      syncData({
        dispMovs: next
      });
      return next;
    });
  };
  // Historial de movimientos de stock de sodería (carga del camión, cierre
  // del día, ajustes) — para poder ver qué pasó día a día en vez de
  // adivinar cuando el número de sodería no coincide con lo físico.
  // BUG REPORTADO: la pantalla de Stock → Movimientos siempre mostraba
  // "no hay movimientos registrados": window._lcRegistrarMovimientoStock se
  // llamaba desde confirmarCierre (07-menu.js) pero nunca había sido
  // definida en ningún archivo (mismo tipo de bug que lcAlert/lcConfirm/
  // _lcRegistrarAjusteEnvases) — la llamada quedaba en silencio y nunca se
  // guardaba nada. Se guarda acotado a los últimos 200 para no crecer sin
  // límite.
  const [movStock, setMovStock] = useLS("cat_movstock_v1", []);
  const registrarMovimientoStock = (tipo, detalle, nota) => {
    setMovStock(prev => {
      const next = [...prev, {
        id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        fecha: new Date().toISOString(),
        tipo,
        // tipo: "carga" | "cierre" | "ajuste"
        detalle: detalle || {},
        nota: nota || "",
        _upd: Date.now()
      }];
      const acotado = next.length > 200 ? next.slice(next.length - 200) : next;
      syncData({
        movStock: acotado
      });
      return acotado;
    });
  };
  window._lcRegistrarMovimientoStock = registrarMovimientoStock;
  // ── Auditoría de cambios en ventas ──────────────────────────────────────────
  // Pedido del usuario: un registro aparte de lo que NO queda a la vista en
  // el historial normal de cada cliente — ventas ELIMINADAS (desaparecen del
  // todo) y ventas EDITADAS (se pisa el valor viejo sin dejar rastro). Los
  // ajustes de saldo YA quedan registrados como ventas _esAjuste (se ven en
  // el historial de cada cliente); acá no se duplican, la pantalla de
  // Auditoría los junta en vivo desde `ventas` para tener todo en un lugar.
  // Capado a 200 para no crecer sin límite, mismo patrón que movStock.
  const [auditoria, setAuditoria] = useLS("cat_auditoria_v1", []);
  const registrarAuditoria = (tipo, detalle) => {
    setAuditoria(prev => {
      const next = [...prev, {
        id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        fecha: new Date().toISOString(),
        tipo,
        // tipo: "eliminada" | "editada"
        ...detalle,
        _upd: Date.now()
      }];
      const acotado = next.length > 200 ? next.slice(next.length - 200) : next;
      syncData({
        auditoria: acotado
      });
      return acotado;
    });
  };
  const [recordatorios, setRecordatorios] = useLS("cat_recordatorios_v1", []);
  // recordatorio: {id, clienteId, clienteNombre, fecha, hora, motivo, dia, confirmado}
  // BUG REPORTADO: clientes (y productos/recordatorios) borrados volvían a
  // aparecer solos después de unos días. Causa: el patrón de guardado de
  // acá abajo le ponía un _upd (marca de "última modificación") NUEVO a
  // TODOS los registros en CADA guardado, hubieran cambiado o no. Como el
  // borrado usa un "tombstone" (fecha del borrado) que solo gana si es más
  // nuevo que el _upd que tenga la nube, bastaba con que OTRO dispositivo
  // (uno que todavía no se había enterado del borrado, por ejemplo un
  // celular que quedó con una pestaña vieja abierta) guardara CUALQUIER
  // cosa — aunque fuera un cambio en un cliente totalmente distinto — para
  // que ese guardado le pisara la fecha al cliente ya borrado con la hora
  // actual, "ganándole" al tombstone y resucitándolo para todos. Esta
  // función solo renueva el _upd de los registros que realmente cambiaron.
  const _soloUpdCambiados = (prevArr, baseArr, _t) => {
    const porId = {};
    (prevArr || []).forEach(x => {
      if (x && x.id != null) porId[x.id] = x;
    });
    return (baseArr || []).map(x => {
      if (!x || x.id == null) return { ...x, _upd: _t }; // sin id: no se puede comparar, se estampa
      const antes = porId[x.id];
      if (!antes) return { ...x, _upd: _t }; // nuevo
      const sinUpdAntes = JSON.stringify({ ...antes, _upd: undefined });
      const sinUpdAhora = JSON.stringify({ ...x, _upd: undefined });
      return sinUpdAntes !== sinUpdAhora ? { ...x, _upd: _t } : x; // solo si cambió algo más que _upd
    });
  };
  const saveRecordatorios = r => {
    setRecordatorios(prev => {
      const base = typeof r === "function" ? r(prev) : r;
      const _t = Date.now();
      const next = _soloUpdCambiados(prev, base, _t);
      syncData({
        recordatorios: next
      });
      return next;
    });
  };
  const recordatoriosActivos = (recordatorios || []).filter(r => !r.confirmado); // [{clienteId,dia,fecha,motivo}]
  const [prospectos, setProspectos] = useLS("cat_prospectos_v1", []);
  const saveProspectos = r => {
    setProspectos(prev => {
      const base = typeof r === "function" ? r(prev) : r;
      const _t = Date.now();
      const next = _soloUpdCambiados(prev, base, _t);
      syncData({
        prospectos: next
      });
      return next;
    });
  };
  // Pedido del usuario (2026-11-03): cobro de promoción (envases que se
  // dejan a un cliente nuevo, ej. 2 sifones + 1 bidón 10L por $2000) —
  // lista aparte, NO es una venta, no suma a efectivo en mano ni a
  // ganancia; solo se muestra como su propio total en el Resumen del día
  // (ver "Promociones" en PlanillaDelDia, 07-menu.js).
  const [promociones, setPromociones] = useLS("cat_promociones_v1", []);
  const savePromociones = r => {
    setPromociones(prev => {
      const base = typeof r === "function" ? r(prev) : r;
      const _t = Date.now();
      const next = _soloUpdCambiados(prev, base, _t);
      syncData({
        promociones: next
      });
      return next;
    });
  };
  const registrarPromocion = (clienteId, nombre, monto, formaPago) => {
    const m = Math.round(Number(monto) || 0);
    if (m <= 0) return;
    savePromociones(prev => [...(prev || []), {
      id: nuevoIdCat(),
      clienteId,
      nombre: nombre || "Cliente",
      monto: m,
      formaPago: formaPago === "transferencia" ? "transferencia" : "efectivo",
      fecha: new Date().toISOString(),
      dia: diaActual || null
    }]);
  };
  // Migración única de la lista vieja de Prospectos (separada) al modelo
  // nuevo: prospectos pendientes (no convertidos todavía) pasan a ser
  // clientes normales con esProspecto:true, para que aparezcan integrados
  // en la lista de clientes (al final, con su recuadro distinto) en vez de
  // en una pantalla aparte. Se guarda una bandera en localStorage para que
  // esto corra una sola vez por dispositivo.
  React.useEffect(() => {
    if (localStorage.getItem("lc_prospectos_migrados_v1")) return;
    const pendientes = (prospectos || []).filter(p => p.estado !== "convertido" && !p._migradoACliente);
    if (pendientes.length > 0) {
      saveClientes(prev => [...prev, ...pendientes.map(p => ({
        id: nuevoIdCat(),
        nombre: p.nombre || "(sin nombre)",
        telefono: p.telefono || "",
        calle: p.calle || "",
        barrio: p.barrio || "",
        notas: p.notas || "",
        dia: "Martes",
        esProspecto: true,
        saldo: 0,
        sifon: 0,
        bidon10: 0,
        bidon20: 0,
        dispenser: 0,
        creadoFecha: new Date().toLocaleDateString("en-CA")
      }))]);
      saveProspectos(prev => (prev || []).map(p => pendientes.some(x => x.id === p.id) ? {
        ...p,
        _migradoACliente: true
      } : p));
      setTimeout(() => alert(`Se migraron ${pendientes.length} prospecto${pendientes.length !== 1 ? "s" : ""} pendiente${pendientes.length !== 1 ? "s" : ""} a la lista de clientes (marcados "Prospecto"). Quedaron con día "Martes" por defecto — revisá y corregí el día real de reparto de cada uno.`), 600);
    }
    localStorage.setItem("lc_prospectos_migrados_v1", "1");
  }, []);
  // Cuando se toca "Convertir en cliente" en un prospecto, se guarda acá
  // para precargar el formulario de Nuevo Cliente con nombre/teléfono/dirección.
  const [prospectoAConvertir, setProspectoAConvertir] = useState(null);
  // "Promociones" ahora carga el prospecto directo como cliente (con el
  // checkbox "Es prospecto" tildado) en vez de una lista aparte — bandera
  // para precargar ese checkbox al entrar a Nuevo cliente desde ese botón.
  const [nuevoEsProspecto, setNuevoEsProspecto] = useState(false);
  const [clientes, setClientes] = useLS("cat_clientes_v3", CLIENTES_INICIALES);
  // Relevamiento físico de envases (pedido 31/12/2026): dos veces al año
  // (primeras 2 semanas de enero y de junio) se "activa" un aviso + el
  // botón ♻️ Envases se pone en modo "pendiente" en cada cliente hasta que
  // Guillermo lo revise (ver periodoRelevamientoDeFecha en 03-utils.js).
  const [relevamientoEstado, setRelevamientoEstado] = useLS("cat_relevamiento_v1", null);
  const periodoRelevamientoActual = periodoRelevamientoDeFecha(new Date());
  const relevamientoTotalClientes = clientes.filter(c => !c._retirado).length;
  const relevamientoRevisados = (relevamientoEstado && relevamientoEstado.revisados) || [];
  // Pedido de Guillermo (31/12/2026, corrección del mismo día): la ventana
  // de las primeras 2 semanas de enero/junio es SOLO para decidir cuándo
  // ARRANCA una ronda nueva -- una vez arrancada, el aviso NO se apaga solo
  // al pasar esos 14 días. Sigue activo cliente por cliente hasta que
  // Guillermo termine con todos los pendientes, así se corran a febrero o
  // marzo (muchos clientes de vacaciones en enero y no se los puede ubicar
  // en esas 2 semanas).
  const relevamientoActivo = !!(relevamientoEstado && relevamientoRevisados.length < relevamientoTotalClientes);
  React.useEffect(() => {
    // Solo arranca una ronda nueva si no hay ninguna en curso (la anterior
    // ya se completó, o es la primera vez) -- nunca pisa una ronda todavía
    // sin terminar, aunque ya haya pasado la ventana de 2 semanas.
    if (periodoRelevamientoActual && !relevamientoActivo && (!relevamientoEstado || relevamientoEstado.periodo !== periodoRelevamientoActual)) {
      setRelevamientoEstado({ periodo: periodoRelevamientoActual, revisados: [] });
    }
  }, [periodoRelevamientoActual, relevamientoActivo]);
  const relevamientoFaltan = relevamientoActivo ? Math.max(0, relevamientoTotalClientes - relevamientoRevisados.length) : 0;
  const marcarRevisadoRelevamiento = clienteId => {
    if (!periodoRelevamientoActual) return;
    setRelevamientoEstado(prev => {
      const base = (prev && prev.periodo === periodoRelevamientoActual) ? prev : { periodo: periodoRelevamientoActual, revisados: [] };
      if (base.revisados.includes(clienteId)) return base;
      return { ...base, revisados: [...base.revisados, clienteId] };
    });
  };
  const [ventasRaw, setVentasRaw] = useLS("cat_ventas_v3", []);
  const normalizarFechaKey = v => {
    if (v.fechaKey) return v;
    const fk = v.fecha ? (() => {
      const parts = v.fecha.split('/');
      if (parts.length >= 3) {
        const d = parts[0].trim(),
          m = parts[1].trim(),
          y = parts[2].split(',')[0].trim();
        if (y.length === 4) return y + '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0');
      }
      return '';
    })() : '';
    return {
      ...v,
      fechaKey: fk
    };
  };
  const ventas = React.useMemo(() => (ventasRaw || []).map(normalizarFechaKey), [ventasRaw]);
  const setVentas = arg => setVentasRaw(typeof arg === 'function' ? prev => arg(prev) : arg);
  // Migración única: corrige cobros de deuda cuyo campo "dia" quedó mal por
  // el bug reportado (onCobrarSaldo guardaba diaActual en vez del día real
  // del cliente — un pago de un cliente de los martes podía archivarse bajo
  // "viernes" si esa era la última ruta activa cuando se cargó el pago).
  // Solo toca el campo "dia" de ventas _esCobro; no toca saldo, fecha ni el
  // enganche con ventas fiadas que haya saldado — así no hay riesgo de
  // romper esos datos. Es idempotente: si ya está bien, no cambia nada.
  React.useEffect(() => {
    if (localStorage.getItem("lc_cobros_dia_migrados_v1")) return;
    if (!ventas.length || !clientes.length) return;
    const clientesPorId = {};
    clientes.forEach(c => {
      clientesPorId[c.id] = c;
    });
    const aCorregir = ventas.filter(v => v._esCobro && v.dia && clientesPorId[v.clienteId] && clientesPorId[v.clienteId].dia && v.dia !== clientesPorId[v.clienteId].dia);
    if (aCorregir.length > 0) {
      const idsCorregir = new Set(aCorregir.map(v => v.id));
      saveVentas(prev => prev.map(v => idsCorregir.has(v.id) ? {
        ...v,
        dia: clientesPorId[v.clienteId].dia,
        _upd: Date.now()
      } : v));
      console.log(`✓ Corregidos ${aCorregir.length} cobro(s) de deuda con el día equivocado.`);
    }
    localStorage.setItem("lc_cobros_dia_migrados_v1", "1");
  }, [ventas, clientes]);
  const [productos, setProductos] = useLS("cat_productos_v3", PRODUCTOS_INICIALES);
  // KEY_PROD_ENV (03-utils.js) se mantiene al día con la lista real de
  // productos en cada render, así cualquier función que lo lea (sin
  // guardarlo en una variable) ve siempre los productos actuales, incluidos
  // los que se vayan agregando. Ver claveStockDeProducto/actualizarKeyProdEnv.
  actualizarKeyProdEnv(productos);
  // Expone la lista de productos como global (mismo patrón que
  // window._lcRegistrarMovimientoStock / window._lcRegistrarAjusteEnvases)
  // para que PieEnvases (04-componentes.js, compartido por 6 pantallas)
  // pueda armar sus claves dinámicas sin que haya que pasarle un prop
  // nuevo en cada una de esas pantallas (19/11/2026).
  window._lcProductos = productos;
  const BASE_DEFAULT_FIJA = {
    sifon: 150,
    bidon10: 70,
    bidon20: 21,
    dispenser: 0
  };
  // Pedido de Guillermo (19/11/2026): el stock antes solo conocía estas 4
  // claves fijas. Ahora se arma SOLO a partir de la lista real de productos
  // (los 4 de siempre quedan con la misma clave de toda la vida, así no se
  // pierde ni se mueve ningún dato guardado) — cualquier producto nuevo que
  // se agregue con "controla stock" activado aparece acá automáticamente.
  const clavesStock = productos.filter(p => p.trackStock !== false).map(p => ({
    clave: claveStockDeProducto(p),
    capacidadBase: p.capacidadBase ?? BASE_DEFAULT_FIJA[claveStockDeProducto(p)] ?? 0
  }));
  const normStock = s => {
    const e = () => {
      const o = {};
      clavesStock.forEach(c => { o[c.clave] = 0; });
      return o;
    };
    const pick = o => {
      const r = {};
      clavesStock.forEach(c => { r[c.clave] = Number(o?.[c.clave]) || 0; });
      return r;
    };
    const pickFija = o => {
      const r = {};
      clavesStock.forEach(c => { r[c.clave] = o?.[c.clave] ?? c.capacidadBase; });
      return r;
    };
    const base = {
      soderia: e(),
      soderia_vacios: e(),
      casa: e(),
      camion: e(),
      capacidadFija: pickFija({})
    };
    if (!s || typeof s !== "object") return base;
    if (s.soderia && typeof s.soderia === "object") {
      return {
        soderia: pick(s.soderia),
        soderia_vacios: pick(s.soderia_vacios),
        casa: pick(s.casa),
        camion: e(), /* auto-heal: "camion" es vestigial (nada lo incrementa, solo se le resta al cerrar el dia); cualquier valor viejo es basura y se descarta en cada lectura para que nunca vuelva a inflar el Total General */
        capacidadFija: pickFija(s.capacidadFija)
      };
    }
    // formato viejo (plano) → todo a sodería llenos
    return {
      soderia: pick(s),
      soderia_vacios: e(),
      casa: e(),
      camion: e(),
      capacidadFija: pickFija(s.capacidadFija)
    };
  };
  const [stockRaw, setStockRaw] = useLS("cat_stock_v4", {
    soderia: {
      sifon: 0,
      bidon10: 0,
      bidon20: 0,
      dispenser: 0
    },
    soderia_vacios: {
      sifon: 0,
      bidon10: 0,
      bidon20: 0,
      dispenser: 0
    },
    casa: {
      sifon: 0,
      bidon10: 0,
      bidon20: 0,
      dispenser: 0
    },
    camion: {
      sifon: 0,
      bidon10: 0,
      bidon20: 0,
      dispenser: 0
    },
    capacidadFija: {
      sifon: 150,
      bidon10: 70,
      bidon20: 21,
      dispenser: 0
    }
  });
  const stockNorm = React.useMemo(() => normStock(stockRaw), [JSON.stringify(stockRaw)]);
  const setStock = sOrFn => {
    if (typeof sOrFn === "function") {
      setStockRaw(prev => normStock(sOrFn(normStock(prev))));
    } else {
      setStockRaw(normStock(sOrFn));
    }
  };
  // Auto-migrate old stock format on first load
  React.useEffect(() => {
    // Force normalize stock on every mount
    const normalized = normStock(stockRaw);
    if (JSON.stringify(normalized) !== JSON.stringify(stockRaw)) setStockRaw(normalized);
  }, []);
  // ELIMINADO 2026-10-14 (relleno automático de sodería los lunes): esta
  // rutina ponía sodería.llenos = capacidadFija y sodería.vacíos = 0 a la
  // fuerza cada semana, SIN restar nada del depósito (casa). Eso crea stock
  // de la nada cada vez que corre: si sodería tenía menos que la Base
  // (normal — parte de ese stock legítimamente está en el depósito), la
  // rutina "completaba" la diferencia regalándosela a sodería sin que salga
  // de ningún lado. Causa real reportada por el usuario de la acumulación
  // de cajones de más en sodería sin que baje en otro lado. No hacía falta
  // además: confirmarCierre() (js/07-menu.js) ya mantiene el total de
  // sodería exacto todos los días — lo que sale se descuenta al cargar el
  // camión (InicioReparto) y vuelve entero (llenos+vacíos) al cerrar, sin
  // ningún reset periódico. Si en el futuro hace falta un "relleno" real de
  // fábrica, tiene que mover stock DESDE casa/depósito HACIA sodería
  // (restando de uno, sumando al otro), nunca fijar un número a lo loco.
  // Helper: transferir del camión a sodería al cerrar el día
  const cerrarCamion = (sobrLlenos, vacios) => {
    setStock(prev => {
      const s = JSON.parse(JSON.stringify(normStock(prev)));
      clavesStock.map(c => c.clave).forEach(k => {
        s.soderia[k] = (s.soderia[k] || 0) + (sobrLlenos[k] || 0);
        s.soderia_vacios[k] = (s.soderia_vacios[k] || 0) + (vacios[k] || 0);
        s.camion[k] = Math.max(0, (s.camion[k] || 0) - (sobrLlenos[k] || 0) - (vacios[k] || 0));
      });
      syncData({
        stock: s
      });
      return s;
    });
  };
  const [planillas, setPlanillas] = useLS("cat_planillas_v1", {});
  // Cargas de salida por día — declarado acá arriba para que estadoRef pueda incluirlo y viaje a Firebase
  const [cargasDia, setCargasDia] = useLS("cat_cargas_dia_v1", CARGA_DIA_DEFAULT);
  // Firebase — credentials embedded in SDK config above
  const apiKey = "firebase";
  const binId = "firebase";
  const [syncStatus, setSyncStatus] = useState("idle");
  const [ecToken, setEcToken] = useState(() => localStorage.getItem('lc_ec_token') || '');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingOfflineSync, setPendingOfflineSync] = useState(() => !!localStorage.getItem("sr_offline_pending"));
  const [cloudSetup, setCloudSetup] = useState(false);
  const [darkMode, setDarkMode] = useLS("cat_darkmode", false); // ya no controla el tema — ver 01-temas.js
  const [tabConfig, setTabConfig] = useState("stock");
  const [zonasReparto, setZonasReparto] = useLS("cat_zonas_v1", {});
  const [modalResumenDia, setModalResumenDia] = useState(null); // {dia, fechaKey}
  const [scaleIdx, setScaleIdx] = useLS("cat_scale_v1", 1); // 0=S 1=M 2=L 3=XL
  const SCALES = [0.82, 1.0, 1.18, 1.36];
  const SCALE_LABELS = ["S", "M", "L", "XL"];
  // NOTA: acá antes había un useEffect que pisaba las variables de color
  // con valores fijos escritos a mano cada vez que arrancaba la app —
  // chocaba de frente con el selector de temas de Configuración (que usa
  // TEMAS_LC en 01-temas.js) y podía "resetear" el tema elegido al recargar.
  // Se sacó: el color/modo ahora lo maneja SOLO aplicarTemaLC.
  // Al iniciar (y cada vez que volvés a la app), traer datos de la nube
  const {
    useEffect
  } = React;
  const ultimoFetchNubeRef = React.useRef(0);
  // Sello del último cambio de stock hecho EN ESTE dispositivo (ver bloque
  // "if (data.stock)" más abajo y syncData): protege ediciones locales
  // recién hechas para que un refetch de la nube que llega antes de que
  // termine de sincronizar no las pise (mismo problema que ya se resolvía
  // para clientes/ventas/planillas/noVisitas, pero stock quedaba afuera).
  const ultimoStockLocalRef = React.useRef(0);
  // ── MARCAS DE BORRADO COMPARTIDAS ────────────────────────────────────────
  // Entidades que llevan marca de borrado, y si la marca identifica por `id`
  // o por `clave` compuesta (noVisitas usa "clienteId|dia|fecha").
  const ENTIDADES_TOMBSTONE = [["ventas", false], ["clientes", false], ["productos", false], ["recordatorios", false], ["novisitas", true]];
  // Junta TODAS las marcas locales en una sola lista, con el formato que viaja
  // a Firestore. Es lo que se manda en syncData({tombstones: ...}).
  const juntarTombstonesLocales = () => {
    const out = [];
    ENTIDADES_TOMBSTONE.forEach(([ent, esClave]) => {
      try {
        JSON.parse(localStorage.getItem(`cat_${ent}_tombstone_v1`) || "[]").forEach(t => {
          const ref = esClave ? t.clave : t.id;
          if (ref == null) return;
          out.push({
            id: `${ent}__${ref}`,
            entidad: ent,
            ref: String(ref),
            esClave,
            ts: Number(t.ts) || 0
          });
        });
      } catch {}
    });
    return out;
  };
  // Aplica las marcas que vinieron de OTROS dispositivos: las suma a las claves
  // locales `cat_<entidad>_tombstone_v1`. Como los merges de más arriba ya leen
  // esas claves, con esto respetan solos los borrados hechos en otro equipo —
  // no hace falta tocar ningún merge. Solo AGREGA marcas, nunca borra datos por
  // su cuenta: lo que se elimina es lo que alguien borró a propósito.
  // Devuelve true si alguna marca local no estaba en la nube (hay que subirlas).
  const aplicarTombstonesRemotos = remotos => {
    const CUARENTA_CINCO_DIAS = 45 * 24 * 60 * 60 * 1000;
    const ahoraT = Date.now();
    // Pedido de Guillermo (2026-12-09): un cliente eliminado no puede volver
    // a aparecer NUNCA, ni aunque hayan pasado meses -- por eso la marca de
    // "clientes" borrados no vence (las demás entidades siguen venciendo a
    // los 45 días como antes).
    const vigente = t => t.entidad === "clientes" || ahoraT - (Number(t.ts) || 0) < CUARENTA_CINCO_DIAS;
    const listaRemota = (Array.isArray(remotos) ? remotos : []).filter(t => t && t.entidad && vigente(t));
    const porEntidad = {};
    listaRemota.forEach(t => {
      (porEntidad[t.entidad] = porEntidad[t.entidad] || []).push(t);
    });
    ENTIDADES_TOMBSTONE.forEach(([ent, esClave]) => {
      const key = `cat_${ent}_tombstone_v1`;
      try {
        const locales = JSON.parse(localStorage.getItem(key) || "[]").filter(vigente);
        const marcaDe = t => t.clave != null ? "c:" + t.clave : "i:" + t.id;
        const vistos = new Set(locales.map(marcaDe));
        let sumadas = 0;
        (porEntidad[ent] || []).forEach(t => {
          const nueva = esClave ? {
            clave: t.ref,
            ts: t.ts
          } : {
            id: t.ref,
            ts: t.ts
          };
          const m = marcaDe(nueva);
          if (vistos.has(m)) return;
          vistos.add(m);
          locales.push(nueva);
          sumadas++;
        });
        if (sumadas > 0) {
          localStorage.setItem(key, JSON.stringify(locales));
          console.log(`✓ ${sumadas} marca(s) de borrado de otro dispositivo aplicadas en ${ent}`);
        }
      } catch {}
    });
    // ¿Hay marcas locales que la nube todavía no tiene? Entonces hay que subirlas.
    const idsRemotos = new Set(listaRemota.map(t => String(t.id)));
    return juntarTombstonesLocales().some(t => !idsRemotos.has(String(t.id)));
  };
  // ── ENVÍO A EMMA CONTROL, CON REINTENTO ──────────────────────────────────
  // El envío del día se disparaba una sola vez, al salir el camión, y si
  // fallaba (sin señal en la calle, permisos, cuota) se perdía: el día ya
  // quedaba marcado como cerrado, así que esa condición no se volvía a cumplir
  // nunca. Ahora lo que se manda queda en una cola en este dispositivo y se
  // reintenta hasta que entre. Reenviar es seguro: los documentos van con id
  // fijo por fecha (lc_ing_<fecha>, lc_gas_<fecha>_<i>), así que sobreescriben
  // en vez de duplicar.
  const EC_COLA_KEY = "lc_ec_cola_v1";
  const leerColaEC = () => {
    try {
      const c = JSON.parse(localStorage.getItem(EC_COLA_KEY) || "[]");
      return Array.isArray(c) ? c : [];
    } catch {
      return [];
    }
  };
  const guardarColaEC = c => {
    try {
      localStorage.setItem(EC_COLA_KEY, JSON.stringify(c));
    } catch {}
  };
  // ── COBROS FUERA DE LA RUTA → EMMA CONTROL (13/12/2026) ──────────────────
  // Pedido de Guillermo: los cobros de deuda que se cargan desde la ficha del
  // cliente o desde Fiados pendientes (casi siempre transferencias que llegan
  // otro día) no llegaban a Emma Control si ese día no se guardaba una
  // planilla después de cargarlos (domingo, día sin reparto, o ya importado).
  // Ahora esos cobros quedan marcados con `_ecAparte` y cada uno se manda solo,
  // como un ingreso propio con la fecha en que se cobró. La planilla los sigue
  // MOSTRANDO igual que siempre, pero los descuenta de lo que manda a Emma
  // Control (enviarIngresosAControl, 07-menu.js), así no se cuentan dos veces.
  // Una transferencia se manda recién cuando está confirmada (llegó la plata).
  // Los cobros viejos (sin `_ecAparte`) no se tocan.
  const EC_COBROS_COLA_KEY = "lc_ec_cobros_cola_v1";
  const EC_COBROS_ENVIADOS_KEY = "lc_ec_cobros_enviados_v1";
  const leerJSONLocal = (k, def) => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return v == null ? def : v;
    } catch {
      return def;
    }
  };
  const procesarColaCobrosEC = async token => {
    if (!token || !window.enviarCobroAEmmaControl) return;
    // Un solo envío a la vez (al abrir la app se disparan dos juntos).
    if (window._lcCobrosECEnCurso) return;
    const cola = leerJSONLocal(EC_COBROS_COLA_KEY, []);
    if (!Array.isArray(cola) || cola.length === 0) return;
    window._lcCobrosECEnCurso = true;
    try {
      await enviarColaCobrosEC(token, cola);
    } finally {
      window._lcCobrosECEnCurso = false;
    }
  };
  const enviarColaCobrosEC = async (token, cola) => {
    const quedan = [];
    const enviados = leerJSONLocal(EC_COBROS_ENVIADOS_KEY, {});
    for (const item of cola) {
      let ok = false;
      try {
        ok = await window.enviarCobroAEmmaControl(token, item);
      } catch {
        ok = false;
      }
      if (ok) {
        // Lo que quedó en Emma Control para este cobro ("" = nada / borrado).
        enviados[String(item.id)] = {
          firma: item.borrar ? "" : item.firma,
          ts: Date.now()
        };
      } else quedan.push(item);
    }
    quedan.forEach(it => {
      it.intentos = (Number(it.intentos) || 0) + 1;
    });
    // Podar marcas de más de 6 meses para que la lista no crezca sin fin.
    const SEIS_MESES = 183 * 24 * 60 * 60 * 1000;
    Object.keys(enviados).forEach(k => {
      if (Date.now() - (Number(enviados[k] && enviados[k].ts) || 0) > SEIS_MESES) delete enviados[k];
    });
    // Releer la cola: mientras se enviaba pudo entrar un cobro nuevo o cambiar
    // uno. Se sacan solo las entradas que se mandaron tal cual estaban.
    const okFirma = {};
    cola.forEach(it => {
      if (!quedan.includes(it)) okFirma[String(it.id)] = it.firma + (it.borrar ? "|B" : "");
    });
    const reintentos = {};
    quedan.forEach(it => {
      reintentos[String(it.id)] = it;
    });
    const colaAhora = leerJSONLocal(EC_COBROS_COLA_KEY, []);
    const colaFinal = (Array.isArray(colaAhora) ? colaAhora : []).filter(it => okFirma[String(it.id)] !== it.firma + (it.borrar ? "|B" : "")).map(it => reintentos[String(it.id)] && reintentos[String(it.id)].firma === it.firma ? reintentos[String(it.id)] : it);
    try {
      localStorage.setItem(EC_COBROS_ENVIADOS_KEY, JSON.stringify(enviados));
      localStorage.setItem(EC_COBROS_COLA_KEY, JSON.stringify(colaFinal));
    } catch {}
    if (cola.length > quedan.length) console.log(`✅ Emma Control: ${cola.length - quedan.length} cobro(s) enviado(s)`);
  };
  // Procesa lo pendiente. Cada entrada sale de la cola SOLO si el envío confirmó.
  // Devuelve {motivo} para que "Guardar planilla" pueda avisar qué pasó:
  // "sin_codigo", "sin_conexion" o "procesado" (15/12/2026).
  const procesarColaEC = React.useCallback(async () => {
    const token = localStorage.getItem("lc_ec_token") || "";
    if (!token) return { motivo: "sin_codigo" };
    if (!window.enviarAEmmaControl) return { motivo: "sin_conexion" };
    if (!navigator.onLine) return { motivo: "sin_conexion" };
    const cola = leerColaEC();
    if (cola.length === 0) {
      await procesarColaCobrosEC(token);
      return { motivo: "procesado" };
    }
    const quedan = [];
    for (const item of cola) {
      let ok = false;
      try {
        ok = await window.enviarAEmmaControl(token, item.fecha, item.ingresos, item.gastos, item.dia);
      } catch {
        ok = false;
      }
      if (!ok) quedan.push({
        ...item,
        intentos: (Number(item.intentos) || 0) + 1
      });
    }
    guardarColaEC(quedan);
    await procesarColaCobrosEC(token);
    const enviados = cola.length - quedan.length;
    if (enviados > 0) console.log(`✅ Emma Control: ${enviados} día(s) enviado(s)`);
    if (quedan.length > 0) {
      console.warn(`⏳ Emma Control: ${quedan.length} día(s) sin enviar todavía —`, quedan.map(q => q.fecha).join(", "));
      // Avisar sólo cuando ya falló varias veces: no molestar por un corte breve.
      if (quedan.some(q => (Number(q.intentos) || 0) >= 3) && window.lcToast) {
        window.lcToast(`No se pudieron enviar ${quedan.length} día(s) a Emma Control. Se sigue reintentando.`, "warn", 5000);
      }
    }
    return { motivo: "procesado" };
  }, []);
  // Encola el día y trata de mandarlo ahora mismo.
  const encolarEnvioEC = (fecha, ingresos, gastos, dia) => {
    // Una sola entrada por planilla (fecha + día de ruta). Antes era una por
    // fecha, y dos rutas guardadas el mismo día se pisaban en la cola.
    const cola = leerColaEC().filter(x => !(x.fecha === fecha && (x.dia || "") === (dia || "")));
    cola.push({
      fecha,
      dia: dia || "",
      ingresos,
      gastos,
      intentos: 0,
      _ts: Date.now()
    });
    guardarColaEC(cola);
    return procesarColaEC().then(r => {
      const motivo = r && r.motivo;
      if (motivo === "sin_codigo" || motivo === "sin_conexion") return motivo;
      const sigue = leerColaEC().some(x => x.fecha === fecha && (x.dia || "") === (dia || ""));
      return sigue ? "pendiente" : "ok";
    }).catch(() => "pendiente");
  };
  // Lo usa el botón "Guardar planilla" (07-menu.js) para mandar a Emma Control
  // pasando por la cola, en vez de llamar a window.enviarAEmmaControl directo:
  // así, si el envío falla, el día no se pierde y se reintenta solo.
  window._lcEncolarEC = encolarEnvioEC;
  // Compara cada cobro `_ecAparte` con lo que ya se mandó a Emma Control desde
  // este dispositivo y encola solo lo que cambió: un cobro nuevo, un monto
  // editado, una transferencia confirmada (o desmarcada), un "pasar a
  // efectivo", o un cobro eliminado (se detecta por su marca de borrado, nunca
  // porque falte: el archivado automático saca ventas viejas del celular y eso
  // no es un borrado).
  React.useEffect(() => {
    const token = localStorage.getItem("lc_ec_token") || "";
    if (!token) return;
    const enviados = leerJSONLocal(EC_COBROS_ENVIADOS_KEY, {});
    const cola = leerJSONLocal(EC_COBROS_COLA_KEY, []);
    const enCola = {};
    (Array.isArray(cola) ? cola : []).forEach(x => {
      enCola[String(x.id)] = x;
    });
    const nuevos = [];
    const ultimaFirma = id => enCola[id] ? enCola[id].borrar ? "" : enCola[id].firma : enviados[id] ? enviados[id].firma : null;
    (ventas || []).forEach(v => {
      if (!v || !v._esCobro || !v._ecAparte || v.id == null || !v.fechaKey) return;
      const id = String(v.id);
      const monto = Math.round(Number(v.pagadoNum != null ? v.pagadoNum : v.neto) || 0);
      const esTr = v.pago === "transferencia";
      const vaAEC = monto > 0 && (!esTr || !!v.transConfirmada);
      const firma = vaAEC ? `${v.fechaKey}|${esTr ? "tr" : "ef"}|${monto}` : "";
      const previa = ultimaFirma(id);
      if (previa === firma || previa == null && firma === "") return;
      nuevos.push({
        id: v.id,
        fecha: v.fechaKey,
        monto,
        metodo: esTr ? "transferencia" : "efectivo",
        cliente: v.cliente || "",
        borrar: firma === "",
        firma
      });
    });
    // Cobros eliminados: tienen marca de borrado y algo mandado a Emma Control.
    const tomb = leerJSONLocal("cat_ventas_tombstone_v1", []);
    (Array.isArray(tomb) ? tomb : []).forEach(t => {
      const id = String(t && t.id);
      const previa = ultimaFirma(id);
      if (previa && !nuevos.some(n => String(n.id) === id)) nuevos.push({
        id: t.id,
        borrar: true,
        firma: ""
      });
    });
    if (nuevos.length === 0) return;
    const idsNuevos = new Set(nuevos.map(n => String(n.id)));
    const colaFinal = [...(Array.isArray(cola) ? cola : []).filter(x => !idsNuevos.has(String(x.id))), ...nuevos.map(n => ({
      ...n,
      intentos: 0
    }))];
    try {
      localStorage.setItem(EC_COBROS_COLA_KEY, JSON.stringify(colaFinal));
    } catch {}
    procesarColaEC();
  }, [ventas, ecToken]);
  // Reintento: al abrir la app, cuando vuelve la señal, y cada 5 minutos.
  React.useEffect(() => {
    procesarColaEC();
    const alVolverSenal = () => procesarColaEC();
    window.addEventListener("online", alVolverSenal);
    const cada5 = setInterval(procesarColaEC, 5 * 60 * 1000);
    return () => {
      window.removeEventListener("online", alVolverSenal);
      clearInterval(cada5);
    };
  }, [procesarColaEC]);
  const traerDeLaNube = React.useCallback(forzar => {
    if (!apiKey || !binId) return;
    const ahora = Date.now();
    if (!forzar && ahora - ultimoFetchNubeRef.current < 15000) return; // evita llamadas duplicadas (visibilitychange+focus)
    ultimoFetchNubeRef.current = ahora;
    setSyncStatus("loading");
    cloudLoad().then(function (data) {
      if (!data) {
        setSyncStatus("idle");
        return;
      }
      // ── Marcas de borrado de OTROS dispositivos ──────────────────────────
      // Va PRIMERO, antes de cualquier merge: cada merge lee las claves
      // `cat_<entidad>_tombstone_v1` de localStorage para no revivir lo que se
      // borró, así que sumando acá las marcas ajenas, todos los merges de abajo
      // respetan solos los borrados hechos en el celular (o en la PC).
      // Sin esto, un registro borrado en un equipo "faltaba" en la nube para el
      // otro, que lo tomaba por nuevo y lo volvía a subir — el caso de los
      // recordatorios que reaparecían.
      try {
        if (aplicarTombstonesRemotos(data.tombstones)) {
          // Este equipo tiene marcas que la nube todavía no conoce (p. ej. las
          // de antes de esta versión): compartirlas para que el otro deje de revivir.
          setTimeout(() => syncData({
            tombstones: juntarTombstonesLocales()
          }), 2500);
        }
      } catch (e) {
        console.warn("Marcas de borrado:", e);
      }
      // ═══════════════════════════════════════════════════════════════════
      // LEER ESTO ANTES DE TOCAR CUALQUIER MERGE DE ACÁ ABAJO
      // ═══════════════════════════════════════════════════════════════════
      // Patrón que se repite para clientes/ventas/planillas/noVisitas: al
      // cargar de la nube, en vez de PISAR el array local con el de la nube
      // (lo que perdía cambios recientes si el refetch llegaba antes de
      // terminar de sincronizar), se compara registro por registro usando
      // el timestamp `_upd` de cada uno, y gana el más nuevo.
      //
      // REGLA DE ORO: la comparación debe ser SIEMPRE con > estricto, nunca
      // con >=. Un empate (misma marca de tiempo) significa que ese registro
      // YA está sincronizado sin cambios — tratarlo como "cambio" hace que
      // se re-suba de nuevo cada vez que la app carga, aunque no haya pasado
      // nada. Esto pasó de verdad: un typo de >= en el merge de noVisitas
      // hizo que 1027 marcas se re-sincronizaran en cada apertura de la app,
      // agotando la cuota gratuita de Firestore en un día (julio 2026).
      // Si algún día la cuota se agota sin explicación, ACÁ es el primer
      // lugar para revisar — buscar cualquier ">=" y confirmar que debería
      // ser ">".
      // ═══════════════════════════════════════════════════════════════════
      // ── Clientes: MERGEAR en vez de sobreescribir (igual que ventas) ──────
      // Antes esto pisaba el array entero con lo de la nube, perdiendo saldos
      // recién actualizados localmente si el refetch llegaba antes de que
      // terminara de sincronizar (foco de la app, otro dispositivo, etc.)
      if (data.clientes?.length) {
        const clientesLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_clientes_v3") || "[]");
          } catch {
            return [];
          }
        })();
        const porIdCli = {};
        (data.clientes || []).forEach(c => {
          porIdCli[c.id] = c;
        }); // base: lo de la nube
        // "Vistos en la nube alguna vez": para distinguir un cliente GENUINAMENTE
        // nuevo (creado en este aparato, todavía no llegó a subirse) de un
        // cliente que se borró en OTRO aparato. Antes, si faltaba de la nube se
        // asumía siempre "solo local → lo agrego", lo que resucitaba clientes
        // borrados desde otro celular/PC cada vez que este aparato sincronizaba
        // (y encima los volvía a subir, deshaciendo el borrado para todos).
        let vistosNubeCli = [];
        try {
          vistosNubeCli = JSON.parse(localStorage.getItem("cat_clientes_vistos_nube_v1") || "[]");
        } catch {}
        const vistosNubeSet = new Set(vistosNubeCli);
        let cambiosLocalesCli = 0;
        let resucitadosEvitados = 0;
        clientesLocales.forEach(c => {
          const enNube = porIdCli[c.id];
          if (!enNube) {
            if (vistosNubeSet.has(c.id)) {
              // Ya lo habíamos visto confirmado en la nube antes, y ahora no
              // está: se borró en otro aparato. No lo resucitamos.
              resucitadosEvitados++;
              return;
            }
            porIdCli[c.id] = c;
            cambiosLocalesCli++;
            return;
          } // solo en local, nunca visto en la nube → recién creado, lo agrego
          const uL = Number(c._upd) || 0,
            uN = Number(enNube._upd) || 0;
          if (uL > uN) {
            porIdCli[c.id] = c;
            cambiosLocalesCli++;
          } // gana el más nuevo
        });
        // Tombstones: cliente borrado localmente que la nube todavía tenía.
        let cambiosTombstoneCli = 0;
        try {
          const tombCli = JSON.parse(localStorage.getItem("cat_clientes_tombstone_v1") || "[]");
          tombCli.forEach(t => {
            const enNubeT = porIdCli[t.id];
            if (enNubeT && t.ts >= (Number(enNubeT._upd) || 0)) {
              delete porIdCli[t.id];
              cambiosTombstoneCli++;
            }
          });
        } catch {}
        // Actualizar la lista de "vistos en la nube" con lo que la nube tiene
        // AHORA MISMO (confirmado), para la próxima sincronización.
        try {
          localStorage.setItem("cat_clientes_vistos_nube_v1", JSON.stringify((data.clientes || []).map(c => c.id)));
        } catch {}
        if (resucitadosEvitados > 0) {
          console.log("Merge: " + resucitadosEvitados + " clientes borrados en otro aparato, no se resucitan.");
        }
        const mergedCli = Object.values(porIdCli);
        setClientes(mergedCli);
        if (cambiosTombstoneCli > 0) {
          console.log("Merge: " + cambiosTombstoneCli + " clientes borrados localmente que la nube todavía tenía, re-sincronizando el borrado...");
          setTimeout(() => syncData({
            clientes: mergedCli
          }), 2000);
        }
        if (cambiosLocalesCli > 0) {
          console.log("Merge: " + cambiosLocalesCli + " clientes locales más nuevos que Firebase, sincronizando...");
          setTimeout(() => syncData({
            clientes: mergedCli
          }), 2000);
        }
      }
      // ── Ventas: MERGEAR en vez de sobreescribir ──────────────────────────
      // Si el celular tenía ventas no sincronizadas, no las pisamos con Firebase
      if (data.ventas?.length) {
        const ventasLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_ventas_v3") || "[]");
          } catch {
            return [];
          }
        })();
        // ── MERGE INTELIGENTE: por cada venta, quedarse con la versión MÁS NUEVA ──
        // Se compara el sello _upd (última modificación). Si empatan (o son datos
        // viejos sin sello), se prioriza la transferencia YA confirmada para no revivirla.
        const porId = {};
        (data.ventas || []).forEach(v => {
          porId[v.id] = v;
        }); // base: lo de la nube
        let cambiosLocales = 0;
        ventasLocales.forEach(v => {
          const enNube = porId[v.id];
          if (!enNube) {
            porId[v.id] = v;
            cambiosLocales++;
            return;
          } // solo en local → la agrego
          const uL = Number(v._upd) || 0,
            uN = Number(enNube._upd) || 0;
          const ganaLocal = uL !== uN ? uL > uN // gana la más nueva
          : !!v.transConfirmada && !enNube.transConfirmada; // empate → no revivir una confirmada
          if (ganaLocal) {
            porId[v.id] = v;
            cambiosLocales++;
          }
        });
        // ── Tombstones: honrar ventas BORRADAS localmente ──────────────────
        // El merge de arriba solo sabe agregar ("está en local pero no en la
        // nube → la sumo"). No tenía forma de representar un borrado: si vos
        // borrabas una venta pero la nube todavía tenía la copia vieja (no
        // llegó a sincronizar antes del próximo refetch), esa venta volvía
        // sola — quedaba "no puedo eliminar una venta". Ahora eliminarVenta
        // deja un tombstone (id + cuándo se borró) y acá se respeta: si la
        // nube trae un id que borramos DESPUÉS de su _upd, no se reincorpora.
        let cambiosTombstone = 0;
        try {
          const tomb = JSON.parse(localStorage.getItem("cat_ventas_tombstone_v1") || "[]");
          tomb.forEach(t => {
            const enNubeT = porId[t.id];
            if (enNubeT && t.ts >= (Number(enNubeT._upd) || 0)) {
              delete porId[t.id];
              cambiosTombstone++;
            }
          });
        } catch {}
        const merged = Object.values(porId);
        setVentasRaw(merged);
        // Si el celular tenía versiones más nuevas que la nube, sincronizarlas ahora
        if (cambiosTombstone > 0) {
          console.log("Merge: " + cambiosTombstone + " ventas borradas localmente que la nube todavía tenía, re-sincronizando el borrado...");
          setTimeout(() => syncData({
            ventas: merged
          }), 2000);
        }
        if (cambiosLocales > 0) {
          console.log("Merge: " + cambiosLocales + " ventas locales más nuevas que Firebase, sincronizando...");
          setTimeout(() => syncData({
            ventas: merged
          }), 2000);
        }
      }
      // ── Planillas: MERGEAR por día en vez de sobreescribir ────────────────
      // Mismo problema que tenía clientes: si el refetch llegaba antes de que
      // terminara de sincronizar un cambio (ej. "Llenos" recién tipeado),
      // se perdía. Comparamos _upd por cada día y nos quedamos con el más nuevo.
      if (data.planillas) {
        const planillasLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_planillas_v1") || "{}");
          } catch {
            return {};
          }
        })();
        const merged = {
          ...data.planillas
        };
        let cambiosLocalesPla = 0;
        Object.keys(planillasLocales).forEach(dia => {
          const loc = planillasLocales[dia];
          const nub = merged[dia];
          if (!nub) {
            merged[dia] = loc;
            cambiosLocalesPla++;
            return;
          }
          const uL = Number(loc?._upd) || 0,
            uN = Number(nub?._upd) || 0;
          if (uL > uN) {
            merged[dia] = loc;
            cambiosLocalesPla++;
          }
        });
        setPlanillas(merged);
        if (cambiosLocalesPla > 0) {
          console.log("Merge: " + cambiosLocalesPla + " planillas locales más nuevas que Firebase, sincronizando...");
          setTimeout(() => syncData({
            planillas: merged
          }), 2000);
        }
      }
      // ── Stock: no pisar si la edición local es más nueva que lo que trajo la nube ──
      // Antes esto reemplazaba stock entero SIEMPRE que llegaba de Firebase,
      // sin comparar nada (a diferencia de clientes/ventas/planillas, que sí
      // mergean por _upd). Resultado: un ajuste manual de stock (o el cierre
      // del día) podía desaparecer sin aviso si un refetch de la nube — por
      // volver a la app, cambiar de pestaña, u otro dispositivo — llegaba
      // antes de terminar de sincronizar. Ahora se compara igual que el resto.
      if (data.stock) {
        const ds = data.stock;
        const normStockIn = ds.soderia ? ds : {
          soderia: {
            sifon: ds.sifon || 0,
            bidon10: ds.bidon10 || 0,
            bidon20: ds.bidon20 || 0
          },
          casa: {
            sifon: 0,
            bidon10: 0,
            bidon20: 0
          },
          camion: {
            sifon: 0,
            bidon10: 0,
            bidon20: 0
          }
        };
        const remoteUpdStock = Number(ds._upd) || 0;
        if (ultimoStockLocalRef.current > remoteUpdStock) {
          console.log("Merge: stock local más nuevo que Firebase, sincronizando...");
          setTimeout(() => syncData({
            stock: estadoRef.current.stock
          }), 2000);
        } else {
          setStock(normStockIn);
        }
      }
      // ── Productos: MERGEAR por id + _upd (antes se pisaba entero) ──────
      // Un cambio de precio recién guardado podía perderse si un refetch
      // llegaba antes de terminar de sincronizar.
      if (data.productos?.length) {
        const productosLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_productos_v3") || "[]");
          } catch {
            return [];
          }
        })();
        const porIdProd = {};
        (data.productos || []).forEach(p => {
          porIdProd[p.id] = p;
        });
        let cambiosLocalesProd = 0;
        productosLocales.forEach(p => {
          const enNube = porIdProd[p.id];
          if (!enNube) {
            porIdProd[p.id] = p;
            cambiosLocalesProd++;
            return;
          }
          const uL = Number(p._upd) || 0,
            uN = Number(enNube._upd) || 0;
          if (uL > uN) {
            porIdProd[p.id] = p;
            cambiosLocalesProd++;
          }
        });
        let cambiosTombstoneProd = 0;
        try {
          const tombProd = JSON.parse(localStorage.getItem("cat_productos_tombstone_v1") || "[]");
          tombProd.forEach(t => {
            const enNubeT = porIdProd[t.id];
            if (enNubeT && t.ts >= (Number(enNubeT._upd) || 0)) {
              delete porIdProd[t.id];
              cambiosTombstoneProd++;
            }
          });
        } catch {}
        const mergedProd = Object.values(porIdProd);
        setProductos(mergedProd);
        if (cambiosTombstoneProd > 0) {
          console.log("Merge: " + cambiosTombstoneProd + " productos borrados localmente que la nube todavía tenía, re-sincronizando el borrado...");
          setTimeout(() => syncData({
            productos: mergedProd
          }), 2000);
        }
        if (cambiosLocalesProd > 0) {
          console.log("Merge: " + cambiosLocalesProd + " productos locales más nuevos que Firebase, sincronizando...");
          setTimeout(() => syncData({
            productos: mergedProd
          }), 2000);
        }
      }
      // ── Perdidas: MERGEAR por id + _upd (antes no se sincronizaba nada) ──
      // Registro append-only (nunca se edita ni se borra desde la UI), así
      // que alcanza con unir por id sin necesitar tombstones.
      if (data.perdidas?.length) {
        const perdidasLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_perdidas_v1") || "[]");
          } catch {
            return [];
          }
        })();
        const porIdPerd = {};
        (data.perdidas || []).forEach(p => {
          porIdPerd[p.id] = p;
        });
        let cambiosLocalesPerd = 0;
        perdidasLocales.forEach(p => {
          const enNube = porIdPerd[p.id];
          if (!enNube) {
            porIdPerd[p.id] = p;
            cambiosLocalesPerd++;
            return;
          }
          const uL = Number(p._upd) || 0,
            uN = Number(enNube._upd) || 0;
          if (uL > uN) {
            porIdPerd[p.id] = p;
            cambiosLocalesPerd++;
          }
        });
        const mergedPerd = Object.values(porIdPerd);
        setPerdidas(mergedPerd);
        if (cambiosLocalesPerd > 0) {
          console.log("Merge: " + cambiosLocalesPerd + " pérdidas locales más nuevas, sincronizando...");
          setTimeout(() => syncData({
            perdidas: mergedPerd
          }), 2000);
        }
      }
      // ── Días salteados: MERGEAR por id (append-only, igual que perdidas) ──
      if (data.diasSalteados?.length) {
        const salteadosLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_dias_salteados_v1") || "[]");
          } catch {
            return [];
          }
        })();
        const porIdSalt = {};
        (data.diasSalteados || []).forEach(s => {
          porIdSalt[s.id] = s;
        });
        let cambiosLocalesSalt = 0;
        salteadosLocales.forEach(s => {
          if (!porIdSalt[s.id]) {
            porIdSalt[s.id] = s;
            cambiosLocalesSalt++;
          }
        });
        const mergedSalt = Object.values(porIdSalt);
        setDiasSalteados(mergedSalt);
        if (cambiosLocalesSalt > 0) {
          console.log("Merge: " + cambiosLocalesSalt + " días salteados locales más nuevos, sincronizando...");
          setTimeout(() => syncData({
            diasSalteados: mergedSalt
          }), 2000);
        }
      }
      // ── Creditos sodería: MERGEAR por id + _upd (mismo criterio que perdidas) ──
      if (data.creditosSoderia?.length) {
        const creditosLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_creditos_soderia_v1") || "[]");
          } catch {
            return [];
          }
        })();
        const porIdCred = {};
        (data.creditosSoderia || []).forEach(c => {
          porIdCred[c.id] = c;
        });
        let cambiosLocalesCred = 0;
        creditosLocales.forEach(c => {
          const enNube = porIdCred[c.id];
          if (!enNube) {
            porIdCred[c.id] = c;
            cambiosLocalesCred++;
            return;
          }
          const uL = Number(c._upd) || 0,
            uN = Number(enNube._upd) || 0;
          if (uL > uN) {
            porIdCred[c.id] = c;
            cambiosLocalesCred++;
          }
        });
        const mergedCred = Object.values(porIdCred);
        setCreditosSoderia(mergedCred);
        if (cambiosLocalesCred > 0) {
          console.log("Merge: " + cambiosLocalesCred + " créditos sodería locales más nuevos, sincronizando...");
          setTimeout(() => syncData({
            creditosSoderia: mergedCred
          }), 2000);
        }
      }
      // ── dispMovs y prospectos: MERGEAR por id + _upd ─────────────────────
      // Los dos se SUBÍAN pero nunca se BAJABAN, así que cada equipo veía sólo
      // lo suyo. Peor con dispMovs, que encima ni siquiera subía. Mismo
      // criterio append-only que pérdidas: unir por id, gana el _upd más nuevo.
      const _mergeSimple = (deLaNube, claveLS, setter, campoSync, etiqueta) => {
        if (!deLaNube || !deLaNube.length) return;
        let locales = [];
        try {
          locales = JSON.parse(localStorage.getItem(claveLS) || "[]");
        } catch (e) {
          locales = [];
        }
        const porId = {};
        deLaNube.forEach(it => {
          if (it && it.id != null) porId[it.id] = it;
        });
        let nuevosLocales = 0;
        locales.forEach(it => {
          if (!it || it.id == null) return;
          const enNube = porId[it.id];
          if (!enNube) {
            porId[it.id] = it;
            nuevosLocales++;
            return;
          }
          if ((Number(it._upd) || 0) > (Number(enNube._upd) || 0)) {
            porId[it.id] = it;
            nuevosLocales++;
          }
        });
        const merged = Object.values(porId);
        setter(merged);
        if (nuevosLocales > 0) {
          console.log("Merge: " + nuevosLocales + " " + etiqueta + " locales más nuevos, sincronizando...");
          setTimeout(() => syncData({
            [campoSync]: merged
          }), 2000);
        }
      };
      _mergeSimple(data.dispMovs, "cat_dispmovs_v1", setDispMovs, "dispMovs", "movimientos de dispenser");
      _mergeSimple(data.movStock, "cat_movstock_v1", setMovStock, "movStock", "movimientos de stock");
      _mergeSimple(data.auditoria, "cat_auditoria_v1", setAuditoria, "auditoria", "auditoría de cambios");
      _mergeSimple(data.prospectos, "cat_prospectos_v1", setProspectos, "prospectos", "prospectos");
      _mergeSimple(data.promociones, "cat_promociones_v1", setPromociones, "promociones", "promociones");
      // ── noVisitas: MERGEAR en vez de sobreescribir (mismo problema que clientes/planillas) ──
      // Acá vive "No está" / "No quiere" / "Saltar". Sin esto, una marca recién
      // hecha podía desaparecer si llegaba un refetch antes de terminar de sincronizar
      // — el cliente "revivía" en la lista de pendientes sin haber vuelto a pasar.
      if (data.noVisitas) {
        const noVisitasLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_novisitas_v1") || "[]");
          } catch {
            return [];
          }
        })();
        const clave = v => `${v.clienteId}|${v.dia}|${v.fecha}`;
        const porClaveNV = {};
        (data.noVisitas || []).forEach(v => {
          porClaveNV[clave(v)] = v;
        }); // base: lo de la nube
        let cambiosLocalesNV = 0;
        noVisitasLocales.forEach(v => {
          const k = clave(v);
          const enNube = porClaveNV[k];
          if (!enNube) {
            porClaveNV[k] = v;
            cambiosLocalesNV++;
            return;
          }
          const uL = Number(v._upd) || 0,
            uN = Number(enNube._upd) || 0;
          if (uL > uN) {
            porClaveNV[k] = v;
            cambiosLocalesNV++;
          } // gana el más nuevo (empate = sin cambio real)
        });
        // Tombstones: mismo problema que tenían las ventas — "Desmarcar" borra
        // una marca localmente, pero si la nube todavía tiene la copia vieja
        // (no llegó a sincronizar antes del próximo refetch), volvía sola.
        let cambiosTombstoneNV = 0;
        try {
          const tombNV = JSON.parse(localStorage.getItem("cat_novisitas_tombstone_v1") || "[]");
          tombNV.forEach(t => {
            const enNubeT = porClaveNV[t.clave];
            if (enNubeT && t.ts >= (Number(enNubeT._upd) || 0)) {
              delete porClaveNV[t.clave];
              cambiosTombstoneNV++;
            }
          });
        } catch {}
        const mergedNV = Object.values(porClaveNV);
        setNoVisitas(mergedNV);
        if (cambiosTombstoneNV > 0) {
          console.log("Merge: " + cambiosTombstoneNV + " marcas de visita borradas localmente (Desmarcar) que la nube todavía tenía, re-sincronizando el borrado...");
          setTimeout(() => syncData({
            noVisitas: mergedNV
          }), 2000);
        }
        if (cambiosLocalesNV > 0) {
          console.log("Merge: " + cambiosLocalesNV + " marcas de visita locales más nuevas que Firebase, sincronizando...");
          setTimeout(() => syncData({
            noVisitas: mergedNV
          }), 2000);
        }
      }
      if (data.recordatorios?.length) {
        const recLocales = (() => {
          try {
            return JSON.parse(localStorage.getItem("cat_recordatorios_v1") || "[]");
          } catch {
            return [];
          }
        })();
        const porId = {};
        (data.recordatorios || []).forEach(r => {
          porId[r.id] = r;
        });
        let cambiosLocalesRec = 0;
        recLocales.forEach(r => {
          const enNube = porId[r.id];
          if (!enNube) {
            porId[r.id] = r;
            cambiosLocalesRec++;
            return;
          }
          const uL = Number(r._upd) || 0,
            uN = Number(enNube._upd) || 0;
          const ganaLocal = uL !== uN ? uL > uN : !!r.confirmado && !enNube.confirmado;
          if (ganaLocal) {
            porId[r.id] = r;
            cambiosLocalesRec++;
          }
        });
        let cambiosTombstoneRec = 0;
        try {
          const tombRec = JSON.parse(localStorage.getItem("cat_recordatorios_tombstone_v1") || "[]");
          tombRec.forEach(t => {
            const enNubeT = porId[t.id];
            if (enNubeT && t.ts >= (Number(enNubeT._upd) || 0)) {
              delete porId[t.id];
              cambiosTombstoneRec++;
            }
          });
        } catch {}
        const mergedRec = Object.values(porId);
        setRecordatorios(mergedRec);
        if (cambiosTombstoneRec > 0) setTimeout(() => syncData({
          recordatorios: mergedRec
        }), 2000);
        if (cambiosLocalesRec > 0) setTimeout(() => syncData({
          recordatorios: mergedRec
        }), 2000);
      }
      // Código de vinculación con Emma Control: si este equipo no lo tiene y la
      // nube sí, adoptarlo — así alcanza con vincular una sola vez, desde
      // cualquier dispositivo. Si acá ya hay uno cargado, NO se pisa.
      if (typeof data.ecToken === "string") window._lcEcTokenNube = data.ecToken;
      if (data.ecToken && !localStorage.getItem('lc_ec_token')) {
        localStorage.setItem('lc_ec_token', data.ecToken);
        setEcToken(data.ecToken);
        console.log("✓ Código de Emma Control recibido de otro dispositivo");
      }
      if (data.mantVeh?.length) localStorage.setItem("cat_mant_vehiculo_v1", JSON.stringify(_lcDedupMantVeh(data.mantVeh)));
      if (data.costosVehiculo?.length) localStorage.setItem("cat_costos_vehiculo_v1", JSON.stringify(data.costosVehiculo));
      if (data.casaUbicacion) localStorage.setItem("cat_casa_ubicacion_v1", JSON.stringify(data.casaUbicacion));
      if (data.horaAvisoCierre) localStorage.setItem("lc_hora_notif_cierre", data.horaAvisoCierre);
      if (data.horasAvisoTrans) localStorage.setItem("lc_horas_notif_trans", JSON.stringify(data.horasAvisoTrans));
      if (data.diasAvisoMant) localStorage.setItem("lc_dias_notif_mant", data.diasAvisoMant.join(','));
      if (data.histPrecios?.length) localStorage.setItem("lc_hist_precios", JSON.stringify(data.histPrecios));
      if (data.zonasReparto && Object.keys(data.zonasReparto).length) setZonasReparto(data.zonasReparto);
      if (data.cargasDia && Object.keys(data.cargasDia).length) setCargasDia(data.cargasDia);
      setSyncStatus("saved");
      setTimeout(() => setSyncStatus("idle"), 2000);
    });
  }, [apiKey, binId]);
  useEffect(() => {
    traerDeLaNube(); // al montar
    const onVisible = () => {
      if (document.visibilityState === "visible") traerDeLaNube();
    };
    const onFocus = () => traerDeLaNube();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [traerDeLaNube]);

  // Sync en tiempo real: escucha cambios en Firestore desde otros dispositivos
  const ultimoUpdRemotoRef = React.useRef(null);
  useEffect(() => {
    if (!window.db) return;
    // NUEVO ESQUEMA: los datos ya no viven en un doc único, sino en una
    // colección por entidad. Poner un onSnapshot sobre CADA colección haría
    // que cada apertura leyera colecciones enteras (clientes/ventas) — justo
    // el gasto de cuota que se quiere evitar. En su lugar, cloudSave escribe
    // un "pulso" en meta/pulse cada vez que guarda algo; escuchamos ESE doc
    // (1 solo) y, ante un cambio de otro dispositivo, traemos por colección.
    const unsub = window.db.collection("meta").doc("pulse").onSnapshot({
      includeMetadataChanges: true
    }, snap => {
     if (!snap.exists || snap.metadata.hasPendingWrites) return; // ignora el eco de nuestro propio guardado (fase local)
      const upd = snap.data()._upd;
      if (upd && upd !== ultimoUpdRemotoRef.current) {
        const esPrimera = ultimoUpdRemotoRef.current === null;
        // ¿Es el eco de un guardado NUESTRO? Se consulta la lista de los últimos
        // pulsos propios, no sólo el último: un merge puede disparar varios
        // guardados seguidos, y con una sola variable los ecos de los anteriores
        // se tomaban por "otro dispositivo" y provocaban un refetch que a su vez
        // generaba más guardados (bucle que consumía la cuota de Firestore).
        const esPropio = upd === window._lcUltimoPulsoPropio || Array.isArray(window._lcPulsosPropios) && window._lcPulsosPropios.indexOf(upd) !== -1;
        ultimoUpdRemotoRef.current = upd;
        if (!esPrimera && !esPropio) traerDeLaNube(true); // cambio real de OTRO dispositivo → recién ahí traer
      }
    }, err => console.warn("Listener Firestore:", err));
    return () => unsub();
  }, [traerDeLaNube]);

  // ── MIGRACIÓN única del esquema viejo (lc2/config chunked) al nuevo ────────
  // Corre una sola vez, después de que hay sesión. Pregunta con el modal propio
  // (no confirm nativo) y hace backup automático antes de copiar.
  React.useEffect(() => {
    if (!window.migrarDatosLegacy) return;
    let vivo = true;
    (window._authReady || Promise.resolve()).then(function () {
      if (!vivo) return;
      window.migrarDatosLegacy(function () {
        return window.lcConfirm("Se detectaron datos en formato antiguo. ¿Migrar ahora? Se hace backup automático.", {
          titulo: "Migración de datos",
          okText: "Migrar ahora",
          cancelText: "Ahora no"
        });
      }, function (msg) {
        if (window.lcToast) window.lcToast(msg, "info", 4000);
      }).then(function (res) {
        if (res && res.migrada) {
          if (window.lcToast) window.lcToast("Migración completa. Copia de seguridad guardada.", "ok", 4500);
          traerDeLaNube(true);
        } else if (res && res.error) {
          if (window.logError) window.logError("migración", res.error);
        }
      });
    });
    return () => {
      vivo = false;
    };
  }, []);

  // Ref para el guard anti doble-tap en registrarVenta
  const ultimoRegistroRef = React.useRef({
    firma: null,
    ts: 0
  });
  // Mismo tipo de guard, para no restar/editar el saldo dos veces si el cartel
  // de confirmación tarda en desaparecer y se vuelve a tocar Eliminar/Editar.
  const ultimoBorradoRef = React.useRef({
    id: null,
    ts: 0
  });
  // "Deshacer" para venta eliminada — guarda lo justo para poder revertir:
  // las ventas borradas (para reponerlas tal cual estaban) y el ajuste de
  // saldo que hay que devolver. Se limpia solo a los 8s si no se usa.
  const [deshacerVenta, setDeshacerVenta] = React.useState(null); // {ventasBorradas, clienteId, ajusteTotal, ts}
  const deshacerTimerRef = React.useRef(null);
  const ultimoEditadoRef = React.useRef({
    firma: null,
    ts: 0
  });
  const ultimoClienteBorradoRef = React.useRef({
    id: null,
    ts: 0
  });

  // Ref siempre actualizado — evita datos viejos en el debounce
  const estadoRef = React.useRef({
    clientes,
    ventas,
    planillas,
    stock: stockNorm,
    productos,
    noVisitas,
    recordatorios,
    cargasDia,
    dispMovs,
    prospectos,
    promociones
  });
  React.useEffect(() => {
    estadoRef.current = {
      clientes,
      ventas,
      planillas,
      stock: stockNorm,
      productos,
      noVisitas,
      recordatorios,
      zonasReparto,
      cargasDia,
      perdidas,
      diasSalteados,
      // Faltaban acá: por eso no entraban ni al respaldo manual descargable
      // ni a lo que "Restaurar" vuelve a subir a la nube.
      dispMovs,
      prospectos,
      promociones,
      creditosSoderia
    };
  });

  // ── AUTO-BACKUP mejorado ────────────────────────────────────────────────
  // Guarda cada 10 minutos (no solo al arrancar) y mantiene los últimos 3 días.
  // OJO: antes dependía de [clientes,ventas,planillas], así que se re-disparaba
  // cada vez que cambiaba CUALQUIER dato (no solo cada 10 minutos) — ahora lee
  // siempre el dato más fresco desde estadoRef, y el efecto corre una sola vez.
  React.useEffect(() => {
    const hacerBackup = () => {
      try {
        const hoy = new Date().toLocaleDateString("en-CA");
        const {
          clientes: cl,
          ventas: ve,
          planillas: pl
        } = estadoRef.current;
        const payload = JSON.stringify({
          clientes: cl,
          ventas: ve,
          planillas: pl
        });
        // PRIMERO limpiar, DESPUÉS escribir. Antes era al revés, y ahí estaba
        // el problema: cuando el equipo se llenaba, el setItem tiraba error,
        // el catch se lo comía y la limpieza —que era justo lo que liberaba
        // lugar— nunca llegaba a correr. El espacio no se recuperaba más.
        //
        // Además se guarda UNA sola copia (la del día), no tres. Eran tres
        // copias enteras de clientes+ventas+planillas compitiendo con los
        // datos de verdad por los mismos 5 MB del navegador; el respaldo real
        // es la nube y el JSON que te descargás, no esto.
        const viejos = Object.keys(localStorage).filter(k => k.startsWith("lc_backup_") && k !== "lc_backup_" + hoy);
        viejos.forEach(k => localStorage.removeItem(k));
        try {
          localStorage.setItem("lc_backup_" + hoy, payload);
        } catch (e) {
          // No entró ni sacando los viejos: el backup del día se borra para
          // no dejar una copia a medias ocupando lugar, y los datos de verdad
          // siguen teniendo todo el espacio para ellos.
          localStorage.removeItem("lc_backup_" + hoy);
          console.warn("Auto-backup: no hay lugar, se omite esta vuelta.", e);
          return;
        }
        localStorage.setItem("lc_ultimo_backup", hoy);
        console.log("Auto-backup guardado:", hoy, new Date().toLocaleTimeString());
      } catch (e) {
        console.warn("Auto-backup falló:", e);
      }
    };
    hacerBackup(); // inmediato al cargar
    const intervalo = setInterval(hacerBackup, 10 * 60 * 1000); // cada 10 minutos
    return () => clearInterval(intervalo);
  }, []);

  // Descarga un archivo JSON al PC — usado por la limpieza automática de
  // abajo, para que quede un registro a mano además del que se guarda en
  // Firebase (por si algún día hace falta mirarlo sin entrar a la nube).
  const _descargarArchivoLC = (nombre, contenido) => {
    try {
      const blob = new Blob([JSON.stringify(contenido, null, 2)], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (e) {
      console.warn("No se pudo descargar el archivo de respaldo:", e);
    }
  };

  // ── Cuánto espacio del navegador está usado (0 a 1) ─────────────────────
  // localStorage da ~5 MB y no avisa cuando se llena: los guardados empiezan a
  // fallar en silencio (todos los setItem de la app están en try/catch vacíos).
  const _usoLocalStorage = () => {
    try {
      let total = 0;
      for (const k in localStorage) {
        if (localStorage.hasOwnProperty(k)) total += (localStorage[k] || "").length * 2;
      }
      return total / (5 * 1024 * 1024);
    } catch {
      return 0;
    }
  };
  // Meses de historial a conservar en el dispositivo, según lo apretado que esté
  // el espacio. Antes era fijo en 3 meses, y tres meses de reparto real (~1300
  // ventas) ya no entran en 5 MB: el archivado no tenía nada "viejo" que sacar y
  // el espacio se llenaba igual. Lo archivado NO se pierde: va a Firebase
  // (archivo_ventas / archivo_novisitas) y se descarga una copia en JSON.
  const _mesesHistorialLocal = () => {
    const uso = _usoLocalStorage();
    if (uso > 0.85) return 1;
    if (uso > 0.7) return 2;
    return 3;
  };

  // ── LIMPIEZA AUTOMÁTICA de ventas antiguas ──────────────────────────────
  // Archiva a Firebase y elimina localmente las ventas más viejas que la
  // ventana calculada arriba.
  React.useEffect(() => {
    if (!ventas.length) return;
    const hoy = new Date();
    const meses = _mesesHistorialLocal();
    const limite = new Date(hoy.getFullYear(), hoy.getMonth() - meses, hoy.getDate());
    const limiteKey = limite.toLocaleDateString("en-CA");
    // Si ya archivamos hasta esta fecha (o más allá) antes, no repetir — esto
    // es lo que evitaba que la descarga se disparara de nuevo en cada apertura
    // cuando la nube no llegaba a guardar la versión "limpia" a tiempo.
    const yaHasta = localStorage.getItem("lc_archivado_ventas_hasta") || "";
    if (yaHasta >= limiteKey) return;
    const viejas = ventas.filter(v => v.fechaKey && v.fechaKey < limiteKey);
    if (!viejas.length) {
      localStorage.setItem("lc_archivado_ventas_hasta", limiteKey);
      return;
    }
    // Archivar las viejas en Firebase antes de borrarlas localmente
    if (window.db) {
      const col = window.db.collection("archivo_ventas");
      col.doc(limiteKey).set({
        d: viejas,
        archivadasEl: hoy.toISOString()
      }).then(() => {
        // Solo borrar localmente si se guardaron en Firebase.
        //
        // OJO — ACÁ SE PERDÍAN VENTAS. Este efecto corre una sola vez al
        // arrancar, así que `ventas` es la foto de ese momento. Entre que
        // arranca y que Firebase confirma el archivo pasan segundos, y en
        // ese rato `traerDeLaNube` ya metió las ventas que trajo de la nube.
        // Si filtrábamos la foto vieja, esas ventas nuevas desaparecían —
        // y como el guardado en la nube es diferencial (lo que no está en
        // la lista se borra allá), el borrón se replicaba a Firebase.
        //
        // Ahora se parte de la lista FRESCA (la que está guardada en el
        // equipo en este instante) y se sacan ÚNICAMENTE las ventas que
        // realmente se archivaron, por id. Una venta que haya llegado en el
        // medio no se toca, tenga la fecha que tenga.
        let ventasAhora;
        try {
          ventasAhora = JSON.parse(localStorage.getItem("cat_ventas_v3") || "null") || ventas;
        } catch (e) {
          ventasAhora = ventas;
        }
        const idsArchivadas = new Set(viejas.map(v => String(v.id)));
        const ventasRecientes = ventasAhora.filter(v => !idsArchivadas.has(String(v.id)));
        if (ventasRecientes.length < ventasAhora.length) {
          console.log("Limpieza automática: archivadas " + viejas.length + " ventas anteriores al " + limiteKey + " (se conservan " + meses + " mes(es) en el dispositivo). Copia en Firebase + descarga JSON.");
          setVentasRaw(ventasRecientes);
          syncData({
            ventas: ventasRecientes
          });
          _descargarArchivoLC(`la-catalina_ventas-archivadas_${limiteKey}.json`, viejas);
        }
        localStorage.setItem("lc_archivado_ventas_hasta", limiteKey);
      }).catch(e => console.warn("No se pudieron archivar ventas antiguas:", e));
    }
  }, []); // solo al arrancar

  // ── LIMPIEZA AUTOMÁTICA de marcas "no está/no quiere" antiguas ─────────
  // Mismo criterio que las ventas de arriba: archiva a Firebase y elimina
  // localmente las de más de 3 meses. Esto era lo que estaba haciendo lenta
  // la carga de ventas — estas marcas se acumulaban PARA SIEMPRE (nunca se
  // limpiaban), y llegaron a 1027 sin que hubiera ningún tope.
  React.useEffect(() => {
    if (!noVisitas || !noVisitas.length) return;
    const hoy = new Date();
    const meses = _mesesHistorialLocal(); // misma ventana adaptativa que las ventas
    const limite = new Date(hoy.getFullYear(), hoy.getMonth() - meses, hoy.getDate());
    const limiteKey = limite.toLocaleDateString("en-CA");
    const yaHasta = localStorage.getItem("lc_archivado_novisitas_hasta") || "";
    if (yaHasta >= limiteKey) return;
    const viejas = noVisitas.filter(v => v.fecha && v.fecha < limiteKey);
    if (!viejas.length) {
      localStorage.setItem("lc_archivado_novisitas_hasta", limiteKey);
      return;
    }
    if (window.db) {
      const col = window.db.collection("archivo_novisitas");
      col.doc(limiteKey).set({
        d: viejas,
        archivadasEl: hoy.toISOString()
      }).then(() => {
        // Mismo cuidado que con las ventas: partir de la lista fresca del
        // equipo y sacar sólo las marcas efectivamente archivadas, nunca
        // filtrar la foto vieja del arranque (ver comentario de arriba).
        let nvAhora;
        try {
          nvAhora = JSON.parse(localStorage.getItem("cat_novisitas_v1") || "null") || noVisitas;
        } catch (e) {
          nvAhora = noVisitas;
        }
        const claveNV = v => v && v.id != null ? String(v.id) : `${v && v.clienteId}_${v && v.dia}_${v && v.fecha}`;
        const archivadas = new Set(viejas.map(claveNV));
        const recientes = nvAhora.filter(v => !archivadas.has(claveNV(v)));
        if (recientes.length < nvAhora.length) {
          console.log("Limpieza automática: archivadas " + viejas.length + " marcas de visita anteriores al " + limiteKey + " (se conservan " + meses + " mes(es) en el dispositivo).");
          setNoVisitas(recientes);
          syncData({
            noVisitas: recientes
          });
          _descargarArchivoLC(`la-catalina_visitas-archivadas_${limiteKey}.json`, viejas);
        }
        localStorage.setItem("lc_archivado_novisitas_hasta", limiteKey);
      }).catch(e => console.warn("No se pudieron archivar marcas de visita antiguas:", e));
    }
  }, []); // solo al arrancar

  const syncData = (overrides = {}) => {
    if (!window.db) return;
    // Estampar el momento del cambio de stock ANTES de mandarlo — es lo que
    // permite, del otro lado (traerDeLaNube), saber si una edición local es
    // más nueva que lo que trae un refetch y no pisarla. Único punto por el
    // que pasan todas las escrituras de stock (StockGeneral, Config, cierre
    // de día, etc.), así que alcanza con estampar acá.
    if (overrides.stock) {
      overrides = {
        ...overrides,
        stock: {
          ...overrides.stock,
          _upd: Date.now()
        }
      };
      ultimoStockLocalRef.current = overrides.stock._upd;
    }
    setSyncStatus("saving");
    const mantVehActual = (() => {
      try {
        return JSON.parse(localStorage.getItem("cat_mant_vehiculo_v1") || "[]");
      } catch {
        return [];
      }
    })();
    const histPreciosActual = (() => {
      try {
        return JSON.parse(localStorage.getItem("lc_hist_precios") || "[]");
      } catch {
        return [];
      }
    })();
    // Respaldo desde localStorage para costosVehiculo/casaUbicacion — mismo
    // patrón que mantVeh/histPrecios arriba. Necesario porque cloudSave hace
    // .set() (reemplaza el documento config/app entero, no mergea): sin este
    // respaldo, CUALQUIER otro guardado de config (stock, avisos, etc.) que
    // no incluya estos 2 campos los borraría de la nube. Agregado 19/11/2026
    // al sumarlos a LC_CONFIG_KEYS para la herramienta externa de análisis.
    const costosVehiculoActual = (() => {
      try {
        return JSON.parse(localStorage.getItem("cat_costos_vehiculo_v1")) || [];
      } catch {
        return [];
      }
    })();
    const casaUbicacionActual = (() => {
      try {
        return JSON.parse(localStorage.getItem("cat_casa_ubicacion_v1")) || null;
      } catch {
        return null;
      }
    })();
    const data = {
      ...estadoRef.current,
      ...overrides,
      noVisitas: estadoRef.current.noVisitas || [],
      recordatorios: estadoRef.current.recordatorios || [],
      // Siempre fresco desde localStorage, NUNCA de estadoRef: como el guardado
      // a Firestore es diferencial, mandar una lista vieja de marcas borraría de
      // la nube las que sumó el otro dispositivo — y sin esas marcas volveríamos
      // a revivir registros borrados, que es justo lo que se está arreglando.
      tombstones: overrides.tombstones || juntarTombstonesLocales(),
      // Código de vinculación con Emma Control: viaja para que valga en todos
      // los equipos, no sólo en el que lo cargó.
      // Si este equipo no tiene código, se conserva el que ya está en la nube:
      // antes mandaba '' y borraba el código para todos los equipos (15/12/2026).
      // Solo "Desvincular" (override '') lo saca a propósito.
      ecToken: overrides.ecToken !== undefined ? overrides.ecToken : localStorage.getItem('lc_ec_token') || window._lcEcTokenNube || '',
      mantVeh: overrides.mantVeh || mantVehActual,
      histPrecios: overrides.histPrecios || histPreciosActual,
      zonasReparto: overrides.zonasReparto || estadoRef.current.zonasReparto || {},
      horaAvisoCierre: overrides.horaAvisoCierre || localStorage.getItem('lc_hora_notif_cierre') || '18:00',
      horasAvisoTrans: overrides.horasAvisoTrans || (() => {
        try {
          return JSON.parse(localStorage.getItem('lc_horas_notif_trans') || '["13:00","19:00"]');
        } catch {
          return ['13:00', '19:00'];
        }
      })(),
      diasAvisoMant: overrides.diasAvisoMant || (localStorage.getItem('lc_dias_notif_mant') || '3,2,1,0').split(',').map(n => parseInt(n.trim(), 10)).filter(n => !isNaN(n)),
      costosVehiculo: overrides.costosVehiculo || costosVehiculoActual,
      casaUbicacion: overrides.casaUbicacion !== undefined ? overrides.casaUbicacion : casaUbicacionActual
    };
    estadoRef.current = data;
    // OJO — "sr_offline_pending" antes guardaba una FOTO COMPLETA de `data`
    // (todo el estado de la app en ese momento) en localStorage, para
    // reintentar más tarde con cloudSave(esaFotoVieja). El problema: si
    // pasaban minutos u horas hasta el reintento (o si el reintento
    // periódico de 45s seguía fallando por otro motivo — permisos, cuota,
    // no solo por señal), esa foto quedaba cada vez más vieja. Cuando por
    // fin se reintentaba, mandaba de vuelta datos de ESE momento — pisando
    // ventas ya borradas, ediciones ya guardadas, saldos ya corregidos, todo
    // lo que hubiera pasado después volvía a como estaba. Esto es lo que
    // hacía que "no se pudiera" borrar o editar una venta: en algún momento
    // el reintento con la foto vieja la resucitaba sola.
    // Ahora "sr_offline_pending" es solo una bandera (sin datos). El
    // reintento, cuando vuelve la señal, llama a syncData({}) de nuevo —
    // que arma `data` fresco a partir de estadoRef.current (el estado local
    // MÁS reciente), nunca una foto vieja.
    debounceSave(() => {
      if (!navigator.onLine) {
        try {
          localStorage.setItem("sr_offline_pending", "1");
        } catch {}
        setPendingOfflineSync(true);
        setSyncStatus("offline_pending");
        return;
      }
      cloudSave(data).then(function (ok) {
        if (ok) {
          localStorage.removeItem("sr_offline_pending");
          setPendingOfflineSync(false);
          setSyncStatus("saved");
        } else {
          try {
            localStorage.setItem("sr_offline_pending", "1");
          } catch {}
          setPendingOfflineSync(true);
          // Si el navegador dice que hay conexión, esto NO es un problema de
          // señal — es un fallo real (permisos, cuota, dato mal formado).
          // Mostrar "sin conexión" ahí sería confuso, así que se distingue.
          setSyncStatus(navigator.onLine ? "error" : "offline_pending");
        }
      }).catch(function () {
        try {
          localStorage.setItem("sr_offline_pending", "1");
        } catch {}
        setPendingOfflineSync(true);
        setSyncStatus(navigator.onLine ? "error" : "offline_pending");
      });
    });
  };

  // ── MODO OFFLINE ──────────────────────────────────────────────────
  React.useEffect(() => {
    const BASE_REINTENTO = 45000; // 45s -- ritmo normal
    const BASE_REINTENTO_CUOTA = 5 * 60 * 1000; // 5 min si el último fallo fue por cuota
    const MAX_REINTENTO = 20 * 60 * 1000; // techo: no pasar de 20 min entre intentos
    let demora = BASE_REINTENTO;
    let timerId = null;
    const programar = ms => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(intentarGuardar, ms);
    };
    // Intenta el guardado pendiente (si hay) y reprograma el próximo intento
    // según el resultado. Reemplaza el viejo setInterval fijo de 45s: ese
    // reintentaba para siempre al mismo ritmo pasara lo que pasara, y si el
    // motivo era "cuota excedida" ESE mismo reintento era lo que mantenía la
    // cuota agotada en vez de dejarla recuperarse (2026-10-25).
    const intentarGuardar = () => {
      const pending = localStorage.getItem("sr_offline_pending");
      if (!(navigator.onLine && pending)) {
        demora = BASE_REINTENTO;
        programar(demora);
        return;
      }
      setIsOnline(true);
      setSyncStatus("saving");
      // Reintentar con el estado ACTUAL (estadoRef.current, vía
      // syncData({})) — no con una foto vieja guardada en localStorage.
      // syncData ya se encarga de limpiar la bandera sr_offline_pending
      // si el guardado sale bien, y de re-marcarla si vuelve a fallar.
      try {
        cloudSave(estadoRef.current).then(ok => {
          if (ok) {
            localStorage.removeItem("sr_offline_pending");
            setPendingOfflineSync(false);
            setSyncStatus("saved");
            setTimeout(() => setSyncStatus("idle"), 2500);
            demora = BASE_REINTENTO;
          } else {
            setSyncStatus("error");
            setTimeout(() => setSyncStatus("offline_pending"), 3000);
            const fueCuota = window._lcUltimoErrorCloud === "resource-exhausted";
            demora = Math.min(MAX_REINTENTO, Math.max(demora * 2, fueCuota ? BASE_REINTENTO_CUOTA : BASE_REINTENTO));
          }
          programar(demora);
        }).catch(() => {
          setSyncStatus("error");
          setTimeout(() => setSyncStatus("offline_pending"), 3000);
          demora = Math.min(MAX_REINTENTO, demora * 2);
          programar(demora);
        });
      } catch {
        localStorage.removeItem("sr_offline_pending");
        setPendingOfflineSync(false);
        demora = BASE_REINTENTO;
        programar(demora);
      }
    };
    const goOnline = () => {
      setIsOnline(true);
      // Señal real de reconexión -- vale la pena intentar ya, sin esperar el
      // backoff en curso.
      demora = BASE_REINTENTO;
      intentarGuardar();
    };
    const goOffline = () => {
      setIsOnline(false);
      setSyncStatus("offline");
    };
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    programar(demora);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      if (timerId) clearTimeout(timerId);
    };
  }, []);

  // ── NOTIFICACIONES PUSH ─────────────────────────────────────────────
  // Corre al abrir la app: pide permiso y (re)suscribe. El botón "Probar" en
  // Configuración (12-config.js) reusa esta misma función vía window._suscribirPushLC,
  // no hay una segunda copia de esta lógica en ningún otro lado.
  React.useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
    function conLimite(promesa, ms, paso) {
      return Promise.race([promesa, new Promise((_, rej) => setTimeout(() => rej(new Error(`Se colgó en: ${paso} (no respondió en ${ms / 1000}s)`)), ms))]);
    }
    const VAPID_PUBLIC = 'BHLfex7GDQ-rMtrSuhoXjiPtul-_WvfvnMV_AvGhlbjc5DxvV3NDt6kn2Uugnx98CSgTIiP-tJ0aJlJ8gYsiUBk';
    function getDeviceId() {
      let id = localStorage.getItem('lc_device_id');
      if (!id) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem('lc_device_id', id);
      }
      return id;
    }
    async function suscribirPush() {
      if (!window.messagingLC) {
        localStorage.setItem('lc_push_estado', JSON.stringify({
          ok: false,
          msg: 'Cloud Messaging no está disponible en este navegador.',
          ts: Date.now()
        }));
        return;
      }
      try {
        const sw = await conLimite(navigator.serviceWorker.ready, 8000, 'esperando el service worker');
        const token = await conLimite(window.messagingLC.getToken({
          vapidKey: VAPID_PUBLIC,
          serviceWorkerRegistration: sw
        }), 8000, 'pidiendo el token a Firebase');
        if (window.db) {
          const deviceId = getDeviceId();
          // Guarda bajo la clave de ESTE dispositivo — no pisa el token de otros celus/PC.
          // Colección propia push_subs (antes era un doc dentro de lc2).
          await conLimite(window.db.collection('push_subs').doc(deviceId).set({
            token,
            ts: Date.now()
          }), 8000, 'guardando en la nube (Firestore)');
          localStorage.setItem('lc_push_estado', JSON.stringify({
            ok: true,
            msg: 'Token guardado. Esto confirma que el navegador quedó registrado — no confirma que un aviso vaya a llegar (eso depende del servidor).',
            ts: Date.now()
          }));
        } else {
          localStorage.setItem('lc_push_estado', JSON.stringify({
            ok: false,
            msg: 'No se encontró conexión a la base de datos (window.db)',
            ts: Date.now()
          }));
        }
      } catch (e) {
        localStorage.setItem('lc_push_estado', JSON.stringify({
          ok: false,
          msg: e.message || 'Error desconocido',
          ts: Date.now()
        }));
      }
    }
    window._suscribirPushLC = async () => {
      await suscribirPush();
      return JSON.parse(localStorage.getItem('lc_push_estado') || 'null');
    };
    (async () => {
      if (Notification.permission === "default") await Notification.requestPermission();
      if (Notification.permission === "granted") await suscribirPush();
    })();
  }, []);

  // Ambas aceptan un array directo O una función (prev => nuevoArray).
  // Usar la forma función en cualquier lugar que calcule el nuevo valor
  // a partir del estado actual (sumar/restar saldo, sacar un item, etc.)
  // — así no se pierden cambios si dos acciones se disparan casi juntas.
  const saveClientes = v => {
    setClientes(prev => {
      const base = typeof v === "function" ? v(prev) : v;
      const _t = Date.now();
      const vv = _soloUpdCambiados(prev, base, _t);
      syncData({
        clientes: vv
      });
      return vv;
    });
  };
  const saveVentas = v => {
    setVentasRaw(prev => {
      const nv = typeof v === "function" ? v(prev) : v;
      syncData({
        ventas: nv
      });
      return nv;
    });
  };

  // Hooks globales: respaldo COMPLETO descargable + restaurar
  React.useEffect(() => {
    // Descargar un archivo .json con TODOS los datos
    window._descargarRespaldo = () => {
      const mantVeh = (() => {
        try {
          return JSON.parse(localStorage.getItem("cat_mant_vehiculo_v1") || "[]");
        } catch {
          return [];
        }
      })();
      const histPrecios = (() => {
        try {
          return JSON.parse(localStorage.getItem("lc_hist_precios") || "[]");
        } catch {
          return [];
        }
      })();
      const data = {
        ...estadoRef.current,
        mantVeh,
        histPrecios,
        _respaldo: true,
        _app: "la-catalina",
        _fecha: new Date().toISOString()
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const f = new Date().toLocaleDateString("es-AR").replace(/\//g, "-");
      a.href = url;
      a.download = `respaldo-completo_la-catalina_${f}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    // Restaurar desde un objeto de datos (ya parseado del .json)
    window._restaurarRespaldo = data => {
      if (!data || typeof data !== "object") {
        lcAlert("El archivo no es un respaldo válido.");
        return false;
      }
      try {
        if (data.clientes !== undefined) setClientes(data.clientes || []);
        if (data.ventas !== undefined) setVentasRaw(data.ventas || []);
        if (data.planillas !== undefined) setPlanillas(data.planillas || {});
        if (data.stock) {
          const ds = data.stock;
          const ns = ds.soderia ? ds : {
            soderia: {
              sifon: ds.sifon || 0,
              bidon10: ds.bidon10 || 0,
              bidon20: ds.bidon20 || 0
            },
            casa: {
              sifon: 0,
              bidon10: 0,
              bidon20: 0
            },
            camion: {
              sifon: 0,
              bidon10: 0,
              bidon20: 0
            }
          };
          setStock(ns);
        }
        if (data.productos !== undefined) setProductos(data.productos || []);
        if (data.noVisitas !== undefined) setNoVisitas(data.noVisitas || []);
        if (data.perdidas !== undefined) setPerdidas(data.perdidas || []);
        if (data.diasSalteados !== undefined) setDiasSalteados(data.diasSalteados || []);
        if (data.creditosSoderia !== undefined) setCreditosSoderia(data.creditosSoderia || []);
        if (data.recordatorios !== undefined) setRecordatorios(data.recordatorios || []);
        if (data.mantVeh !== undefined) localStorage.setItem("cat_mant_vehiculo_v1", JSON.stringify(_lcDedupMantVeh(data.mantVeh || [])));
        if (data.costosVehiculo !== undefined) localStorage.setItem("cat_costos_vehiculo_v1", JSON.stringify(data.costosVehiculo || []));
        if (data.casaUbicacion !== undefined) localStorage.setItem("cat_casa_ubicacion_v1", JSON.stringify(data.casaUbicacion || null));
        if (data.histPrecios !== undefined) localStorage.setItem("lc_hist_precios", JSON.stringify(data.histPrecios || []));
        if (data.zonasReparto !== undefined) setZonasReparto(data.zonasReparto || {});
        if (data.cargasDia && Object.keys(data.cargasDia).length) setCargasDia(data.cargasDia);
        if (data.dispMovs !== undefined) setDispMovs(data.dispMovs || []);
        if (data.movStock !== undefined) setMovStock(data.movStock || []);
        if (data.auditoria !== undefined) setAuditoria(data.auditoria || []);
        if (data.prospectos !== undefined) setProspectos(data.prospectos || []);
        if (data.promociones !== undefined) setPromociones(data.promociones || []);
        // Subir lo restaurado a la nube, SIN BORRAR.
        //
        // Antes esto era un cloudSave común, y el guardado es diferencial:
        // todo lo que estaba en la nube y no venía en el respaldo se borraba
        // allá. O sea que restaurar una copia de hace tres días eliminaba de
        // Firebase todo lo cargado después — y encima en el peor momento,
        // porque uno usa "Restaurar" justo cuando cree que perdió algo.
        // Con sinBorrar sólo se agregan y actualizan registros; lo más nuevo
        // que haya en la nube sigue estando, y vuelve al equipo en la próxima
        // sincronización.
        try {
          cloudSave({
            ...estadoRef.current,
            ...data
          }, {
            sinBorrar: true
          });
        } catch {}
        // Volver a traer de la nube para reconciliar: así lo restaurado y lo
        // que ya estaba allá quedan juntos en el equipo, y la app recupera su
        // referencia de "qué hay en la nube" (que el guardado sin borrar dejó
        // en blanco a propósito).
        setTimeout(() => {
          try {
            traerDeLaNube(true);
          } catch (e) {}
        }, 1500);
        return true;
      } catch (e) {
        lcAlert("Error al restaurar: " + e.message);
        return false;
      }
    };
    return () => {
      delete window._descargarRespaldo;
      delete window._restaurarRespaldo;
    };
  }, []);
  const savePlanillasCloud = v => {
    setPlanillas(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      syncData({
        planillas: next
      });
      return next;
    });
  };
  const saveStock = v => {
    setStock(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      syncData({
        stock: next
      });
      return next;
    });
  };
  const saveProductos = v => {
    setProductos(prev => {
      const base = typeof v === "function" ? v(prev) : v;
      // _upd solo se renueva en los productos que realmente cambiaron (ver
      // _soloUpdCambiados) — antes se pisaba en TODOS en cada guardado, lo
      // que podía resucitar un producto ya borrado (mismo bug que clientes).
      const _t = Date.now();
      const next = _soloUpdCambiados(prev, base, _t);
      // Registrar cambio de precio en historial. Estos dos accesos eran los
      // únicos de toda la app sin try/catch, y estaban ADENTRO de un updater
      // de estado: si el equipo estaba lleno, el setItem tiraba una excepción
      // acá y el syncData de abajo nunca llegaba a ejecutarse — el cambio de
      // precio no se guardaba ni local ni en la nube, sin ningún aviso, y las
      // ventas del día se seguían calculando con el precio viejo.
      try {
        const hoy = new Date().toISOString().slice(0, 16);
        const histPrecios = JSON.parse(localStorage.getItem("lc_hist_precios") || "[]");
        histPrecios.push({
          fecha: hoy,
          productos: next.map(p => ({
            nombre: p.nombre,
            precio: p.precio,
            costo: p.costo
          }))
        });
        localStorage.setItem("lc_hist_precios", JSON.stringify(histPrecios.slice(-50)));
      } catch (e) {
        console.warn("No se pudo guardar el historial de precios (sin espacio):", e);
      }
      syncData({
        productos: next
      });
      return next;
    });
  };
  const saveCargasDia = v => {
    setCargasDia(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      syncData({
        cargasDia: next
      });
      return next;
    });
  };
  const saveNoVisitas = v => {
    setNoVisitas(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      syncData({
        noVisitas: next
      });
      return next;
    });
  };
  const cliente = clientes.find(c => c.id === clienteId) || null;
  // A qué pantalla vuelve el perfil del cliente ("Volver", "Eliminar
  // cliente") según por dónde se entró — ver comentario junto a
  // origenDetalle más arriba.
  const pantallaOrigenDetalle = () => ({
    clientes: "clientes",
    gestion: "gestionClientes",
    agenda: "agenda",
    dormidos: "clientesDormidos",
    dispenser: "dispensersFrioCalor",
    mapa: "mapaClientes",
    resumen: "resumen",
    // Entrada desde el cartel de deuda en el Menú (onVerDeudor) — "Volver"
    // tiene que volver al Menú, no a la lista de Clientes del día.
    menu: "menu"
  })[origenDetalle] || "clientes";
  const irA = p => {
    const needsDia = ["diaPrincipal", "selectorFechaClientes", "selectorFechaPlanilla", "inicioReparto", "clientes", "detalleCliente", "venta", "planilla"]; // historial does NOT need dia
    if (needsDia.includes(p) && !diaActual) {
      setPantalla("menu");
      window.history.pushState({
        pantalla: "menu"
      }, '', '#menu');
      window.scrollTo(0, 0);
      return;
    }
    setPantalla(p);
    window.scrollTo(0, 0);
   window.history.pushState({
      pantalla: p
    }, '', `#${p}`);
  };
  window._lcIrA = irA;

  // 2026-12-19: pedido de Guillermo — cuando no hay ninguna ruta activa
  // (diaActual vacío) y se registra una venta puntual (agenda, deudores,
  // dormidos, dispenser, gestión, voz), antes se usaba el día PROPIO del
  // cliente como "día" de esa venta — así, atender un viernes a un cliente
  // de "Lunes" guardaba "Lunes_2026-12-19" (el día no coincide con la
  // fecha real). Ahora se usa el día de HOY (según el calendario del
  // celular) si hoy es un día de reparto real; si hoy es un día sin
  // reparto (sábado/domingo, fuera de DIAS), se sigue usando el día del
  // cliente como antes, porque no hay "día de hoy" real para usar.
  const NOMBRES_DIA_SEMANA_LC = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const diaDeHoyOCliente = diaCliente => {
    const hoy = NOMBRES_DIA_SEMANA_LC[new Date().getDay()];
    return DIAS.includes(hoy) ? hoy : diaCliente;
  };

  // ── Jarvis LC (botón de voz) ──────────────────────────────────────
  // Nunca toca plata/envases/stock: solo navega, o deja cosas armadas
  // para que la persona las confirme a mano.
  const jarvisAbrirVenta = c => {
    setClienteId(c.id);
    // RAÍZ DEL BUG 2026-10-17 (ver también detalleCliente/Gestión más abajo):
    // diaActual es UNA sola variable global, compartida por TODA la app
    // (Planilla, Clientes, el auto-guardado de planilla, el progreso del
    // recorrido). Antes, una venta puntual (a un cliente que no es del día
    // activo) pisaba diaActual con el día PROPIO del cliente — si en ese
    // momento ya había una ruta real en curso (ej. Jueves), quedaba
    // reemplazada por "Miércoles" para TODO lo demás de la app hasta que
    // se volviera a entrar a Jueves a mano. Eso dejó planillas fantasma de
    // días que nunca se trabajaron de verdad. Ahora: si ya hay una ruta
    // activa, la venta puntual se suma a ESA ruta (día en que se atendió
    // de verdad) — si no había ninguna ruta abierta, se usa el día de HOY
    // (ver diaDeHoyOCliente arriba).
    const hoyKey = new Date().toLocaleDateString("en-CA");
    if (fechaActual !== hoyKey) setFechaActual(hoyKey);
    if (!diaActual) setDiaActual(diaDeHoyOCliente(c.dia));
    // Venta disparada por voz: visita puntual, no forma parte del
    // recorrido diario — al guardar, vuelve al menú.
    setVolverVentaA("menu");
    setRutaDiariaVenta(false);
    irA("venta");
  };
  const jarvisProponerRecordatorio = datos => {
    setJarvisAgendaInicial(datos);
    irA("agenda");
  };
  // Mismo destino que tocar el día en el Menú, o su atajo "Ver planilla".
  const jarvisIrDia = d => {
    setDiaActual(d);
    irA("selectorFechaPlanilla");
  };
  const jarvisIrPlanillaDia = d => {
    setDiaActual(d);
    irA("selectorFechaPlanilla");
  };
  const jarvisIrClientesDia = d => {
    // Mismo riesgo que onVenta/onRegistrarVenta (ver comentarios ahí): si
    // "d" es un día DISTINTO al que estaba activo, fechaActual puede ser de
    // otra ruta en curso — saltar directo a "clientes" con esa fecha vieja
    // pegada a este día nuevo arma la misma planilla fantasma. Sólo se
    // permite el atajo directo si ya se estaba en ese mismo día (ahí sí
    // fechaActual es confiable); si se cambia de día, siempre pasa por
    // selectorFechaClientes para resolver la fecha correcta.
    const mismoD = d === diaActual;
    setDiaActual(d);
    const yaIniciado = mismoD && fechaActual && planillas[`${d}_${fechaActual}`]?.iniciado;
    setOrigenClientes(yaIniciado ? "menu" : null);
    irA(yaIniciado ? "clientes" : "selectorFechaClientes");
  };

  // Handle back button
  React.useEffect(() => {
    const handler = e => {
      const p = e.state?.pantalla || "portada";
      const needsDia = ["diaPrincipal", "selectorFechaClientes", "selectorFechaPlanilla", "inicioReparto", "clientes", "detalleCliente", "venta", "planilla"]; // historial does NOT need dia
      if (needsDia.includes(p) && !diaActual) {
        setPantalla("menu");
        return;
      }
      setPantalla(p);
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);

  // ── Tocar una notificación lleva a lo que avisa (2026-12-15) ─────────
  // El aviso trae "abrir" (lo pone scripts/enviar-notif.js). sw.js lo pasa:
  //  · app ya abierta → postMessage {tipo:'lc-abrir', abrir}
  //  · app cerrada    → la abre con ?abrir=… en la URL
  // Se navega con setPantalla directo (no con irA): irA mira diaActual del
  // momento en que se montó este efecto y, recién elegido el día, mandaría
  // al menú en vez de a la planilla.
  const abrirDesdeAvisoLC = abrir => {
    if (!abrir) return;
    const ir = p => {
      setPantalla(p);
      window.scrollTo(0, 0);
      try {
        window.history.pushState({ pantalla: p }, '', `#${p}`);
      } catch (e) {}
    };
    if (abrir === "agenda") return ir("agenda");
    if (abrir === "transferencias") {
      setMostrarTransferencias(true);
      return ir("menu");
    }
    if (abrir === "vehiculo") {
      setTabConfig("vehiculo");
      return ir("config");
    }
    if (abrir.startsWith("planilla:")) {
      const d = abrir.slice("planilla:".length);
      if (DIAS.includes(d)) {
        setDiaActual(d);
        return ir("selectorFechaPlanilla");
      }
    }
    ir("menu");
  };
  const abrirDesdeAvisoRef = React.useRef(abrirDesdeAvisoLC);
  abrirDesdeAvisoRef.current = abrirDesdeAvisoLC;
  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const abrir = params.get("abrir");
      if (abrir) {
        // Se limpia ?abrir= de la URL para que una recarga no repita el salto.
        params.delete("abrir");
        const resto = params.toString();
        window.history.replaceState(window.history.state, '', window.location.pathname + (resto ? "?" + resto : "") + window.location.hash);
        abrirDesdeAvisoRef.current(abrir);
      }
    } catch (e) {}
    if (!("serviceWorker" in navigator)) return;
    const onMsg = e => {
      if (e.data && e.data.tipo === "lc-abrir") abrirDesdeAvisoRef.current(e.data.abrir);
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, []);
  const updateCliente = (id, cambios) => {
    const antes = clientes.find(c => c.id === id);
    saveClientes(prev => prev.map(c => c.id === id ? {
      ...c,
      ...cambios
    } : c));
    if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
  };
  const savePlanilla = (dia, datos) => {
    savePlanillasCloud(prev => ({
      ...prev,
      [dia]: {
        ...datos,
        _upd: Date.now()
      }
    }));
  };
  const getPlanilla = dia => planillas[dia] || planillaDiaVacia();

  // ── Reparación: cierres que quedaron marcados sólo en este dispositivo ──
  // Cerrar un día deja DOS marcas: una en localStorage (`cierre_<dia>_<fecha>`,
  // que confirmarCierre escribe de inmediato) y `_diaCerrado` en la planilla,
  // que es la que sincroniza a la nube. Si está la primera y falta la segunda,
  // el cierre se hizo pero no llegó a guardarse (falló, o un merge de la nube
  // lo pisó justo después): el día se ve cerrado acá y abierto en el celular.
  // Se repone SÓLO la bandera. El movimiento de stock del cierre (envases a
  // sodería, depósito, vaciar camión) ya se hizo en su momento y NO se repite.
  const cierresReparadosRef = React.useRef(false);
  React.useEffect(() => {
    if (cierresReparadosRef.current) return;
    const claves = Object.keys(planillas || {});
    if (claves.length === 0) return;
    // La clave de planilla es `${dia}_${fechaKey}` y la del cierre es la misma
    // con el prefijo `cierre_`, así que se corresponden directo.
    const aReparar = claves.filter(k => {
      const pl = planillas[k];
      if (!pl || pl._diaCerrado) return false;
      try {
        return !!localStorage.getItem(`cierre_${k}`);
      } catch {
        return false;
      }
    });
    if (aReparar.length === 0) return;
    cierresReparadosRef.current = true; // una sola vez por sesión
    console.log(`✓ Reponiendo la marca de cierre en ${aReparar.length} planilla(s):`, aReparar);
    savePlanillasCloud(prev => {
      const next = {
        ...prev
      };
      aReparar.forEach(k => {
        if (next[k] && !next[k]._diaCerrado) {
          next[k] = {
            ...next[k],
            _diaCerrado: true,
            _upd: Date.now()
          };
        }
      });
      return next;
    });
  }, [planillas]);

  // Auto-guardado de planilla cuando todos los clientes del día tienen estado
  React.useEffect(() => {
    if (!diaActual || !fechaActual) return;
    const clientesDia = clientes.filter(c => c.dia === diaActual);
    if (clientesDia.length === 0) return;
    const ventasDia = ventas.filter(v => v.dia === diaActual && v.fechaKey === fechaActual);
    const noVisitasDia = (noVisitas || []).filter(v => v.dia === diaActual && v.fecha === fechaActual);
    const atendidos = new Set(ventasDia.map(v => v.clienteId));
    const conEstado = new Set([...atendidos, ...noVisitasDia.map(v => v.clienteId)]);
    const todosVisitados = clientesDia.every(c => conEstado.has(c.id));
    if (!todosVisitados) return;
    // Calcular valores automáticos para la planilla
    const CAJON_SODA = 6;
    const getProdCosto = nombre => {
      const p = (productos || []).find(x => x.nombre === nombre);
      return p ? p.costo || 0 : 0;
    };
    const costSifon = getProdCosto("Sifón 1.5L") || 133.33;
    const costB10 = getProdCosto("Bidón 10L") || 800;
    const costB20 = getProdCosto("Bidón 20L") || 1100;
    const tots = {
      b10: {
        vacios: 0
      },
      b20: {
        vacios: 0
      },
      soda: {
        vacios: 0
      }
    };
    const prodKey = {
      "Bidón 10L": "b10",
      "Bidón 20L": "b20",
      "Sifón 1.5L": "soda"
    };
    ventasDia.forEach(v => v.detalle.forEach(d => {
      const k = prodKey[d.nombre];
      if (k) tots[k].vacios += d.cantidad;
    }));
    const sodaCajones = Math.floor(tots.soda.vacios / CAJON_SODA) || 0;
    const cobEfectivo = ventasDia.filter(v => v.pago === "contado").reduce((a, v) => a + (v.pagadoNum || v.neto || 0), 0);
    const cobFiado = ventasDia.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
    const cobTransBruto = ventasDia.filter(v => v.pago === "transferencia").reduce((a, v) => a + (v.pagadoNum || v.neto || 0), 0);
    const cobTransDesc = Math.round(cobTransBruto * 0.025);
    const planillaKey = `${diaActual}_${fechaActual}`;
    const planillaActual = planillas[planillaKey] || planillaDiaVacia();
    // Solo auto-completar campos vacíos, nunca pisar lo que el usuario editó
    const nueva = {
      ...planillaActual,
      fecha: planillaActual.fecha || fechaActual,
      efectivo: planillaActual.efectivo || (cobEfectivo > 0 ? String(Math.round(cobEfectivo)) : ""),
      fiado: planillaActual.fiado || (cobFiado > 0 ? String(Math.round(cobFiado)) : ""),
      retenciones: planillaActual.retenciones || (cobTransDesc > 0 ? String(cobTransDesc) : ""),
      _autoGuardado: true
    };
    // Solo guardar si cambió algo
    if (JSON.stringify(nueva) !== JSON.stringify(planillaActual)) {
      savePlanilla(planillaKey, nueva);
    }
    // AVISO A EMMA CONTROL — se ejecuta una sola vez por día.
    // OJO: acá ANTES también se recalculaba y sumaba el traspaso de stock
    // camión→sodería (sobrantes + vacíos) en automático. Se sacó porque
    // duplicaba el cierre: el mismo traspaso se vuelve a hacer, con revisión
    // de cantidades reales, en la pantalla "Cierre del día" (confirmarCierre,
    // 06-menu.js) — que se abre sola apenas el camión salió. Los dos corrían
    // sin enterarse uno del otro y el stock quedaba sumado dos veces cada
    // día. Ahora el ÚNICO lugar que mueve stock al cerrar el día es
    // confirmarCierre en 06-menu.js.
    const camionCerradoKey = `lc_cam_${planillaKey}`;
    if (planillaActual.iniciado && !planillaActual._stockCerrado && !localStorage.getItem(camionCerradoKey)) {
      localStorage.setItem(camionCerradoKey, "1");
      savePlanilla(planillaKey, {
        ...nueva,
        _stockCerrado: true
      });
      // ── Emma Control: ACÁ YA NO SE ENVÍA NADA ──
      // El envío lo hace el botón "Guardar planilla" (07-menu.js), que manda los
      // montos NETOS: el efectivo en mano (ya descontado el llenado de envases) y
      // el neto a acreditar de transferencia (ya descontada la retención).
      // Si además se enviara desde acá, los dos escribirían el MISMO documento
      // del día con montos distintos (brutos contra netos) y se pisarían entre
      // sí, dejando los números de Emma Control mal de forma impredecible.
    }
  }, [ventas, noVisitas, clientes, diaActual, fechaActual, planillas, ecToken]);
  // OJO: antes esta función tomaba el cliente del estado global `cliente`
  // (clientes.find por el clienteId seleccionado en pantalla). Eso andaba
  // bien mientras solo existía la pantalla completa de venta, pero se rompe
  // apenas hay una tarjeta compacta EN LA LISTA: si dos cards pudieran estar
  // abiertas, o si el estado global todavía no se actualizó, la venta podía
  // quedar registrada al cliente equivocado. Ahora el cliente viaja explícito
  // como primer argumento — cada llamador (pantalla completa o tarjeta
  // compacta) pasa el ID del cliente que tiene efectivamente abierto.
  const registrarVenta = (ventaClienteId, detalle, pago, montoPagado, saldoAplicado, envPrest, envDev, obs, opcionSaldo, montoTrans2, saldoDeltaMixto, transConfirmadaInicial) => {
    montoTrans2 = Number(montoTrans2) || 0; // defensa: siempre número (el desglose mixto depende de esto)
    const c = clientes.find(cl => cl.id === ventaClienteId);
    if (!c) {
      console.warn("⚠️ registrarVenta: cliente no encontrado", ventaClienteId);
      return;
    }
    // ── Guard anti doble-tap: ignora una llamada idéntica al mismo cliente ──
    // dentro de 1.5s (botón sin lock + toque duplicado en el celular)
    const firmaReg = JSON.stringify({
      cid: c.id,
      detalle,
      pago,
      montoPagado,
      opcionSaldo
    });
    const ahoraReg = Date.now();
    if (ultimoRegistroRef.current.firma === firmaReg && ahoraReg - ultimoRegistroRef.current.ts < 1500) {
      console.warn("⚠️ Venta duplicada bloqueada (doble tap):", c.nombre);
      return;
    }
    ultimoRegistroRef.current = {
      firma: firmaReg,
      ts: ahoraReg
    };
    // Auto-detectar envases prestados (solo si no es cobro de deuda)
    const envAutoDetect = [];
    if (opcionSaldo !== "cobro_deuda" && opcionSaldo !== "cambio_envase" && opcionSaldo !== "devolucion_envase") {

      // BUG REPORTADO 2026-10-23 (caso real: "Villa" con 16 sifones
      // prestados cuando tenía 2 fijos + 2 agregados): esto comparaba la
      // cantidad comprada contra el FIJO nomás (c.sifon), sin contar lo que
      // el cliente YA tenía prestado de visitas anteriores. Entonces, si el
      // cliente tiene 2 de fijo y ya 2 prestados (4 envases en su poder) y
      // en la próxima compra vuelve a llevarse 4 (los mismos de siempre,
      // solo recargados), "extra" daba 4-2=2 y se le sumaban 2 prestados
      // MÁS — cada visita volvía a contar los mismos envases como si fueran
      // nuevos, acumulando sin límite. Ahora se compara contra fijo +
      // prestado actual (lo que YA tiene en su poder); sólo lo que supere
      // eso es préstamo nuevo de verdad.
      detalle.forEach(d => {
        const k = KEY_PROD_ENV[d.nombre];
        // BUG REPORTADO 31/12/2026: un renglón de detalle que no es un
        // producto real (ej. "Dispenser (rotura)", o el placeholder
        // "Movimiento de envases (Venta)" que se usa cuando el cliente no
        // compra nada pero sí devuelve/recibe envases) no tiene clave en
        // KEY_PROD_ENV — antes igual se calculaba "extra" contra asignado=0
        // y quedaba un préstamo fantasma con ese nombre guardado en
        // envPrest de la venta. No afectaba el stock real (aplicarMovimiento
        // Envases ya ignora claves que no matchean) pero podía aparecer
        // como un préstamo raro en pantallas que listan envPrest tal cual.
        if (!k) return;
        // Pedido de Guillermo (19/11/2026): antes el FIJO solo se miraba
        // para sifón/bidón 10L/bidón 20L (un producto nuevo quedaba afuera
        // y cualquier compra suya se marcaba de más como prestado, aunque
        // fuera solo reponer lo que ya tenía de fijo).
        const fijo = k && k !== "dispenser" ? Number(c[k]) || 0 : 0;
        const yaPrestado = k ? prestadoClienteDe(c, k, ventas) : 0;
        const asignado = fijo + yaPrestado;
        const extra = d.cantidad - asignado;
        if (extra > 0) envAutoDetect.push({
          prod: d.nombre,
          cant: String(extra)
        });
      });
      // REVERTIDO 2026-10-15: había agregado acá una detección automática
      // de "intercambio de envase" (si en la misma venta el cliente
      // devuelve un tamaño y se le vende otro, marcar el vendido como
      // prestado). Se sacó porque daba falsos positivos: en el caso real
      // de "Heit", el cliente devolvió un Bidón 20L Y, en la misma venta,
      // compró sus sifones de siempre (dentro de su Fijo, sin relación con
      // la devolución) — la detección los empató igual y marcó "Prestó: 1
      // Sifón" sin que hubiera sido un intercambio. No hay forma confiable
      // de distinguir automáticamente "es un canje" de "son dos cosas
      // sueltas que coincidieron en la misma venta", así que un
      // intercambio real (tipo Bustos: devuelve un 20L, se lleva un 10L en
      // su lugar) hay que cargarlo con el botón "🔄 Cambio/Devolución"
      // (CambioEnvasePanel), que pide explícitamente qué entra y qué sale.
    }
    const envPrestFinal = [...(envPrest || []).filter(e => e.prod && e.cant), ...envAutoDetect.filter(e => !(envPrest || []).some(ep => ep.prod === e.prod))];

    // Pago mixto: guardamos pago real según opción
    const pagoReal = opcionSaldo === "mixto_ef" ? "contado" : opcionSaldo === "mixto_tr" ? "transferencia" : pago;
    const obsExtra = montoTrans2 > 0 ? ` [Mixto: ef $${montoPagado} + tr $${montoTrans2}]` : "";

    // Para pago mixto: el calc usa el TOTAL pagado (ef+tr) asi el saldoDelta refleja lo real
    // La ventaTr solo existe para el flujo de confirmacion de transferencia, sin impacto en saldo
    const montoParaCalc = opcionSaldo === "mixto_ef" && montoTrans2 > 0 ? String(Number(montoPagado) + montoTrans2) : montoPagado;
    const calc = calcVenta(detalle, pagoReal, montoParaCalc, saldoAplicado, productos);
    // Pedido de Guillermo (29/12/2026): si este cliente es de un día
    // ATRASADO que se agregó manualmente a la sesión de hoy (ver
    // "agregarOtroReparto" / clientesArrastrados), guardamos de dónde vino:
    // _origenDia (el día de semana, ej. "Viernes") Y _origenFecha (la fecha
    // puntual que le tocaba, ej. 2026-12-25) -- separado de "dia"/"fechaKey"
    // (que siguen siendo los de HOY a propósito, para que cuente bien en
    // caja/stock). Con esto "Fechas de visita" puede avisar en esa fecha
    // puntual que no se atendió ese día sino otro, y mostrar el detalle.
    const esDiaAgregado = c.dia && c.dia !== diaActual && (diasAgregadosHoy || []).includes(c.dia);
    const origenFechaInfo = esDiaAgregado ? clientesPendientesDeDia(c.dia, clientes, ventas, noVisitas) : null;
    const nuevaVenta = {
      id: Date.now(),
      clienteId: c.id,
      cliente: c.nombre,
      dia: diaActual,
      _origenDia: esDiaAgregado ? c.dia : undefined,
      _origenFecha: esDiaAgregado ? origenFechaInfo.ultimaFechaKey : undefined,
      // BUG REPORTADO 03/12/2026 (caso real: "Bueno Lucía"): acá siempre se
      // usaba la fecha REAL del sistema (new Date()), sin importar qué día
      // se estaba trabajando. Si Guillermo cambiaba el selector a un día
      // futuro (ej. pasarse a "Viernes" el jueves, para una entrega ya
      // decidida) y registraba la venta, esta quedaba fechada con el jueves
      // real — pero la lista de Clientes de "Viernes" marca "atendido"
      // comparando ventas contra fechaActual (el viernes elegido, ver
      // selectorFechaClientes/onIrClientes más abajo). Nunca coincidían:
      // el cliente seguía apareciendo pendiente aunque la venta ya estuviera
      // guardada, y Guillermo terminó repitiendo el registro 7 veces.
      // Ahora la venta se fecha con fechaActual (el día de trabajo elegido),
      // igual que la planilla/caja/stock de esa misma sesión — mismo campo
      // que ya usa jarvisAbrirVenta para esto (ver comentario ahí). Sólo si
      // fechaActual no está seteada (no debería pasar) se usa la fecha real
      // como respaldo.
      fechaKey: fechaActual || new Date().toLocaleDateString("en-CA"),
      fecha: new Date().toLocaleString("es-AR"),
      hora: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }),
      detalle,
      pago: pagoReal,
      obs: (obs || "") + obsExtra,
      // Saldo del cliente ANTES de esta venta — para poder distinguir en la
      // planilla si lo que pagó de más "canceló una deuda" o "quedó a
      // favor" (pedido de Guillermo, 03/12/2026: caso real donde a un
      // cliente sin deuda se le marcaba "Pagó deuda" por haber dado unos
      // pesos de más, cuando en realidad le quedó a favor).
      saldoAntes: c.saldo || 0,
      saldoAplicado: saldoAplicado || 0,
      envPrest: envPrestFinal,
      envDev: (envDev || []).filter(e => e.prod && e.cant),
      ...calc,
      montoTrans: montoTrans2 || 0,
      montoEfec: opcionSaldo === "mixto_ef" ? Number(montoPagado) : 0,
      transConfirmada: !!transConfirmadaInicial,
      _upd: Date.now(),
      ...(opcionSaldo === "cobro_deuda" ? {
        _esCobro: true,
        neto: 0,
        bruto: 0,
        costo: 0,
        ganancia: 0
      } : {}),
      ...(opcionSaldo === "cambio_envase" ? {
        _esCambio: true,
        neto: 0,
        bruto: 0,
        costo: 0,
        ganancia: 0
      } : {}),
      ...(opcionSaldo === "devolucion_envase" ? {
        _esCambio: true,
        _esDevolucion: true,
        neto: 0,
        bruto: 0,
        costo: 0,
        ganancia: 0
      } : {})
    };

    // Si es pago mixto, guardamos la transferencia como venta pendiente de confirmacion
    // saldoDelta=0 porque el saldo ya fue calculado en la venta principal con el total
    const ventasNuevas = [nuevaVenta];
    let saldoExtra = calc.saldoDelta;
    if (montoTrans2 > 0 && opcionSaldo === "mixto_ef") {
      const ventaTr = {
        id: Date.now() + 2,
        clienteId: c.id,
        cliente: c.nombre,
        dia: diaActual,
        fechaKey: new Date().toLocaleDateString("en-CA"),
        fecha: new Date().toLocaleString("es-AR"),
      hora: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }),
        detalle: [{
          nombre: "Pago mixto · transferencia",
          cantidad: 1,
          precio: montoTrans2,
          total: montoTrans2
        }],
        pago: "transferencia",
        obs: "[Parte transfer. de pago mixto]",
        saldoAplicado: 0,
        neto: montoTrans2,
        bruto: montoTrans2,
        desc: 0,
        costo: 0,
        ganancia: 0,
        pagadoNum: montoTrans2,
        saldoDelta: 0,
        // sin impacto en saldo
        envPrest: [],
        envDev: [],
        _esMixtoTrans: true,
        _mixtoDe: nuevaVenta.id,
        transConfirmada: !!transConfirmadaInicial,
        _upd: Date.now() // refleja el checkbox, no queda pendiente para siempre
      };
      ventasNuevas.push(ventaTr);
      // saldoExtra ya es correcto, NO sumamos montoTrans2
    }

    // Forma funcional: agrega sobre el ventas/clientes MÁS RECIENTE, no sobre
    // el que había cuando se abrió esta pantalla (evita perder ventas o saldo
    // si esto se dispara más de una vez seguida).
    saveVentas(prev => {
      const base = [...prev, ...ventasNuevas];
      // Si esta venta es un cobro de deuda (opción del formulario, no el
      // botón rápido), también marcamos las ventas fiado más viejas.
      if (opcionSaldo === "cobro_deuda" && saldoExtra > 0) {
        const { ventasActualizadas, idsAfectados } = aplicarCobroAVentasFiado(base, c.id, saldoExtra);
        return ventasActualizadas.map(v => v.id === nuevaVenta.id ? {
          ...v,
          _ventasSaldadas: idsAfectados
        } : v);
      }
      return base;
    });
    // Prospecto → cliente fijo automático: a la 4ta compra real en su día
    // (esta cuenta si no es un cobro de deuda ni un cambio de envase) se
    // confirma solo, sin botón — pedido explícito del usuario (bajado de 5
    // a 4 el 17/11/2026, y se le asigna posición al pasar a fijo: antes
    // quedaba sin "orden" asignado).
    const esVentaReal = opcionSaldo !== "cobro_deuda" && opcionSaldo !== "cambio_envase" && opcionSaldo !== "devolucion_envase";
    const comprasPrevias = ventas.filter(v => v.clienteId === c.id && !v._esCobro && !v._esAjuste && !v._esAjusteEnvases && !v._esCambio && !v._esMixtoTrans).length;
    const totalComprasConEsta = comprasPrevias + (esVentaReal ? 1 : 0);
    const confirmarProspecto = c.esProspecto && totalComprasConEsta >= 4;
    saveClientes(prev => {
      const movidos = aplicarMovimientoEnvases(prev, ventas, c.id, nuevaVenta.envPrest, nuevaVenta.envDev);
      // Posición: al final de la lista del día (siguiente orden disponible),
      // sin preguntar — se calcula sobre los demás clientes de ESE día.
      const ordenNuevo = confirmarProspecto ? Math.max(0, ...movidos.filter(c2 => c2.dia === c.dia && c2.id !== c.id).map(c2 => Number(c2.orden) || 0)) + 1 : null;
      return movidos.map(c2 => c2.id === c.id ? {
        ...c2,
        saldo: (Number(c2.saldo) || 0) + saldoExtra,
        ...(confirmarProspecto ? { esProspecto: false, orden: ordenNuevo } : {})
      } : c2);
    });
    // Si el cliente tenía recordatorios pendientes en Agenda, se resuelven
    // solos al registrarle una venta — no hace falta ir a Agenda a tocar "✓".
    saveRecordatorios(prev => (prev || []).map(r => r.clienteId === c.id && !r.confirmado ? {
      ...r,
      confirmado: true,
      _upd: Date.now()
    } : r));
  };
  const renumerarTrasEliminar = (lista, clienteEliminado) => {
    const {
      dia,
      orden
    } = clienteEliminado;
    if (!orden) return lista;
    return lista.map(c => c.dia === dia && (c.orden || 0) > orden ? {
      ...c,
      orden: c.orden - 1
    } : c);
  };
  const eliminarCliente = async clienteId => {
    // Guard anti doble-toque: ignora un segundo borrado del MISMO cliente
    // dentro de 3s (dos confirmaciones seguidas — la de acá y la de envases
    // si tiene — pueden hacer que el dedo vuelva a tocar por las dudas).
    const ahoraDel = Date.now();
    if (ultimoClienteBorradoRef.current.id === clienteId && ahoraDel - ultimoClienteBorradoRef.current.ts < 3000) {
      console.warn("⚠️ Borrado de cliente duplicado bloqueado (doble toque):", clienteId);
      return;
    }
    ultimoClienteBorradoRef.current = {
      id: clienteId,
      ts: ahoraDel
    };
    const eliminado = clientes.find(c => c.id === clienteId);
    if (eliminado) {
      const env = {
        sifon: (Number(eliminado.sifon) || 0) + (Number(eliminado.prestado?.sifon) || 0),
        bidon10: (Number(eliminado.bidon10) || 0) + (Number(eliminado.prestado?.bidon10) || 0),
        bidon20: (Number(eliminado.bidon20) || 0) + (Number(eliminado.prestado?.bidon20) || 0),
        dispenser: (Number(eliminado.dispenser) || 0) + (Number(eliminado.prestado?.dispenser) || 0)
      };
      const totalEnv = env.sifon + env.bidon10 + env.bidon20 + env.dispenser;
      if (totalEnv > 0) {
        const det = [env.sifon && `${env.sifon} Sifón 1.5L`, env.bidon10 && `${env.bidon10} Bidón 10L`, env.bidon20 && `${env.bidon20} Bidón 20L`, env.dispenser && `${env.dispenser} Dispenser`].filter(Boolean).join(" · ");
        // OJO: esto NO pregunta "¿eliminar?" de nuevo — el cliente YA se va
        // a borrar (eso se confirmó en el cartel anterior). Esta pregunta es
        // solo para el stock: si los envases vuelven a la Casa o se pierden.
        const devolvio = await window.lcConfirm(`Borrando a "${eliminado.nombre}"...\n\nTenía estos envases:\n${det}\n\n¿Los devolvió?\n\n• Confirmar = SÍ, sumarlos al stock (Casa)\n• Cancelar = NO, se dan por perdidos\n\n(Cualquiera de las dos opciones borra al cliente igual)`, {
          okText: "Sí, los devolvió",
          cancelText: "No, perdidos"
        });
        if (devolvio) {
          setStock(prev => {
            const s = JSON.parse(JSON.stringify(normStock(prev)));
            s.casa.sifon = (s.casa.sifon || 0) + env.sifon;
            s.casa.bidon10 = (s.casa.bidon10 || 0) + env.bidon10;
            s.casa.bidon20 = (s.casa.bidon20 || 0) + env.bidon20;
            s.casa.dispenser = (s.casa.dispenser || 0) + env.dispenser;
            syncData({
              stock: s
            });
            return s;
          });
        } else {
          // No se pudieron recuperar — quedan registrados como pérdida en
          // vez de desaparecer sin dejar rastro. El total general de stock
          // ya los deja de contar solo (salían de "En clientes"), esto es
          // nada más para poder revisar después cuánto se perdió y por qué.
          registrarPerdida(env, "Cliente eliminado sin recuperar envases", eliminado.nombre);
        }
      }
    }
    registrarTombstoneId("clientes", clienteId);
    saveClientes(prev => {
      let nc = prev.filter(c => c.id !== clienteId);
      if (eliminado) nc = renumerarTrasEliminar(nc, eliminado);
      return nc;
    });
    // Estos son borrados en CASCADA — no pasan por eliminarVenta ni por
    // onQuitarNoVisita (que ya dejan su propio tombstone), así que hay que
    // dejarlo acá también. Si no, borrar un cliente podía hacer que sus
    // ventas o marcas de "no visita" volvieran solas.
    ventas.filter(v => v.clienteId === clienteId).forEach(v => registrarTombstoneId("ventas", v.id));
    (noVisitas || []).filter(v => v.clienteId === clienteId).forEach(v => registrarTombstoneNoVisita(v.clienteId, v.dia, v.fecha));
    (recordatorios || []).filter(r => r.clienteId === clienteId).forEach(r => registrarTombstoneId("recordatorios", r.id));
    saveVentas(prev => prev.filter(v => v.clienteId !== clienteId));
    saveNoVisitas(prev => (prev || []).filter(v => v.clienteId !== clienteId));
    saveRecordatorios(prev => (prev || []).filter(r => r.clienteId !== clienteId));
    irA("clientes");
  };

  // ── Ajusta stock cuando se crea o edita el fijo de envases/dispenser de
  // un cliente. "antes" = valores previos (null si es alta nueva),
  // "despues" = valores nuevos.
  // REDISEÑADO 2026-10-14 (antes restaba de Depósito): Depósito está
  // rotulado en la pantalla de Stock como "vacíos nuevos, sin uso" — stock
  // recién comprado, todavía sin circular. Los envases que se le dejan a un
  // cliente (de alta o al editar su fijo) salen de la sodería primero —
  // son envases llenos que el repartidor ya tiene en circulación.
  // SEGUNDA VUELTA 2026-10-14 (pedido del usuario): si sodería no tiene
  // suficiente para cubrir lo que se le da al cliente, el resto se saca de
  // Depósito (en vez de dejar que sodería quede en negativo). Si en cambio
  // se le BAJA el fijo a un cliente (delta negativo), lo que devuelve
  // entra de nuevo a sodería, lista para usar — no a Depósito.
  const ajustarStockFijoCliente = (antes, despues) => {
    const a = antes || {};
    const d = despues || {};
    // Pedido del usuario (2026-10-22): separar "alta real de cliente"
    // (antes === null, cliente recién creado) de "corrección manual" a un
    // cliente que ya existía (ej. ✏️ Envases → Fijos) — antes las dos
    // compartían la misma nota y la Planilla no podía distinguirlas
    // ("Cliente nuevo" contaba cualquiera de las dos).
    const esAlta = !antes;
    // Pedido de Guillermo (19/11/2026): antes esto solo contemplaba los 4
    // productos de siempre — un producto nuevo se podía editar en ✏️
    // Envases pero el stock de Sodería/Depósito no se enteraba. Ahora
    // recorre la lista real de productos (misma que usa el Stock).
    const CLAVES_AJUSTE = clavesStock.map(c => c.clave);
    const delta = {};
    CLAVES_AJUSTE.forEach(k => { delta[k] = (Number(d[k]) || 0) - (Number(a[k]) || 0); });
    // TERCERA VUELTA 2026-10-14 (pedido del usuario: "necesito que todo el
    // círculo cierre, que esos envases se vean reflejados en la sodería y
    // no solo en el cliente"): corregir "Prestados" a mano (✏️ Envases)
    // antes solo tocaba el número del cliente — el envase "desaparecía" del
    // total general (ni en el cliente, ni en sodería, ni en depósito).
    // Ahora también mueve stock, igual que ya pasa con los Fijos. Para que
    // suba (corrección hacia más prestado) sale de sodería llena primero,
    // resto de Depósito — es como prestarle un envase de más. Para que baje
    // (una devolución que no se había registrado) entra a sodería como
    // VACÍO, no lleno — es un envase que vuelve de lo del cliente, hay que
    // lavarlo/llenarlo antes de poder vender con él.
    const ap = a.prestado || {};
    const dp = d.prestado || {};
    const deltaPrest = {};
    CLAVES_AJUSTE.forEach(k => { deltaPrest[k] = (Number(dp[k]) || 0) - (Number(ap[k]) || 0); });
    if (CLAVES_AJUSTE.every(k => !delta[k] && !deltaPrest[k])) return;
    setStock(prev => {
      const s = JSON.parse(JSON.stringify(normStock(prev)));
      if (!s.casa) s.casa = {};
      const detSoderia = {};
      const detDeposito = {};
      CLAVES_AJUSTE.forEach(k => {
        const dk = delta[k];
        if (!dk) return;
        if (dk > 0) {
          // Sale hacia el cliente: primero de sodería (hasta donde tenga),
          // y si no alcanza, el resto sale de Depósito.
          const deSoderia = Math.min(dk, Math.max(0, s.soderia[k] || 0));
          const resto = dk - deSoderia;
          s.soderia[k] = (s.soderia[k] || 0) - deSoderia;
          if (deSoderia) detSoderia[k] = -deSoderia;
          if (resto > 0) {
            s.casa[k] = Math.max(0, (s.casa[k] || 0) - resto);
            detDeposito[k] = -resto;
          }
        } else {
          // Se le bajó el fijo: lo que devuelve vuelve a sodería.
          s.soderia[k] = (s.soderia[k] || 0) - dk;
          detSoderia[k] = -dk;
        }
      });
      const detSoderiaPrest = {};
      const detDepositoPrest = {};
      const detSoderiaVaciosPrest = {};
      CLAVES_AJUSTE.forEach(k => {
        const dk = deltaPrest[k];
        if (!dk) return;
        if (dk > 0) {
          const deSoderia = Math.min(dk, Math.max(0, s.soderia[k] || 0));
          const resto = dk - deSoderia;
          s.soderia[k] = (s.soderia[k] || 0) - deSoderia;
          if (deSoderia) detSoderiaPrest[k] = -deSoderia;
          if (resto > 0) {
            s.casa[k] = Math.max(0, (s.casa[k] || 0) - resto);
            detDepositoPrest[k] = -resto;
          }
        } else {
          s.soderia_vacios[k] = (s.soderia_vacios[k] || 0) - dk;
          detSoderiaVaciosPrest[k] = -dk;
        }
      });
      if (window._lcRegistrarMovimientoStock) {
        // Pedido del usuario: "necesito que se vea quien fue el que
        // devolvio y a quien se le presto" — antes estas notas eran
        // anónimas (no decían de qué cliente era el ajuste). Ahora llevan
        // el nombre al final, así la Planilla puede armar el detalle por
        // cliente (ver 07-menu.js, tarjeta "Movimiento de envases de hoy").
        const nombreCli = (esAlta ? d.nombre : a.nombre) || "Cliente";
        const notaFijo = esAlta ? `Envases fijos de cliente nuevo — ${nombreCli}` : `Envases fijos de cliente (corrección manual) — ${nombreCli}`;
        const notaFijoDeposito = esAlta ? `Envases fijos de cliente nuevo — faltó en sodería, se completó desde Depósito — ${nombreCli}` : `Envases fijos de cliente (corrección manual) — faltó en sodería, se completó desde Depósito — ${nombreCli}`;
        if (Object.keys(detSoderia).length) window._lcRegistrarMovimientoStock("ajuste", detSoderia, notaFijo);
        if (Object.keys(detDeposito).length) window._lcRegistrarMovimientoStock("ajuste", detDeposito, notaFijoDeposito);
        if (Object.keys(detSoderiaPrest).length) window._lcRegistrarMovimientoStock("ajuste", detSoderiaPrest, `Envases prestados de cliente (corrección manual) — ${nombreCli}`);
        if (Object.keys(detDepositoPrest).length) window._lcRegistrarMovimientoStock("ajuste", detDepositoPrest, `Envases prestados de cliente — faltó en sodería, se completó desde Depósito — ${nombreCli}`);
        if (Object.keys(detSoderiaVaciosPrest).length) window._lcRegistrarMovimientoStock("ajuste", detSoderiaVaciosPrest, `Envases prestados de cliente — devolución registrada manualmente — ${nombreCli}`);
      }
      syncData({
        stock: s
      });
      return s;
    });
  };

  // ── Registrar un envase roto/perdido EN CASA DE UN CLIENTE (sin borrarlo) ──
  // Usado por el panel de "romper/perder" en la ficha del cliente. A
  // diferencia de un editar cliente común, acá el envase NO volvió al
  // depósito — se rompió o se perdió estando afuera. Por eso reduce el fijo
  // del cliente directamente (sin pasar por ajustarStockFijoCliente, que
  // asumiría que volvió a Casa) y lo deja anotado en el historial de
  // pérdidas para poder revisarlo después.
  const registrarPerdidaCliente = (clienteId, producto, cantidad) => {
    let cant = Math.round(Number(cantidad) || 0);
    if (cant <= 0) return;
    const cli = clientes.find(c => c.id === clienteId);
    if (!cli) return;
    // Igual criterio que aplicarMovimientoEnvases: descuenta primero de lo
    // PRESTADO (el envase roto puede ser uno prestado, no necesariamente
    // uno de los fijos) y, si sobra cantidad, recién ahí del fijo. Antes
    // esto siempre restaba del fijo aunque el cliente no tuviera fijos de
    // ese producto (ej. dispenser fijo=0, prestado=1) — quedaba clampeado
    // en 0 sin descontar nada, y el total "en clientes" no bajaba aunque
    // la pérdida ya se hubiera anotado en el historial.
    const prestadoActual = prestadoClienteDe(cli, producto, ventas);
    const deLoPrestado = Math.min(prestadoActual, cant);
    const nuevoPrestado = prestadoActual - deLoPrestado;
    cant -= deLoPrestado;
    const nuevoValor = Math.max(0, (Number(cli[producto]) || 0) - cant);
    saveClientes(prev => prev.map(c => c.id === clienteId ? {
      ...c,
      [producto]: nuevoValor,
      prestado: {
        ...(c.prestado || {}),
        [producto]: nuevoPrestado
      }
    } : c));
    registrarPerdida({ [producto]: Math.round(Number(cantidad) || 0) }, "Roto/perdido en lo del cliente", cli.nombre);
  };

  // ── Unificación de duplicados SEGURA: prioriza el DOMICILIO ──
  // Mismo nombre+día pero domicilios distintos = probablemente personas diferentes → viene desmarcado
  // Tombstone genérico por id — usado para clientes, productos y
  // recordatorios borrados (mismo problema y misma solución que ventas y
  // noVisitas: el merge por id/_upd solo sabe "agregar si falta", nunca
  // "sacar si lo borraron localmente" — sin esto, un borrado podía revivir
  // solo si la nube todavía tenía la copia vieja en el próximo refetch).
  const registrarTombstoneId = (entidad, id) => {
    try {
      // Mismo formato de clave que ya usan ventas ("cat_ventas_tombstone_v1")
      // y noVisitas ("cat_novisitas_tombstone_v1") — así el merge de ventas
      // en cascada (ver eliminarCliente) escribe en el MISMO lugar que ya
      // lee el filtro de tombstones de ventas.
      const key = `cat_${entidad}_tombstone_v1`;
      const ahoraT = Date.now();
      const prevT = JSON.parse(localStorage.getItem(key) || "[]");
      const CUARENTA_CINCO_DIAS = 45 * 24 * 60 * 60 * 1000;
      // Pedido de Guillermo (2026-12-09): un cliente eliminado no debe poder
      // volver a aparecer nunca, así que su marca de borrado no se poda por
      // antigüedad (las demás entidades siguen podándose a los 45 días).
      const vivoT = entidad === "clientes" ? prevT : prevT.filter(t => ahoraT - t.ts < CUARENTA_CINCO_DIAS);
      vivoT.push({
        id,
        ts: ahoraT
      });
      localStorage.setItem(key, JSON.stringify(vivoT));
      // Compartir la marca: sin esto, los otros dispositivos resucitan el registro.
      syncData({
        tombstones: juntarTombstonesLocales()
      });
    } catch {}
  };
  // Deja constancia de una marca de "no visita" borrada (Desmarcar / eliminar
  // del historial) — mismo mecanismo que el tombstone de ventas, ver ahí.
  const registrarTombstoneNoVisita = (clienteIdT, diaT, fechaT) => {
    try {
      const ahoraT = Date.now();
      const prevT = JSON.parse(localStorage.getItem("cat_novisitas_tombstone_v1") || "[]");
      const CUARENTA_CINCO_DIAS = 45 * 24 * 60 * 60 * 1000;
      const vivoT = prevT.filter(t => ahoraT - t.ts < CUARENTA_CINCO_DIAS);
      vivoT.push({
        clave: `${clienteIdT}|${diaT}|${fechaT}`,
        ts: ahoraT
      });
      localStorage.setItem("cat_novisitas_tombstone_v1", JSON.stringify(vivoT));
      // Compartir la marca: sin esto, los otros dispositivos resucitan la marca de visita.
      syncData({
        tombstones: juntarTombstonesLocales()
      });
    } catch {}
  };
  // Extraído para poder usarse tanto desde la pantalla completa de venta
  // (pantalla "venta") como desde la tarjeta compacta en la lista de
  // clientes: marca "no quiere" y, si quedaron envases prestados/devueltos
  // cargados, registra igual ese movimiento (mismo comportamiento de antes).
  const registrarNoQuiereConEnvases = (clienteIdObj, envPrest, envDev) => {
    const cli = clientes.find(c => c.id === clienteIdObj);
    const nv = [...(noVisitas || []).filter(v => !(v.clienteId === clienteIdObj && v.dia === diaActual && v.fecha === fechaActual)), {
      clienteId: clienteIdObj,
      dia: diaActual,
      fecha: fechaActual,
      motivo: "noquiso",
      _upd: Date.now()
    }];
    saveNoVisitas(nv);
    const _ep = (envPrest || []).filter(e => e.prod && Number(e.cant) > 0);
    const _ed = (envDev || []).filter(e => e.prod && Number(e.cant) > 0);
    if (_ep.length || _ed.length) {
      const fk = new Date().toLocaleDateString("en-CA");
      saveVentas(prev => [...prev, {
        id: Date.now(),
        clienteId: clienteIdObj,
        cliente: cli ? cli.nombre : "",
        dia: diaActual,
        fechaKey: fk,
        fecha: new Date().toLocaleString("es-AR"),
      hora: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }),
        detalle: [{
          nombre: "Movimiento de envases (No quiere)",
          cantidad: 1,
          precio: 0,
          total: 0
        }],
        pago: "-",
        obs: "Envases marcados al no comprar",
        neto: 0,
        bruto: 0,
        desc: 0,
        costo: 0,
        ganancia: 0,
        pagadoNum: 0,
        saldoDelta: 0,
        envPrest: _ep,
        envDev: _ed,
        _esAjuste: true
      }]);
      saveClientes(prev => aplicarMovimientoEnvases(prev, ventas, clienteIdObj, _ep, _ed));
    }
    return nv;
  };
  // ── Dejar rastro de una corrección manual de envases (♻️ Envases → Prestados) ──
  // BUG REPORTADO: un cliente devolvía/recibía envases prestados corrigiendo
  // a mano con el botón ♻️ Envases (PieEnvases, en 04-componentes.js) y esa
  // devolución no aparecía en el resumen de "vacíos recibidos" del Cierre
  // del día. Causa: PieEnvases llama a window._lcRegistrarAjusteEnvases
  // para dejar constancia del movimiento del día, pero esa función nunca
  // había sido definida en ningún archivo del proyecto (mismo tipo de bug
  // que lcAlert/lcConfirm, ver comentario en index.html) — la llamada
  // quedaba en silencio (`window._lcRegistrarAjusteEnvases && ...`) y el
  // cambio de "Prestados" solo tocaba c.prestado, sin dejar registro del
  // día. OJO: acá NO se vuelve a tocar c.prestado (eso ya lo hizo PieEnvases
  // con onEditar) — esta función solo registra el movimiento para que lo
  // sume el resumen de la Planilla, igual que ya hacen las ventas normales
  // y dispMovs para el dispenser.
  const registrarAjusteEnvasesManual = (clienteId, nombreCliente, cambios) => {
    const prestChanges = (cambios || []).filter(x => x.campo === "Prestados");
    if (!prestChanges.length) return;
    const envPrest = [];
    const envDev = [];
    prestChanges.forEach(x => {
      const delta = Number(x.despues) - Number(x.antes);
      if (!delta) return;
      if (x.producto === "Dispenser") {
        // El dispenser se informa en el Cierre vía dispMovs, no vía
        // envPrest/envDev (ver registrarDispMov más arriba).
        registrarDispMov(clienteId, nombreCliente, delta);
        return;
      }
      if (delta > 0) envPrest.push({ prod: x.producto, cant: delta });
      else envDev.push({ prod: x.producto, cant: -delta });
    });
    if (!envPrest.length && !envDev.length) return;
    const fk = new Date().toLocaleDateString("en-CA");
    saveVentas(prev => [...prev, {
      id: Date.now(),
      clienteId,
      cliente: nombreCliente || "",
      dia: diaActual,
      fechaKey: fk,
      fecha: new Date().toLocaleString("es-AR"),
      hora: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }),
      detalle: [{
        nombre: "Corrección de envases",
        cantidad: 1,
        precio: 0,
        total: 0
      }],
      pago: "-",
      obs: "Corrección manual de envases prestados (♻️ Envases)",
      neto: 0,
      bruto: 0,
      desc: 0,
      costo: 0,
      ganancia: 0,
      pagadoNum: 0,
      saldoDelta: 0,
      envPrest,
      envDev,
      _esAjuste: true,
      _esAjusteEnvases: true
    }]);
  };
  window._lcRegistrarAjusteEnvases = registrarAjusteEnvasesManual;
  window._lcMarcarRevisadoRelevamiento = marcarRevisadoRelevamiento;
  // Retirar cliente por inactividad (4+ visitas seguidas sin comprar,
  // marcado desde el perfil del cliente), o porque se fue/desapareció del
  // reparto: da de baja al cliente y pregunta por los envases que tenía —
  // mismo criterio que eliminarCliente (ver más arriba). No se borra el
  // historial de ventas, solo se limpia su asignación de envases y se
  // marca _retirado para que salga de las listas del día.
  // 2026-10-14: antes esto SIEMPRE sumaba los envases al depósito, sin
  // preguntar — no había forma de anotar que un cliente se fugó o
  // desapareció CON los envases. Ahora pregunta igual que al eliminar un
  // cliente: si no los devolvió, quedan en Pérdidas con su nombre.
  const retirarCliente = async clienteId => {
    const cli = clientes.find(c => c.id === clienteId);
    if (!cli) return;
    const totalEnvases = {
      sifon: (Number(cli.sifon) || 0) + (Number(cli.prestado?.sifon) || 0),
      bidon10: (Number(cli.bidon10) || 0) + (Number(cli.prestado?.bidon10) || 0),
      bidon20: (Number(cli.bidon20) || 0) + (Number(cli.prestado?.bidon20) || 0),
      dispenser: (Number(cli.dispenser) || 0) + (Number(cli.prestado?.dispenser) || 0)
    };
    const totalEnv = totalEnvases.sifon + totalEnvases.bidon10 + totalEnvases.bidon20 + totalEnvases.dispenser;
    const detalleTexto = [totalEnvases.sifon > 0 && `${totalEnvases.sifon} sifón`, totalEnvases.bidon10 > 0 && `${totalEnvases.bidon10} bidón 10L`, totalEnvases.bidon20 > 0 && `${totalEnvases.bidon20} bidón 20L`, totalEnvases.dispenser > 0 && `${totalEnvases.dispenser} dispenser`].filter(Boolean).join(", ") || "ningún envase asignado";
    let devolvio = true;
    if (totalEnv > 0) {
      devolvio = await window.lcConfirm(`Vas a retirar a "${cli.nombre}" (${detalleTexto}) y darlo de baja del reparto.\n\n¿Los devolvió?\n\n• Confirmar = SÍ, sumarlos al depósito\n• Cancelar = NO, se dan por perdidos (se fugó/desapareció con ellos)\n\n(Cualquiera de las dos opciones lo retira igual)`, {
        okText: "Sí, los devolvió",
        cancelText: "No, perdidos"
      });
    } else {
      if (!window.confirm(`Vas a retirar a ${cli.nombre} (ningún envase asignado) y darlo de baja del reparto. ¿Confirmás?`)) return;
    }
    if (totalEnv > 0 && devolvio) {
      setStock(prev => {
        const s = JSON.parse(JSON.stringify(prev || {}));
        if (!s.casa) s.casa = {
          sifon: 0,
          bidon10: 0,
          bidon20: 0,
          dispenser: 0
        };
        ["sifon", "bidon10", "bidon20", "dispenser"].forEach(k => {
          s.casa[k] = (s.casa[k] || 0) + (totalEnvases[k] || 0);
        });
        syncData({
          stock: s
        });
        return s;
      });
      // Queda anotado en el historial de Movimientos (antes esto no dejaba
      // rastro — ni en Stock ni en la Planilla del día de ese día) para
      // poder ver después cuánto volvió al depósito por clientes retirados.
      if (window._lcRegistrarMovimientoStock) {
        const det = {};
        ["sifon", "bidon10", "bidon20", "dispenser"].forEach(k => {
          if (totalEnvases[k]) det[k] = totalEnvases[k];
        });
        if (Object.keys(det).length) window._lcRegistrarMovimientoStock("retiro", det, `Cliente retirado: ${cli.nombre}`);
      }
    } else if (totalEnv > 0 && !devolvio) {
      // No se pudieron recuperar — mismo tratamiento que al eliminar un
      // cliente: quedan en Pérdidas con su nombre, no desaparecen sin dejar
      // rastro ni se le suman de prepo al depósito.
      registrarPerdida(totalEnvases, "Cliente retirado sin recuperar envases (se fugó/desapareció)", cli.nombre);
    }
    saveClientes(prev => (prev || []).map(c => c.id === clienteId ? {
      ...c,
      sifon: 0,
      bidon10: 0,
      bidon20: 0,
      dispenser: 0,
      prestado: {
        sifon: 0,
        bidon10: 0,
        bidon20: 0,
        dispenser: 0
      },
      _retirado: true,
      _upd: Date.now()
    } : c));
    irA("clientes");
  };
  // Pedido del usuario (2026-11-13): un cobro de deuda (pago "transferencia",
  // puede venir de la ficha del cliente o de "Fiados pendientes") queda
  // marcado como pagadas/parcialmente pagadas las ventas fiado más viejas
  // apenas se crea, SIN esperar a confirmar la transferencia. Si el cliente
  // termina transfiriendo de menos (o de más) hay que poder corregir el
  // monto del cobro ANTES de confirmarlo, sin dejar ventas fiado mal
  // marcadas. Revierte con revertirAplicacionCobro (exacto, usando
  // _montosAplicados) y vuelve a aplicar con el monto correcto.
  const editarMontoCobro = (ventaId, nuevoMonto) => {
    const vC = ventas.find(v => v.id === ventaId);
    if (!vC || !vC._esCobro) return;
    const nm = Math.round(Number(nuevoMonto) || 0);
    if (nm <= 0) {
      lcAlert("El monto tiene que ser mayor a $0. Si querés anularlo del todo, eliminá el cobro.");
      return;
    }
    const montoAnterior = Number(vC.pagadoNum) || 0;
    if (nm === montoAnterior) return;
    registrarAuditoria("editada", {
      clienteId: vC.clienteId,
      cliente: vC.cliente || "",
      fechaVenta: vC.fecha || "",
      pagoAntes: "Cobro de deuda",
      pagoDespues: "Cobro de deuda (editado)",
      montoAntes: montoAnterior,
      montoDespues: nm
    });
    saveVentas(prev => {
      // 1) Revertir exactamente lo que este cobro había marcado en las
      // ventas fiado afectadas (deja esas ventas como estaban ANTES de
      // este cobro, sin tocar pagos parciales de otros cobros).
      const revertidas = revertirAplicacionCobro(prev, vC._montosAplicados);
      // 2) Volver a aplicar, ahora con el monto correcto.
      const { ventasActualizadas, idsAfectados, montosAplicados } = aplicarCobroAVentasFiado(revertidas, vC.clienteId, nm);
      return ventasActualizadas.map(v => v.id === ventaId ? {
        ...v,
        pagadoNum: nm,
        saldoDelta: nm,
        saldoDespues: (v.saldoAntes || 0) + nm,
        obs: `Cobro de deuda ${fmt(nm)} (${v.pago}) · editado de ${fmt(montoAnterior)}`,
        _ventasSaldadas: idsAfectados,
        _montosAplicados: montosAplicados,
        _upd: Date.now()
      } : v);
    });
    // El saldo del cliente ya tenía sumado el monto viejo del cobro: se le
    // resta ese y se le suma el nuevo (delta puro, seguro aplicar sobre el
    // saldo más reciente).
    const deltaSaldo = nm - montoAnterior;
    saveClientes(prev => prev.map(c => c.id === vC.clienteId ? {
      ...c,
      saldo: (Number(c.saldo) || 0) + deltaSaldo
    } : c));
  };
  const eliminarVenta = ventaId => {
    // Guard anti doble-tap: ignora un segundo borrado del MISMO id dentro de 2s
    // (el diálogo de confirmación puede tardar en cerrarse y volver a tocarse
    // "Eliminar" en la misma fila restaría el saldo dos veces).
    const ahoraDel = Date.now();
    if (ultimoBorradoRef.current.id === ventaId && ahoraDel - ultimoBorradoRef.current.ts < 2000) {
      console.warn("⚠️ Borrado duplicado bloqueado (doble tap):", ventaId);
      return;
    }
    ultimoBorradoRef.current = {
      id: ventaId,
      ts: ahoraDel
    };
    const v = ventas.find(x => x.id === ventaId);
    if (!v) return;
    const eraMixta = (Number(v.montoTrans) || 0) > 0;
    // Calculamos qué se borra y el ajuste de saldo AHORA MISMO, de forma
    // sincrónica — no depende de cuándo React decida correr el actualizador
    // de saveVentas (eso fue lo que causaba el tilde en "No está"/"No quiere").
    let ajusteSaldoExtra = 0;
    const idsABorrar = new Set([ventaId]);
    ventas.forEach(x => {
      const ligada = x._esMixtoTrans && (x._mixtoDe === ventaId || x._mixtoDe === undefined && eraMixta && x.clienteId === v.clienteId && x.fechaKey === v.fechaKey);
      if (ligada) {
        idsABorrar.add(x.id);
        if ((Number(x.saldoDelta) || 0) !== 0) ajusteSaldoExtra += Number(x.saldoDelta);
      }
    });
    // Dejar constancia de qué se borró y CUÁNDO (tombstone) — es lo que usa
    // el merge de traerDeLaNube para no revivir esta venta si la nube todavía
    // tiene la copia vieja cuando llegue el próximo refetch. Sin esto, borrar
    // una venta podía no "pegar": desaparecía un instante y volvía sola.
    try {
      const ahoraTomb = Date.now();
      const tombPrevio = JSON.parse(localStorage.getItem("cat_ventas_tombstone_v1") || "[]");
      const CUARENTA_CINCO_DIAS = 45 * 24 * 60 * 60 * 1000;
      const tombVivo = tombPrevio.filter(t => ahoraTomb - t.ts < CUARENTA_CINCO_DIAS);
      const tombNuevo = [...idsABorrar].map(id => ({
        id,
        ts: ahoraTomb
      }));
      localStorage.setItem("cat_ventas_tombstone_v1", JSON.stringify([...tombVivo, ...tombNuevo]));
    } catch {}
    // Guardar lo borrado para poder "Deshacer" — antes de tocar nada
    const ventasBorradas = ventas.filter(x => idsABorrar.has(x.id));
    // Dejar constancia en Auditoría (Config → "📜 Auditoría de cambios") de
    // qué se borró — una vez que sale de `ventas` no queda rastro en el
    // historial del cliente, así que si no se registra acá se pierde del todo.
    ventasBorradas.filter(x => !x._esMixtoTrans).forEach(x => {
      const det = (Array.isArray(x.detalle) ? x.detalle : Object.values(x.detalle || {})).map(d => `${d.cantidad}× ${d.nombre}`).join(", ");
      registrarAuditoria("eliminada", {
        clienteId: x.clienteId,
        cliente: x.cliente || "",
        fechaVenta: x.fecha || "",
        detalleTxt: det || "(sin productos)",
        pago: x.pago || "",
        monto: x.neto || 0
      });
    });
    const ajusteTotal = v.saldoDelta + ajusteSaldoExtra;
    if (deshacerTimerRef.current) clearTimeout(deshacerTimerRef.current);
    setDeshacerVenta({
      ventasBorradas,
      clienteId: v.clienteId,
      ajusteTotal,
      ts: Date.now()
    });
    deshacerTimerRef.current = setTimeout(() => setDeshacerVenta(null), 8000);
    // Escribimos sobre el ventas MÁS RECIENTE (prev), no sobre el closure —
    // así, si se borran varias ventas una atrás de otra rápido, ninguna
    // "revive" por pisar el array con una versión vieja.
    saveVentas(prev => {
      let nv = prev.filter(x => !idsABorrar.has(x.id));
      // Limpieza: partes-transferencia huérfanas (su venta principal ya no existe)
      nv = nv.filter(x => !(x._esMixtoTrans && x._mixtoDe !== undefined && !nv.some(y => y.id === x._mixtoDe)));
      return nv;
    });
    // El saldo se resta sobre el saldo REAL más reciente del cliente (prev),
    // así ninguna reversión se pierde si borrás varias ventas seguidas.
    // Los envases también se revierten: lo que esa venta prestó se le
    // devuelve al cliente (se resta de prestado) y lo que devolvió se le
    // vuelve a prestar (se suma a prestado) — mismo helper, roles invertidos.
    saveClientes(prev => {
      let out = prev;
      ventasBorradas.forEach(x => {
        if ((x.envPrest?.length || 0) > 0 || (x.envDev?.length || 0) > 0) {
          out = aplicarMovimientoEnvases(out, ventas, x.clienteId, x.envDev, x.envPrest);
        }
      });
      return out.map(x => x.id === v.clienteId ? {
        ...x,
        saldo: (Number(x.saldo) || 0) - v.saldoDelta - ajusteSaldoExtra
      } : x);
    });
  };
  const deshacerUltimaVenta = () => {
    if (!deshacerVenta) return;
    if (deshacerTimerRef.current) clearTimeout(deshacerTimerRef.current);
    const {
      ventasBorradas,
      clienteId,
      ajusteTotal
    } = deshacerVenta;
    // Sacar del tombstone lo que se está restaurando — si no, el próximo
    // merge de la nube podría volver a borrarlo solo.
    try {
      const idsRestaurados = new Set(ventasBorradas.map(x => x.id));
      const tombPrevio = JSON.parse(localStorage.getItem("cat_ventas_tombstone_v1") || "[]");
      localStorage.setItem("cat_ventas_tombstone_v1", JSON.stringify(tombPrevio.filter(t => !idsRestaurados.has(t.id))));
    } catch {}
    saveVentas(prev => [...prev, ...ventasBorradas]);
    saveClientes(prev => {
      let out = prev;
      ventasBorradas.forEach(x => {
        if ((x.envPrest?.length || 0) > 0 || (x.envDev?.length || 0) > 0) {
          out = aplicarMovimientoEnvases(out, ventas, x.clienteId, x.envPrest, x.envDev);
        }
      });
      return out.map(x => x.id === clienteId ? {
        ...x,
        saldo: (Number(x.saldo) || 0) + ajusteTotal
      } : x);
    });
    setDeshacerVenta(null);
  };

  // Limpieza automática: partes-transferencia cuya venta principal ya fue eliminada
  React.useEffect(() => {
    const huerfanas = ventas.filter(v => v._esMixtoTrans && v._mixtoDe !== undefined && !ventas.some(x => x.id === v._mixtoDe));
    if (huerfanas.length > 0) {
      const ids = new Set(huerfanas.map(v => v.id));
      saveVentas(prev => prev.filter(v => !ids.has(v.id)));
    }
  }, [ventas]);
  const editarVenta = (ventaId, detalle, pago, montoPagado, saldoAplicado, obs, montoTrans2) => {
    // Guard anti doble-tap: ignora una segunda edición IDÉNTICA de la MISMA
    // venta dentro de 2s (mismo motivo que el guard de eliminarVenta).
    const firmaEdit = JSON.stringify({
      ventaId,
      detalle,
      pago,
      montoPagado,
      saldoAplicado,
      montoTrans2
    });
    const ahoraEdit = Date.now();
    if (ultimoEditadoRef.current.firma === firmaEdit && ahoraEdit - ultimoEditadoRef.current.ts < 2000) {
      console.warn("⚠️ Edición duplicada bloqueada (doble tap):", ventaId);
      return;
    }
    ultimoEditadoRef.current = {
      firma: firmaEdit,
      ts: ahoraEdit
    };
    const vV = ventas.find(v => v.id === ventaId);
    if (!vV) return;
    const esMixto = pago === "mixto";
    const ef = Number(montoPagado) || 0,
      tr = esMixto ? Number(montoTrans2) || 0 : 0;
    const pagoReal = esMixto ? "contado" : pago;
    // MIXTO: el cálculo usa el TOTAL pagado (ef+tr), igual que al registrar → el saldo queda bien
    const calc = calcVenta(detalle, pagoReal, esMixto ? String(ef + tr) : montoPagado, saldoAplicado, productos);
    const obsLimpia = (obs || "").replace(/\s*\[Mixto:[^\]]*\]/g, "");
    const obsFinal = esMixto && tr > 0 ? obsLimpia + ` [Mixto: ef $${ef} + tr $${tr}]` : obsLimpia;
    const eraMixta = (Number(vV.montoTrans) || 0) > 0;
    // BUG REAL ("el saldo del cliente queda mal al editar la forma de
    // pago"): si esta venta era fiado y YA se había cobrado (total o
    // parcialmente) con "Cobrar deuda" (aplicarCobroAVentasFiado marca
    // _pagada/_montoPagadoAcum en la venta), ese monto YA fue sumado una
    // vez al saldo del cliente cuando se registró el cobro (como una venta
    // _esCobro aparte). Si ahora se le cambia la forma de pago a algo
    // distinto de "fiado" (p.ej. "contado"), el cálculo de más abajo
    // acreditaría ese mismo monto una SEGUNDA vez si no se resta acá. Al
    // pasarla a no-fiado, además se limpian _pagada/_montoPagadoAcum: ya no
    // tiene sentido seguir rastreándola como deuda fiada pendiente/cobrada.
    const eraFiadoYaCobrado = vV.pago === "fiado" && (vV._pagada || (Number(vV._montoPagadoAcum) || 0) > 0);
    const montoYaCobrado = eraFiadoYaCobrado && pagoReal !== "fiado" ? Number(vV._montoPagadoAcum) || 0 : 0;
    // Buscar de forma sincrónica las partes-transferencia ligadas a esta venta
    // — no depende de cuándo React corra el actualizador de saveVentas.
    let ajusteLigadas = 0;
    let transConfirmadaPrevia = false;
    const idsLigados = new Set();
    ventas.forEach(v => {
      const ligada = v._esMixtoTrans && (v._mixtoDe === ventaId || v._mixtoDe === undefined && eraMixta && v.clienteId === vV.clienteId && v.fechaKey === vV.fechaKey);
      if (ligada) {
        idsLigados.add(v.id);
        if ((Number(v.saldoDelta) || 0) !== 0) ajusteLigadas += Number(v.saldoDelta);
        if (v.transConfirmada) transConfirmadaPrevia = true;
      }
    });
    // netDeltaCambio: cuánto CAMBIA el saldo por esta edición — es un delta puro,
    // no depende del saldo actual del cliente (por eso es seguro aplicarlo después
    // sobre el saldo más reciente, en vez de sobre el que había al abrir la pantalla).
    const netDeltaCambio = calc.saldoDelta - vV.saldoDelta - ajusteLigadas - montoYaCobrado;
    // Dejar constancia en Auditoría del antes/después — al editar se pisa
    // el valor viejo de la venta sin dejar rastro en el historial normal.
    if (vV.pago !== pagoReal || (Number(vV.neto) || 0) !== (Number(calc.neto) || 0)) {
      const detAntes = (Array.isArray(vV.detalle) ? vV.detalle : Object.values(vV.detalle || {})).map(d => `${d.cantidad}× ${d.nombre}`).join(", ");
      const detDespues = detalle.map(d => `${d.cantidad}× ${d.nombre}`).join(", ");
      registrarAuditoria("editada", {
        clienteId: vV.clienteId,
        cliente: vV.cliente || "",
        fechaVenta: vV.fecha || "",
        pagoAntes: vV.pago || "",
        pagoDespues: pagoReal,
        montoAntes: vV.neto || 0,
        montoDespues: calc.neto || 0,
        detalleAntes: detAntes || "(sin productos)",
        detalleDespues: detDespues || "(sin productos)"
      });
    }
    saveVentas(prev => {
      let nev = prev.filter(v => !idsLigados.has(v.id));
      nev = nev.map(v => v.id === ventaId ? {
        ...vV,
        detalle,
        pago: pagoReal,
        obs: obsFinal,
        saldoAplicado: saldoAplicado || 0,
        ...calc,
        montoEfec: esMixto ? ef : 0,
        montoTrans: tr,
        ...(montoYaCobrado > 0 ? { _pagada: false, _montoPagadoAcum: 0 } : {}),
        _upd: Date.now()
      } : v);
      if (esMixto && tr > 0) {
        const ventaTr = {
          id: Date.now() + 2,
          clienteId: vV.clienteId,
          cliente: vV.cliente,
          dia: vV.dia,
          fechaKey: vV.fechaKey,
          fecha: vV.fecha,
          detalle: [{
            nombre: "Pago mixto · transferencia",
            cantidad: 1,
            precio: tr,
            total: tr
          }],
          pago: "transferencia",
          obs: "[Parte transfer. de pago mixto]",
          saldoAplicado: 0,
          neto: tr,
          bruto: tr,
          desc: 0,
          costo: 0,
          ganancia: 0,
          pagadoNum: tr,
          saldoDelta: 0,
          envPrest: [],
          envDev: [],
          _esMixtoTrans: true,
          _mixtoDe: ventaId,
          transConfirmada: transConfirmadaPrevia,
          _upd: Date.now()
        };
        nev = [...nev, ventaTr];
      }
      return nev;
    });
    saveClientes(prev => prev.map(x => x.id === vV.clienteId ? {
      ...x,
      saldo: (Number(x.saldo) || 0) + netDeltaCambio
    } : x));
  };

  // Atajo para corregir rápido el monto de una venta normal (no-cobro)
  // pendiente de confirmar transferencia: el cliente dijo que iba a pagar
  // el total pero transfirió menos (o más). Reusa editarVenta tal cual
  // (misma lógica que ya recalcula saldo correctamente), solo cambiando
  // pagadoNum/montoPagado y dejando detalle/pago/saldoAplicado/obs iguales.
  const editarMontoVenta = (ventaId, nuevoMonto) => {
    const vE = ventas.find(v => v.id === ventaId);
    if (!vE || vE._esCobro) return;
    const nm = Math.round(Number(nuevoMonto) || 0);
    if (nm <= 0) {
      lcAlert("El monto tiene que ser mayor a $0.");
      return;
    }
    const detalleArr = Array.isArray(vE.detalle) ? vE.detalle : Object.values(vE.detalle || {});
    editarVenta(ventaId, detalleArr, vE.pago, String(nm), vE.saldoAplicado, vE.obs, vE.montoTrans);
  };
  // Pedido de Guillermo (23/11/2026): muchas veces el cliente dice "ya te
  // transfiero", queda la transferencia pendiente de confirmar, nunca llega
  // y en la próxima visita paga en efectivo. Antes no había forma de dejar
  // eso bien registrado: quedaba para siempre como transferencia pendiente,
  // o había que confirmarla "en falso" (lo cual ensucia la plata real
  // cobrada por transferencia). Este atajo pasa esa transferencia pendiente
  // a efectivo, dejando todo (saldo del cliente, auditoría, totales del
  // día) consistente con que en realidad se cobró en mano.
  // Pedido 13/12/2026: los cobros fuera de la ruta cargados ANTES del envío
  // automático (sin `_ecAparte`) de días sin reparto nunca llegaron a Emma
  // Control. El botón de "Cobros fuera de su día" les pone la marca y el
  // efecto de envío los manda una sola vez (transferencias, al confirmarse).
  // Solo toca cobros sin marca; los de días con planilla no se tocan porque
  // ya entraron en el total de esa planilla.
  // Pedido 13/12/2026: los cobros viejos que ya impactaron por otro lado (ej.
  // de otro mes) se marcan como "ya registrados": no se mandan a Emma Control
  // ni vuelven a aparecer como pendientes. `ya` false quita la marca.
  const marcarCobrosYaRegistradosEC = (ids, ya) => {
    const set = new Set((ids || []).map(String));
    if (set.size === 0) return;
    const ahora = Date.now();
    saveVentas(prev => prev.map(v => v && v._esCobro && !v._ecAparte && set.has(String(v.id)) ? {
      ...v,
      _ecYaRegistrado: ya !== false,
      _upd: ahora
    } : v));
  };
  const marcarCobrosViejosEC = ids => {
    const set = new Set((ids || []).map(String));
    if (set.size === 0) return;
    const ahora = Date.now();
    saveVentas(prev => prev.map(v => v && v._esCobro && !v._ecAparte && set.has(String(v.id)) ? {
      ...v,
      _ecAparte: true,
      _upd: ahora
    } : v));
  };
  const pasarTransferenciaAEfectivo = ventaId => {
    const v0 = ventas.find(v => v.id === ventaId);
    if (!v0) return;
    const NOTA = " [Pasado a efectivo: nunca llegó la transferencia]";
    // Caso 1: cobro de una deuda vieja (fiado) que se iba a saldar por
    // transferencia. El saldo del cliente ya se resolvió al cargar el
    // cobro (aplicarCobroAVentasFiado) — acá solo cambia la etiqueta de
    // cómo se cobró, no hay plata que recalcular.
    if (v0._esCobro) {
      registrarAuditoria("editada", {
        clienteId: v0.clienteId,
        cliente: v0.cliente || "",
        fechaVenta: v0.fecha || "",
        pagoAntes: "Cobro de deuda (transferencia)",
        pagoDespues: "Cobro de deuda (efectivo)",
        montoAntes: (v0.pagadoNum != null ? v0.pagadoNum : v0.neto) || 0,
        montoDespues: (v0.pagadoNum != null ? v0.pagadoNum : v0.neto) || 0
      });
      saveVentas(prev => prev.map(v => v.id === ventaId ? {
        ...v,
        pago: "contado",
        transConfirmada: true,
        obs: (v.obs || "") + NOTA,
        _upd: Date.now()
      } : v));
      return;
    }
    // Caso 2: la parte-transferencia de un pago mixto (registro satélite
    // ligado a una venta con efectivo + transferencia). Se mueve ese monto
    // de "montoTrans" a "montoEfec" en la venta principal, y el satélite
    // queda resuelto.
    if (v0._esMixtoTrans) {
      const monto = (v0.pagadoNum != null ? v0.pagadoNum : v0.neto) || 0;
      saveVentas(prev => prev.map(v => {
        if (v.id === v0._mixtoDe) return {
          ...v,
          montoEfec: (Number(v.montoEfec) || 0) + monto,
          montoTrans: Math.max(0, (Number(v.montoTrans) || 0) - monto),
          _upd: Date.now()
        };
        if (v.id === ventaId) return {
          ...v,
          pago: "contado",
          transConfirmada: true,
          obs: (v.obs || "") + NOTA,
          _upd: Date.now()
        };
        return v;
      }));
      return;
    }
    // Caso 3 (el pedido original): una venta normal del día con pago =
    // "transferencia" directo. Reusa editarVenta tal cual — misma lógica
    // que ya recalcula saldo/ganancia correctamente al cambiar la forma de
    // pago (y deja constancia en Auditoría) — solo que el destino es
    // "contado" en vez de elegido a mano.
    const detalleArr = Array.isArray(v0.detalle) ? v0.detalle : Object.values(v0.detalle || {});
    const monto = (v0.pagadoNum != null ? v0.pagadoNum : v0.neto) || 0;
    editarVenta(ventaId, detalleArr, "contado", String(monto), v0.saldoAplicado, (v0.obs || "") + NOTA, undefined);
  };
  // Acceso biométrico: solo se interpone si está activado en Config. Si no, la
  // app abre directo. Al confirmar la huella se saltea la portada y entra
  // derecho al menú: la huella ya cumple la función del botón "Ingresar".
  if (!accesoOk && lcBio2Activo()) return /*#__PURE__*/React.createElement(PantallaAccesoLC, {
    onOk: () => {
      setAccesoOk(true);
      // Se usa el setter funcional (no irA) para no depender del valor de
      // `pantalla` capturado cuando se montó la pantalla de acceso: la huella
      // puede confirmarse varios segundos después.
      setPantalla(p => p === "portada" ? "menu" : p);
      if ((window.location.hash.slice(1) || "portada") === "portada") {
        try {
          window.history.replaceState({
            pantalla: "menu"
          }, '', '#menu');
        } catch (e) {}
      }
    }
  });
  window._setScaleIdxLC = setScaleIdx;
  // Header clickeable: tocar el nombre de la empresa en CUALQUIER pantalla
  // vuelve al inicio (mismo patrón que _setScaleIdxLC, sin pasar props por
  // todas las pantallas — HeaderApp se usa en decenas de lugares).
  window._lcIrInicio = () => irA("menu");
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement(DatosAppContext.Provider, {
    value: {
      productos,
      todasVentas: ventas,
      recordatorios,
      onPerdida: registrarPerdida,
      onPerdidaCliente: registrarPerdidaCliente,
      clientes,
      ventas,
      stock: stockNorm,
      syncData
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.app,
      zoom: SCALES[scaleIdx]
    }
  }, /*#__PURE__*/React.createElement(SyncBar, {
    status: syncStatus,
    isOnline: isOnline
  }), sinEspacio && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#b91c1c",
      color: "#ffe4e4",
      padding: "8px 12px",
      fontSize: 12.5,
      lineHeight: 1.45,
      fontWeight: 500,
      textAlign: "center"
    }
  }, "⚠ No entra más en la memoria del equipo. Lo último puede no haber quedado guardado acá. ", isOnline ? "Está subiendo a la nube igual." : "SIN CONEXIÓN: no cierres la app hasta tener señal.", " Entrá a Ajustes › Mantenimiento para hacer lugar."), pantalla === "portada" && /*#__PURE__*/React.createElement(Portada, {
    onIngresar: () => irA("menu")
  }), pantalla === "menu" && /*#__PURE__*/React.createElement(MenuDias, {
    dias: DIAS,
    relevamientoActivo: relevamientoActivo,
    relevamientoFaltan: relevamientoFaltan,
    relevamientoTotal: relevamientoTotalClientes,
    diasSalteados: diasSalteados,
    onSaltearDia: registrarSalteoDia,
    mostrarTransferencias: mostrarTransferencias,
    setMostrarTransferencias: setMostrarTransferencias,
    onDia: d => {
      setDiaActual(d);
      irA("selectorFechaPlanilla");
    },
    onPlanillaAtajo: () => irA("atajoPlanillaSemana"),
    onResumen: () => irA("resumen"),
    onGananciaNeta: () => irA("gananciaNeta"),
    onConfig: tab => {
      setTabConfig(tab || "stock");
      irA("config");
    },
    onGestionClientes: () => irA("gestionClientes"),
    onStock: () => irA("stock"),
    onAgenda: () => irA("agenda"),
    onNuevoCliente: () => irA("nuevoCliente"),
    onPromociones: () => {
      setNuevoEsProspecto(true);
      irA("nuevoCliente");
    },
    onVolver: () => irA("portada"),
    darkMode: darkMode,
    onToggleDark: () => setDarkMode(!darkMode),
    scaleIdx: scaleIdx,
    onToggleScale: () => setScaleIdx(i => (i + 1) % 4),
    scaleLabel: SCALE_LABELS[scaleIdx],
    clientes: clientes,
    ventas: ventas,
    stock: stockNorm,
    planillas: planillas,
    recordatoriosActivos: recordatoriosActivos,
    onConfirmarRecordatorio: id => saveRecordatorios(prev => (prev || []).map(r => r.id === id ? {
      ...r,
      confirmado: true,
      _upd: Date.now()
    } : r)),
    onVerConfirmaciones: dia => {
      // BUG REPORTADO: al tocar "Martes · 2 transfer. sin confirmar" desde
      // el menú mientras había una ruta activa en OTRO día (ej: Miércoles),
      // la pantalla de Transferencias quedaba mostrando el día viejo
      // (diaActual) en vez del día que se tocó — se veía "0 pendientes"
      // aunque el cartel decaía que había. El único lugar que llama a esto
      // (07-menu.js) SIEMPRE manda un día explícito al tocar una fila
      // puntual, así que acá no hay riesgo de "pisar" nada — el día tocado
      // tiene que ganar siempre.
      if (dia) setDiaActual(dia);
      irA("confirmacionesDia");
    },
    transferenciasPendientes: DIAS.map(dia => {
      const vts = ventas.filter(v => v.dia === dia && v.pago === "transferencia" && !v.transConfirmada);
      if (!vts.length) return null;
      const fechas = [...new Set(vts.map(v => v.fechaKey))].sort().reverse();
      return {
        dia,
        fecha: fechas[0] || "",
        count: vts.length,
        monto: vts.reduce((a, v) => a + (v.pagadoNum || v.neto || 0), 0),
        ventas: vts
      };
    }).filter(Boolean),
    zonasReparto: zonasReparto,
    onSetZona: (dia, zona) => {
      const nz = {
        ...zonasReparto,
        [dia]: zona
      };
      setZonasReparto(nz);
      syncData({
        zonasReparto: nz
      });
    },
    onDiaHoy: (dia, fechaKey) => {
      setDiaActual(dia);
      setFechaActual(fechaKey);
      setFechaObj(new Date(fechaKey + "T12:00:00"));
      // Si el camión ya se cargó hoy, no repetir la pantalla de "cargar envases"
      // cada vez que se vuelve a este día — ir directo a la lista de clientes.
      const yaIniciado = planillas[`${dia}_${fechaKey}`]?.iniciado;
      setOrigenClientes(yaIniciado ? "menu" : null);
      irA(yaIniciado ? "clientes" : "inicioReparto");
    },
    onDiaResumen: (dia, fechaKey) => {
      setDiaActual(dia);
      setFechaActual(fechaKey);
      setFechaObj(new Date(fechaKey + "T12:00:00"));
      // Atajo directo desde el menú (día ya "Listo") a la planilla, saltando
      // selectorFechaPlanilla/diaPrincipal — "Volver" tiene que deshacer ese
      // mismo salto (mismo criterio que origenClientes para "clientes").
      setOrigenFecha("menu");
      irA("planilla");
    },
    onIrResumenOtroDia: (diaArg, fk, grupos) => {
      setResumenOtroDiaInfo({ dia: diaArg, fecha: fk, grupos, volverA: "menu" });
      irA("resumenOtroDia");
    },
    noVisitas: noVisitas || [],
    onFiados: () => irA("fiadosPendientes"),
    onMapaClientes: () => irA("mapaClientes"),
    onDormidos: () => irA("clientesDormidos"),
    // Reemplazan a "diaPrincipal" (pantalla intermedia sin datos que solo
    // preguntaba Planilla-o-Clientes): ahora esa elección se hace en el
    // propio menú, tocando el día, y estos dos props van directo al mismo
    // destino al que iba diaPrincipal — mismo criterio de "saltar Inicio del
    // reparto si el camión ya salió hoy" que ya usaba onIrClientes.
    onIrPlanillaDia: d => {
      setDiaActual(d);
      irA("selectorFechaPlanilla");
    },
    onIrClientesDia: d => {
      setDiaActual(d);
      // Bug reportado 2026-12-10 (Jarvis por voz: "andá a los clientes de
      // hoy"): esto usaba fechaActual tal cual estaba guardada del uso
      // anterior, sin chequear que siguiera siendo una fecha válida para
      // HOY -- si quedó una fecha vieja guardada (de ayer o de otro día) y
      // justo ese día+fecha vieja tenía una planilla "iniciado", se entraba
      // derecho a esa fecha vieja y toda venta nueva se registraba ahí, no
      // hoy. Si el día pedido es el día real de HOY, se fuerza la fecha de
      // hoy antes de decidir a dónde entrar.
      const NOMBRES_DIA_ICD = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
      const hoyKeyICD = new Date().toLocaleDateString("en-CA");
      const esHoyICD = NOMBRES_DIA_ICD[new Date().getDay()] === d;
      const fechaParaUsar = esHoyICD && fechaActual !== hoyKeyICD ? hoyKeyICD : fechaActual;
      if (fechaParaUsar !== fechaActual) setFechaActual(fechaParaUsar);
      const yaIniciado = fechaParaUsar && planillas[`${d}_${fechaParaUsar}`]?.iniciado;
      setOrigenClientes(yaIniciado ? "menu" : null);
      irA(yaIniciado ? "clientes" : "selectorFechaClientes");
    },
    // Abrir la ficha de un cliente en deuda directo desde el cartel "⚠ N
    // clientes deben" del Menú. origenDetalle:"menu" hace que "Volver"
    // regrese acá en vez de a la lista de Clientes del día.
    onVerDeudor: (c, d) => {
      // RAÍZ DEL BUG 2026-10-17: esta es, probablemente, la causa real de
      // las planillas fantasma — mirar "N clientes deben" y tocar un
      // deudor es una acción de todos los días, y antes pisaba diaActual
      // (la variable global que usa TODA la app) con el día propio de ESE
      // cliente, aunque hubiera una ruta real en curso (ej. Jueves). Desde
      // ahí, cualquier venta o auto-guardado quedaba atado al día del
      // deudor en vez de al día que de verdad se estaba trabajando. Ahora
      // sólo se usa "d" si no había ninguna ruta activa — ver el día del
      // cliente queda igual, sólo que ya no corre el riesgo de "robarse"
      // el día activo. Si no hay ruta activa, se prioriza el día de HOY
      // sobre el día propio del deudor (ver diaDeHoyOCliente).
      if (!diaActual) setDiaActual(diaDeHoyOCliente(d));
      setClienteId(c.id);
      setOrigenDetalle("menu");
      irA("detalleCliente");
    }
  }), pantalla === "confirmacionesDia" && /*#__PURE__*/React.createElement(ConfirmacionesDia, {
    dia: diaActual || "todos los días",
    ventas: ventas.filter(v => v.pago === "transferencia" && (!diaActual || v.dia === diaActual)),
    clientes: clientes,
    onConfirmar: ventaId => {
      saveVentas(prev => prev.map(v => v.id === ventaId ? {
        ...v,
        transConfirmada: !v.transConfirmada,
        _upd: Date.now()
      } : v));
    },
    onEditarMontoCobro: editarMontoCobro,
    onEditarMontoVenta: editarMontoVenta,
    onPasarAEfectivo: pasarTransferenciaAEfectivo,
    onVolver: () => {
      setMostrarTransferencias(true);
      irA("menu");
    }
  }), pantalla === "atajoPlanillaSemana" && /*#__PURE__*/React.createElement(AtajoPlanillaSemana, {
    planillas: planillas,
    ventas: ventas,
    onMandarCobrosViejosEC: marcarCobrosViejosEC,
    onMarcarCobrosYaRegistradosEC: marcarCobrosYaRegistradosEC,
    clientes: clientes,
    noVisitas: noVisitas,
    onSeleccionar: (fk, dia) => {
      setDiaActual(dia);
      setFechaActual(fk);
      setOrigenFecha("atajo");
      irA("planilla");
    },
    onIrResumenOtroDia: (diaArg, fk, grupos) => {
      setResumenOtroDiaInfo({ dia: diaArg, fecha: fk, grupos, volverA: "atajoPlanillaSemana" });
      irA("resumenOtroDia");
    },
    onVolver: () => irA("menu")
  }),
  // "diaPrincipal" (pantalla intermedia Planilla/Clientes) fue reemplazada
  // por los atajos onIrPlanillaDia/onIrClientesDia del Menú (ver comentario
  // más abajo, junto a esos props) — el componente DiaPrincipal se borró en
  // ese momento, pero esta rama de render y varios irA("diaPrincipal")
  // quedaron apuntando a un componente que ya no existe. BUG REPORTADO
  // 2026-10-15: "Algo salió mal — DiaPrincipal is not defined", la app
  // entera quedaba en blanco apenas algo navegaba para acá (ej. "Volver"
  // desde Fechas de visita). Se saca la rama entera y se redirigen todos
  // los irA("diaPrincipal") que quedaban (jarvisIrDia, el onDia del Menú —
  // ya sin uso ahí — y "Volver" de los dos SelectorFecha) a destinos reales.
  pantalla === "selectorFechaPlanilla" && /*#__PURE__*/React.createElement(SelectorFecha, {
    dia: diaActual,
    clientes: clientes,
    planillas: planillas,
    ventas: ventas,
    noVisitas: noVisitas,
    // BUG REPORTADO 2026-10-15: SelectorFecha se unificó para que cada fila
    // tenga sus propios botones "📋 Planilla" / "👥 Clientes" (onIrPlanilla/
    // onIrClientes), pero acá le seguía llegando el prop viejo
    // "onSeleccionar" de cuando eran 2 pantallas separadas — el componente
    // nunca recibía onIrClientes, entonces tocar "👥 Clientes" tiraba
    // "onIrClientes is not a function" y no navegaba a ningún lado.
    onIrPlanilla: (fk, fo) => {
      setFechaActual(fk);
      setFechaObj(fo);
      setOrigenFecha("planilla");
      const yaIniciado = planillas[`${diaActual}_${fk}`]?.iniciado;
      irA(yaIniciado ? "planilla" : "inicioReparto");
    },
    onIrClientes: (fk, fo, opts) => {
      setFechaActual(fk);
      setFechaObj(fo);
      setOrigenFecha("clientes");
      setOrigenClientes(null);
      // Pedido de Guillermo (29/12/2026): desde el botón "Clientes" de un
      // día ya resuelto en otra sesión, ir directo a la lista -- no hace
      // falta "Inicio del reparto" para un día que ya no hace falta repartir.
      const yaIniciado = planillas[`${diaActual}_${fk}`]?.iniciado;
      irA((opts && opts.sinGate) || yaIniciado ? "clientes" : "inicioReparto");
    },
    onIrGeneral: fk => {
      setFechaActual(fk);
      irA("planillaGeneral");
    },
    onIrResumenOtroDia: (diaArg, fk, grupos) => {
      setResumenOtroDiaInfo({ dia: diaArg, fecha: fk, grupos, volverA: "selectorFechaPlanilla" });
      irA("resumenOtroDia");
    },
    onVolver: () => irA("menu")
  }), pantalla === "planillaGeneral" && /*#__PURE__*/React.createElement(PlanillaGeneral, {
    fecha: fechaActual,
    dias: Object.keys(planillas || {}).filter(k => k.endsWith(`_${fechaActual}`)).map(k => k.slice(0, k.length - fechaActual.length - 1)),
    ventas: ventas,
    clientes: clientes,
    onVerPlanilla: d => {
      setDiaActual(d);
      setOrigenFecha("general");
      irA("planilla");
    },
    onVolver: () => irA("menu")
  }), pantalla === "planilla" && /*#__PURE__*/React.createElement(PlanillaDelDia, {
    dia: diaActual,
    fecha: fechaActual,
    ventas: ventas.filter(v => v.fechaKey === fechaActual),
    todasLasVentas: ventas,
    dispMovs: dispMovs.filter(m => m.fechaKey === fechaActual),
    clientes: clientes,
    planilla: planillas[`${diaActual}_${fechaActual}`] || planillaDiaVacia(),
    planillasPorDiaFecha: planillas,
    // Código de vínculo con Emma Control. Faltaba acá (15/12/2026): sin él,
    // "Guardar planilla" y el cierre del día no mandaban NADA a Emma Control
    // (solo llegaban los cobros fuera del día, que salen por otro camino).
    ecToken: ecToken,
    productos: productos,
    stock: stockNorm,
    setStock: setStock,
    syncData: syncData,
    autoCierre: !!planillas[`${diaActual}_${fechaActual}`]?.iniciado,
    cargasDia: cargasDia,
    perdidas: perdidas,
    movStock: movStock,
    promociones: promociones,
    creditosSoderia: creditosSoderia,
    registrarCreditoSoderia: registrarCreditoSoderia,
    aplicarCreditoSoderia: aplicarCreditoSoderia,
    revertirCreditoSoderia: revertirCreditoSoderia,
    // Mismos datos (y misma migracion de nombre) que usa GananciaNetaScreen
    // -- para que "Ganancia real del dia" en la Planilla coincida siempre
    // con esa pantalla. Pedido de Guillermo, 19/11/2026.
    costosVehiculo: (() => {
      let lista;
      try { lista = JSON.parse(localStorage.getItem("cat_costos_vehiculo_v1")) || COSTOS_VEHICULO_DEFAULT; } catch { lista = COSTOS_VEHICULO_DEFAULT; }
      return (lista || []).map(it => it.nombre === "Cambio de olla (GNC)" ? { ...it, nombre: "Cambio de oblea (GNC)" } : it);
    })(),
    casaUbicacion: (() => { try { return JSON.parse(localStorage.getItem("cat_casa_ubicacion_v1")) || CASA_UBICACION_DEFAULT; } catch { return CASA_UBICACION_DEFAULT; } })(),
    onGuardar: d => {
      savePlanilla(`${diaActual}_${fechaActual}`, d);
      if (!d._diaCerrado) irA(origenFecha === "atajo" ? "atajoPlanillaSemana" : origenFecha === "menu" ? "menu" : origenFecha === "general" ? "planillaGeneral" : "selectorFechaPlanilla");
      // Si es cierre de d\xc3\xada, no navega: setMostrarCierre(false) vuelve a la planilla normal
    },
    onAutoGuardar: d => savePlanilla(`${diaActual}_${fechaActual}`, d),
    onVolver: () => irA(origenFecha === "atajo" ? "atajoPlanillaSemana" : origenFecha === "menu" ? "menu" : origenFecha === "general" ? "planillaGeneral" : "selectorFechaPlanilla"),
    noVisitas: noVisitas,
    // Editar/eliminar venta y registrar envases prestados/devueltos directo
    // desde la Planilla del día (antes solo se podía desde el perfil del
    // cliente) — mismas funciones ya usadas en el resto de la app.
    onEditarVenta: editarVenta,
    onEliminarVenta: eliminarVenta,
    onEditarCliente: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    },
    onPerdidaCliente: registrarPerdidaCliente,
    onPerdida: registrarPerdida,
    onConfirmarTransfer: (clienteId, ventaId) => {
      saveVentas(prev => prev.map(v => v.id === ventaId ? {
        ...v,
        transConfirmada: !v.transConfirmada,
        _upd: Date.now()
      } : v));
    },
    onPasarAEfectivo: pasarTransferenciaAEfectivo,
    // Volver a "Inicio del reparto" para corregir la cantidad de envases con
    // la que se salió, incluso si el día ya estaba iniciado (antes, una vez
    // iniciado, no había forma de volver a esa pantalla).
    onEditarCarga: () => irA("inicioReparto"),
    // Editar "No compraron" (No estaba / No quiso / Quitar marca) directo
    // desde la Planilla — mismas funciones que ya usa ListaClientes, ver
    // más abajo (BUG: faltaba pasarlas acá, por eso tiraba "onRegistrarNoVisita
    // is not defined" al tocar "Editar" en una fila de "No compraron").
    onRegistrarNoVisita: (clienteId, motivo) => {
      saveNoVisitas(prev => [...(prev || []).filter(v => !(v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual)), {
        clienteId,
        dia: diaActual,
        fecha: fechaActual,
        motivo,
        _upd: Date.now()
      }]);
    },
    onQuitarNoVisita: clienteId => {
      registrarTombstoneNoVisita(clienteId, diaActual, fechaActual);
      saveNoVisitas(prev => (prev || []).filter(v => !(v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual)));
    },
    // Pedido del usuario (2026-10-29): en "No compraron" de la Planilla, al
    // tocar "Quitar marca" en un cliente que en realidad SÍ compró (se
    // había olvidado de cargar la venta), además de sacarle el "No quiso"
    // lo manda directo al formulario de venta de ese cliente -- antes había
    // que ir hasta Clientes a buscarlo a mano. Vuelve acá mismo (Planilla)
    // al guardar o cancelar la venta.
    onCargarVenta: clienteId => {
      setClienteId(clienteId);
      setVolverVentaA("planilla");
      setRutaDiariaVenta(false);
      irA("venta");
    }
  }), pantalla === "resumenOtroDia" && resumenOtroDiaInfo && /*#__PURE__*/React.createElement(ResumenOtroDia, {
    dia: resumenOtroDiaInfo.dia,
    fecha: resumenOtroDiaInfo.fecha,
    // Se arma de nuevo en cada render a partir de "ventas" (siempre
    // actualizado) -- así confirmar una transferencia, editar o eliminar
    // una venta desde acá se refleja al toque, en vez de quedar una foto
    // fija de cómo estaba todo al entrar a esta pantalla.
    grupos: (resumenOtroDiaInfo.grupos || []).map(g => {
      // 29/12/2026, 2do pedido de Guillermo: no exigir la marca
      // _origenDia/_origenFecha (sólo la pone "Hacer otro reparto") -- acá
      // entra cualquier venta de un cliente de este día que haya quedado
      // en esta sesión puntual (g.dia/g.fechaKey), sin importar el camino
      // por el que se cargó.
      const idsClientesResumen = new Set(clientes.filter(c => c.dia === resumenOtroDiaInfo.dia).map(c => c.id));
      return {
        dia: g.dia,
        fechaKey: g.fechaKey,
        ventas: ventas.filter(v => idsClientesResumen.has(v.clienteId) && v.dia === g.dia && v.fechaKey === g.fechaKey)
      };
    }),
    productos: productos,
    clientes: clientes,
    noVisitas: noVisitas,
    todasLasVentas: ventas,
    // Mismas funciones reales que usa la Planilla normal (07-menu.js) --
    // estas son ventas y clientes reales, no datos de mentira, así que
    // confirmar transferencias / editar / eliminar / etc. tiene que
    // funcionar exactamente igual acá.
    onEditarVenta: editarVenta,
    onEliminarVenta: eliminarVenta,
    onEditarCliente: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    },
    onPerdidaCliente: registrarPerdidaCliente,
    onConfirmarTransfer: (clienteId, ventaId) => {
      saveVentas(prev => prev.map(v => v.id === ventaId ? {
        ...v,
        transConfirmada: !v.transConfirmada,
        _upd: Date.now()
      } : v));
    },
    onPasarAEfectivo: pasarTransferenciaAEfectivo,
    onEditarMontoCobro: editarMontoCobro,
    onEditarMontoVenta: editarMontoVenta,
    onRegistrarNoVisita: (clienteId, motivo) => {
      saveNoVisitas(prev => [...(prev || []).filter(v => !(v.clienteId === clienteId && v.dia === resumenOtroDiaInfo.dia && v.fecha === resumenOtroDiaInfo.fecha)), {
        clienteId,
        dia: resumenOtroDiaInfo.dia,
        fecha: resumenOtroDiaInfo.fecha,
        motivo,
        _upd: Date.now()
      }]);
    },
    onQuitarNoVisita: clienteId => {
      registrarTombstoneNoVisita(clienteId, resumenOtroDiaInfo.dia, resumenOtroDiaInfo.fecha);
      saveNoVisitas(prev => (prev || []).filter(v => !(v.clienteId === clienteId && v.dia === resumenOtroDiaInfo.dia && v.fecha === resumenOtroDiaInfo.fecha)));
    },
    onCargarVenta: clienteId => {
      setClienteId(clienteId);
      setVolverVentaA(resumenOtroDiaInfo.volverA || "selectorFechaPlanilla");
      setRutaDiariaVenta(false);
      irA("venta");
    },
    onVolver: () => irA(resumenOtroDiaInfo.volverA || "selectorFechaPlanilla")
  }), pantalla === "selectorFechaClientes" && /*#__PURE__*/React.createElement(SelectorFecha, {
    dia: diaActual,
    clientes: clientes,
    planillas: planillas,
    ventas: ventas,
    noVisitas: noVisitas,
    // Mismo arreglo que en selectorFechaPlanilla — acá también le faltaba
    // onIrPlanilla (el botón "📋 Planilla" de cada fila tiraba el mismo
    // TypeError, solo que con onIrPlanilla en vez de onIrClientes).
    onIrPlanilla: (fk, fo) => {
      setFechaActual(fk);
      setFechaObj(fo);
      setOrigenFecha("planilla");
      const yaIniciado = planillas[`${diaActual}_${fk}`]?.iniciado;
      irA(yaIniciado ? "planilla" : "inicioReparto");
    },
    onIrClientes: (fk, fo, opts) => {
      setFechaActual(fk);
      setFechaObj(fo);
      setOrigenFecha("clientes");
      // Se pasó por selectorFechaClientes (camino normal, no el atajo desde
      // el menú) — "Volver" desde clientes debe volver ahí, como siempre.
      setOrigenClientes(null);
      // Si el camión ya se cargó ese día, no repetir "Inicio del reparto" —
      // ir directo a la lista de clientes (mismo criterio que selectorFechaPlanilla).
      // Pedido de Guillermo (29/12/2026): igual si es un día ya resuelto en
      // otra sesión (botón "Clientes" avisa con sinGate).
      const yaIniciado = planillas[`${diaActual}_${fk}`]?.iniciado;
      irA((opts && opts.sinGate) || yaIniciado ? "clientes" : "inicioReparto");
    },
    onIrGeneral: fk => {
      setFechaActual(fk);
      irA("planillaGeneral");
    },
    onIrResumenOtroDia: (diaArg, fk, grupos) => {
      setResumenOtroDiaInfo({ dia: diaArg, fecha: fk, grupos, volverA: "selectorFechaClientes" });
      irA("resumenOtroDia");
    },
    onVolver: () => irA("menu")
  }), pantalla === "inicioReparto" && /*#__PURE__*/React.createElement(InicioReparto, {
    dia: diaActual,
    fecha: fechaActual,
    planilla: planillas[`${diaActual}_${fechaActual}`] || planillaDiaVacia(),
    productos: productos,
    cargasDia: cargasDia,
    stock: stockNorm,
    onGuardar: (p, descontar) => {
      const planillaKeyIR = `${diaActual}_${fechaActual}`;
      const prevPlanillaIR = planillas[planillaKeyIR] || planillaDiaVacia();
      savePlanilla(planillaKeyIR, p);
      if (descontar) {
        const soda = Number(p.productos?.soda?.llenos || 0);
        const b10 = Number(p.productos?.b10?.llenos || 0);
        const b20 = Number(p.productos?.b20?.llenos || 0);
        // Si el día YA estaba iniciado (se está corrigiendo una cantidad, no
        // cargando por primera vez), sólo hay que mover la DIFERENCIA. Restar
        // el total cada vez que se toca "Actualizar y continuar" —incluso sin
        // cambiar nada— vaciaba sodería de más en cada visita repetida a esta
        // pantalla (mismo bug encontrado y corregido en Individual/Multiple).
        const yaEstabaIniciadoIR = !!prevPlanillaIR.iniciado;
        const sodaPrev = yaEstabaIniciadoIR ? Number(prevPlanillaIR.productos?.soda?.llenos || 0) : 0;
        const b10Prev = yaEstabaIniciadoIR ? Number(prevPlanillaIR.productos?.b10?.llenos || 0) : 0;
        const b20Prev = yaEstabaIniciadoIR ? Number(prevPlanillaIR.productos?.b20?.llenos || 0) : 0;
        const dSoda = soda - sodaPrev,
          dB10 = b10 - b10Prev,
          dB20 = b20 - b20Prev;
        setStock(prev => {
          const s = JSON.parse(JSON.stringify(normStock(prev)));
          s.soderia.sifon = Math.max(0, (s.soderia.sifon || 0) - dSoda);
          s.soderia.bidon10 = Math.max(0, (s.soderia.bidon10 || 0) - dB10);
          s.soderia.bidon20 = Math.max(0, (s.soderia.bidon20 || 0) - dB20);
          s.camion.sifon = Math.max(0, (s.camion.sifon || 0) + dSoda);
          s.camion.bidon10 = Math.max(0, (s.camion.bidon10 || 0) + dB10);
          s.camion.bidon20 = Math.max(0, (s.camion.bidon20 || 0) + dB20);
          syncData({
            stock: normStock(s)
          });
          return normStock(s);
        });
        if (dSoda || dB10 || dB20) {
          registrarMovimientoStock("carga", {
            sifon: -dSoda,
            bidon10: -dB10,
            bidon20: -dB20
          }, `Carga del camión · ${diaActual} (${fechaActual})`);
        }
        // La carga real de hoy queda como sugerencia para la próxima vez que
        // toque este día — así no depende de un número fijo cargado una vez.
        saveCargasDia(prev => ({
          ...prev,
          [diaActual]: {
            soda,
            b10,
            b20
          }
        }));
      }
      irA(origenFecha === "planilla" ? "planilla" : "clientes");
    },
    onVolver: () => irA(origenFecha === "planilla" ? "selectorFechaPlanilla" : "selectorFechaClientes")
  }), pantalla === "clientes" && /*#__PURE__*/React.createElement(ListaClientes, {
    // _retirado: cliente dado de baja por inactividad (4+ visitas seguidas
    // sin comprar) — ya no se le reparte, sale de la lista del día.
    clientes: clientes.filter(c => c.dia === diaActual && !c._retirado),
    relevamientoActivo: relevamientoActivo,
    relevamientoRevisados: relevamientoRevisados,
    // Pedido de Guillermo (2026-12-09): cada día muestra SOLO sus propios
    // clientes, sin arrastrar pendientes de otro día -- ESO sigue así por
    // default. Pedido de Guillermo (29/12/2026): lo que sí se agrega acá es
    // un arrastre MANUAL y explícito (él elige el día y aprieta un botón),
    // para poder sumar un reparto atrasado a la sesión de hoy sin tener que
    // cargar el camión de nuevo.
    diasAgregadosHoy: diasAgregadosHoy,
    clientesArrastrados: diasAgregadosHoy.flatMap(d => {
      const { ultimaFechaKey, pendientes } = clientesPendientesDeDia(d, clientes, ventas, noVisitas);
      return pendientes.map(c => ({ ...c, _arrastreDia: d, _arrastreFecha: ultimaFechaKey }));
    }),
    // Lista TODOS los demás días (no solo los que tienen pendientes), para
    // que el desplegable permita elegir cualquiera -- pero ordenados con
    // el/los días con reparto atrasado primero, así el desplegable ya
    // arranca mostrando el que más probablemente querés agregar.
    diasParaAgregar: DIAS.filter(d => d !== diaActual && !diasAgregadosHoy.includes(d)).map(d => {
      const r = clientesPendientesDeDia(d, clientes, ventas, noVisitas);
      return { dia: d, cantidad: r.pendientes.length };
    }).sort((a, b) => b.cantidad - a.cantidad),
    onAgregarOtroReparto: agregarOtroReparto,
    onQuitarOtroReparto: quitarOtroReparto,
    dia: diaActual,
    fecha: fechaActual,
    // Pedido de Guillermo (2026-12-09): un cliente de este día que se
    // atendió hoy en un reparto combinado con otro día (ej. hoy se hizo
    // Martes y Miércoles juntos) queda con venta/marca fechada hoy pero
    // etiquetada dia:"Miércoles" (el día en que se hizo la entrega, no el
    // día propio del cliente) -- si acá se exigiera v.dia===diaActual para
    // "Martes", ese cliente seguía apareciendo como pendiente en SU propia
    // lista aunque ya se le haya entregado. Se filtra solo por fecha (igual
    // que en el Menú), nunca por v.dia -- los clientes de esta lista ya
    // están acotados a los de este día más arriba (clientes: dia===diaActual).
    ventas: ventas.filter(v => v.fechaKey === fechaActual),
    todasVentas: ventas,
    noVisitas: (noVisitas || []).filter(v => v.fecha === fechaActual),
    productos: productos,
    onGuardarVenta: (clienteIdVenta, ...args) => registrarVenta(clienteIdVenta, ...args),
    onNoQuiereConEnvases: registrarNoQuiereConEnvases,
    onPerdidaCliente: registrarPerdidaCliente,
    onEditarCliente: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    },
    onCambiarDispenserCliente: (id, delta) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        dispenser: Math.max(0, (Number(c.dispenser) || 0) + delta)
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, dispenser: Math.max(0, (Number(antes.dispenser) || 0) + delta) });
      registrarDispMov(id, antes?.nombre, delta);
    },
    onSeleccionar: c => {
      setClienteId(c.id);
      setOrigenDetalle("clientes");
      irA("detalleCliente");
    },
    onEntregar: c => {
      setClienteId(c.id);
      setVolverVentaA("clientes");
      setRutaDiariaVenta(true);
      irA("venta");
    },
    onNuevoCliente: () => irA("nuevoCliente"),
    // Si se entró con el atajo directo desde el menú (1 solo toque), volver
    // también directo al menú — si no, "Volver" hacía el camino largo de
    // siempre (selectorFechaClientes → diaPrincipal → menú, 3 toques) aunque
    // entrar hubiera sido inmediato. Ver comentario junto a origenClientes.
    onVolver: () => irA(origenClientes === "menu" ? "menu" : "selectorFechaClientes"),
    onReordenar: lista => {
      saveClientes(prev => [...prev.filter(c => c.dia !== diaActual), ...lista]);
    },
    onRegistrarNoVisita: (clienteId, motivo) => {
      saveNoVisitas(prev => [...(prev || []).filter(v => !(v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual)), {
        clienteId,
        dia: diaActual,
        fecha: fechaActual,
        motivo,
        _upd: Date.now()
      }]);
    },
    onQuitarNoVisita: clienteId => {
      registrarTombstoneNoVisita(clienteId, diaActual, fechaActual);
      saveNoVisitas(prev => (prev || []).filter(v => !(v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual)));
    },
    onConfirmarTransfer: (clienteId, ventaId) => {
      saveVentas(prev => prev.map(v => v.id === ventaId ? {
        ...v,
        transConfirmada: !v.transConfirmada,
        _upd: Date.now()
      } : v));
    },
    onPasarAEfectivo: pasarTransferenciaAEfectivo,
    onEditarMontoCobro: editarMontoCobro,
    onEditarMontoVenta: editarMontoVenta,
    onAbrirMapa: () => irA("mapaClientes"),
    onPlanilla: () => irA("planilla"),
    onRetirarCliente: id => retirarCliente(id)
  }), pantalla === "detalleCliente" && cliente && /*#__PURE__*/React.createElement(DetalleCliente, {
    // Antes esta pantalla estaba duplicada (una copia para cuando entrabas
    // desde Clientes del día, otra —"detalleDesdeGestion"— para Gestión,
    // Agenda, Mapa y Dormidos) con ~90 líneas casi idénticas. Se unificó acá;
    // origenDetalle (seteado por cada punto de entrada antes de navegar)
    // decide a dónde vuelve "Volver"/"Eliminar cliente" y si corresponde el
    // recorrido diario (auto-avance al siguiente cliente pendiente).
    cliente: cliente,
    ventas: ventas.filter(v => v.clienteId === cliente.id),
    noVisitas: (noVisitas || []).filter(v => v.clienteId === cliente.id),
    diasSalteados: (diasSalteados || []).filter(s => s.dia === cliente.dia),
    dia: diaActual || cliente.dia,
    fecha: fechaActual,
    onRetirarCliente: () => retirarCliente(cliente.id),
    productos: productos,
    onVenta: () => {
      setVolverVentaA("detalleCliente");
      const esRutaDiaria = origenDetalle === "clientes";
      setRutaDiariaVenta(esRutaDiaria);
      const hoyKey = new Date().toLocaleDateString("en-CA");
      if (esRutaDiaria) {
        // Recorrido diario real: forzar fecha de hoy (evita cargar una venta
        // "de ayer" si quedó una fecha vieja seleccionada en Planilla).
        if (fechaActual !== hoyKey) setFechaActual(hoyKey);
      } else {
        // RAÍZ DEL BUG 2026-10-17: diaActual es UNA sola variable global que
        // usa TODA la app (Planilla, Clientes, auto-guardado, progreso del
        // recorrido). Acá se entra por ejemplo desde el cartel "N clientes
        // deben" del Menú (onVerDeudor), que puede abrir un cliente que no
        // es del día activo. Antes esto pisaba diaActual con el día PROPIO
        // del cliente (ej. "Miércoles"), aunque ya hubiera una ruta real en
        // curso (ej. Jueves) — esa ruta quedaba "reemplazada" para TODA la
        // app hasta volver a entrar a mano, y la venta puntual dejaba una
        // planilla fantasma de un día que nunca se trabajó de verdad
        // ("Últimos días" mostraba Miércoles con 1 visita fechada jueves,
        // sin que nadie tocara esa planilla). Ahora: si ya hay una ruta
        // activa, la venta puntual se suma a ESA ruta (el día en que se
        // atendió de verdad) — si no había ninguna ruta abierta, se usa el
        // día de HOY antes que el día propio del cliente (diaDeHoyOCliente).
        if (!diaActual) setDiaActual(diaDeHoyOCliente(cliente.dia));
        if (fechaActual !== hoyKey) setFechaActual(hoyKey);
      }
      irA("venta");
    },
    onVolver: () => irA(pantallaOrigenDetalle()),
    onEditar: cambios => updateCliente(cliente.id, cambios),
    onEliminarVenta: eliminarVenta,
    onEditarVenta: editarVenta,
    onEditarMontoCobro: editarMontoCobro,
    onEditarMontoVenta: editarMontoVenta,
    onEliminarCliente: () => {
      eliminarCliente(cliente.id);
      irA(pantallaOrigenDetalle());
    },
    onEliminarNoVisita: (nvDia, nvFecha) => {
      registrarTombstoneNoVisita(cliente.id, nvDia, nvFecha);
      saveNoVisitas(prev => (prev || []).filter(v => !(v.clienteId === cliente.id && v.dia === nvDia && v.fecha === nvFecha)));
    },
    onNoEstaCliente: () => {
      const diaN = diaActual || cliente.dia;
      const fechaN = fechaActual || new Date().toLocaleDateString("en-CA");
      const nv = [...(noVisitas || []).filter(v => !(v.clienteId === cliente.id && v.dia === diaN && v.fecha === fechaN)), {
        clienteId: cliente.id,
        dia: diaN,
        fecha: fechaN,
        motivo: "noesta",
        _upd: Date.now()
      }];
      saveNoVisitas(nv);
      // El auto-avance al siguiente cliente pendiente solo tiene sentido
      // dentro del recorrido diario real (origenDetalle === "clientes") —
      // para una visita puntual, guardamos y volvemos a donde estábamos.
      if (origenDetalle === "clientes") {
        const sigId = siguientePendienteId(clientes, ventas, nv, diaN, fechaN, cliente.id);
        if (sigId) {
          setClienteId(sigId);
          irA("detalleCliente");
        } else irA("clientes");
      } else irA(pantallaOrigenDetalle());
    },
    onNoQuiereCliente: () => {
      const diaN = diaActual || cliente.dia;
      const fechaN = fechaActual || new Date().toLocaleDateString("en-CA");
      const nv = [...(noVisitas || []).filter(v => !(v.clienteId === cliente.id && v.dia === diaN && v.fecha === fechaN)), {
        clienteId: cliente.id,
        dia: diaN,
        fecha: fechaN,
        motivo: "noquiso",
        _upd: Date.now()
      }];
      saveNoVisitas(nv);
      if (origenDetalle === "clientes") {
        const sigId = siguientePendienteId(clientes, ventas, nv, diaN, fechaN, cliente.id);
        if (sigId) {
          setClienteId(sigId);
          irA("detalleCliente");
        } else irA("clientes");
      } else irA(pantallaOrigenDetalle());
    },
    recordatorios: recordatorios,
    onGuardarRecordatorio: r => saveRecordatorios(prev => [...(prev || []), {
      ...r,
      _upd: Date.now()
    }]),
    onConfirmarRecordatorio: id => saveRecordatorios(prev => (prev || []).map(r => r.id === id ? {
      ...r,
      confirmado: true,
      _upd: Date.now()
    } : r)),
    onCobrarSaldo: (monto, pago) => {
      const cl = cliente;
      const det = [{
        nombre: "Cobro de deuda",
        cantidad: 1,
        precio: 0,
        total: 0
      }];
      const fk = new Date().toLocaleDateString("en-CA");
      // saldoAntes/saldoDespues son solo para mostrar en el historial (referencia visual);
      // el cálculo real del saldo usa saldoDelta con forma funcional más abajo.
      // El día del cobro siempre es el del cliente (no diaActual, que puede
      // ser de otra ruta o estar vacío si se entró por Gestión/Agenda/Mapa).
      const vt = {
        id: Date.now(),
        clienteId: cl.id,
        cliente: cl.nombre,
        dia: cl.dia,
        fechaKey: fk,
        fecha: new Date().toLocaleString("es-AR"),
      hora: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }),
        detalle: det,
        pago,
        obs: `Cobro de deuda ${fmt(monto)} (${pago})`,
        saldoAplicado: 0,
        neto: 0,
        bruto: 0,
        desc: 0,
        costo: 0,
        ganancia: 0,
        pagadoNum: monto,
        saldoDelta: monto,
        envPrest: [],
        envDev: [],
        saldoAntes: cl.saldo || 0,
        saldoDespues: (cl.saldo || 0) + monto,
        _esCobro: true,
        // Cobro cargado fuera de la ruta: va solo a Emma Control (ver
        // "COBROS FUERA DE LA RUTA → EMMA CONTROL" más arriba).
        _ecAparte: true,
        _upd: Date.now()
      };
      saveVentas(prev => {
        const { ventasActualizadas, idsAfectados, montosAplicados } = aplicarCobroAVentasFiado(prev, cl.id, monto);
        return [...ventasActualizadas, { ...vt, _ventasSaldadas: idsAfectados, _montosAplicados: montosAplicados }];
      });
      saveClientes(prev => prev.map(x => x.id === cl.id ? {
        ...x,
        saldo: (Number(x.saldo) || 0) + monto
      } : x));
      // Un cobro también resuelve recordatorios pendientes de este cliente.
      saveRecordatorios(prev => (prev || []).map(r => r.clienteId === cl.id && !r.confirmado ? {
        ...r,
        confirmado: true,
        _upd: Date.now()
      } : r));
    },
    onGuardarAjuste: vt => {
      saveVentas(prev => [...prev, vt]);
    },
    onGuardarCambio: vt => {
      saveVentas(prev => [...prev, vt]);
    }
  }), pantalla === "venta" && cliente && /*#__PURE__*/React.createElement(NuevaVenta, {
    // BUG REPORTADO: mientras se cargaba una venta, las cantidades tipeadas
    // se borraban solas y a veces quedaba "transferencia" guardada como
    // "contado". Causa: la key incluía ventas.filter(...).length, que
    // cambia con cualquier sync de Firestore que toque las ventas de este
    // cliente (aunque el usuario no haya hecho nada) -> React desmontaba y
    // volvía a montar NuevaVenta DE CERO en medio de la carga, perdiendo
    // cantidades, método de pago, etc. Después de guardar, el flujo siempre
    // navega a otro cliente o a la lista (ver onGuardar más abajo), así que
    // no hace falta ese .length para "refrescar" el formulario — con
    // clienteId alcanza.
    key: clienteId,
    cliente: cliente,
    relevamientoActivo: relevamientoActivo,
    relevamientoRevisados: relevamientoRevisados,
    productos: productos,
    fecha: fechaActual,
    ventasCliente: ventas.filter(v => v.clienteId === cliente.id),
    progressData: (() => {
      const clientesDia = clientes.filter(c => c.dia === diaActual);
      const ventasHoy = ventas.filter(v => v.fechaKey === fechaActual && v.dia === diaActual && !v._esCobro && !v._esAjuste && !v._esMixtoTrans);
      const noVHoy = (noVisitas || []).filter(v => v.dia === diaActual && v.fecha === fechaActual);
      const visitadosIds = new Set([...ventasHoy.map(v => v.clienteId), ...noVHoy.map(v => v.clienteId)]);
      const montoHoy = ventasHoy.reduce((a, v) => a + (v.neto || 0), 0);
      const sifs = ventasHoy.reduce((a, v) => a + (v.detalle || []).filter(d => d.nombre === "Sifón 1.5L").reduce((b, d) => b + d.cantidad, 0), 0);
      const b10 = ventasHoy.reduce((a, v) => a + (v.detalle || []).filter(d => d.nombre === "Bidón 10L").reduce((b, d) => b + d.cantidad, 0), 0);
      const b20 = ventasHoy.reduce((a, v) => a + (v.detalle || []).filter(d => d.nombre === "Bidón 20L").reduce((b, d) => b + d.cantidad, 0), 0);
      const planillaHoy = planillas[`${diaActual}_${fechaActual}`] || {};
      const stockRestante = {
        "Sif": Math.max(0, (Number(planillaHoy.productos?.soda?.llenos) || 0) - sifs),
        "10L": Math.max(0, (Number(planillaHoy.productos?.b10?.llenos) || 0) - b10),
        "20L": Math.max(0, (Number(planillaHoy.productos?.b20?.llenos) || 0) - b20)
      };
      return {
        visitados: visitadosIds.size,
        total: clientesDia.length,
        montoHoy,
        stock: stockRestante
      };
    })(),
    onNoEsta: () => {
      const anterior = (noVisitas || []).find(v => v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual);
      const motivo = anterior?.motivo === "noesta" ? "noesta2" : "noesta";
      const nv = [...(noVisitas || []).filter(v => !(v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual)), {
        clienteId,
        dia: diaActual,
        fecha: fechaActual,
        motivo,
        _upd: Date.now()
      }];
      saveNoVisitas(nv);
      // El auto-avance al siguiente cliente pendiente solo aplica al
      // recorrido diario real — una visita puntual (Gestión/Agenda/Mapa/
      // Dormidos) guarda y vuelve a donde estaba.
      if (!rutaDiariaVenta) {
        irA(volverVentaA || "detalleCliente");
        return;
      }
      const sigId = siguientePendienteId(clientes, ventas, nv, diaActual, fechaActual, clienteId);
      if (sigId) {
        setClienteId(sigId);
        irA("venta");
      } else irA("clientes");
    },
    onNoQuiere: (envPrest, envDev) => {
      const nv = registrarNoQuiereConEnvases(clienteId, envPrest, envDev);
      if (!rutaDiariaVenta) {
        irA(volverVentaA || "detalleCliente");
        return;
      }
      const sigId = siguientePendienteId(clientes, ventas, nv, diaActual, fechaActual, clienteId);
      if (sigId) {
        setClienteId(sigId);
        irA("venta");
      } else irA("clientes");
    },
    // Pedido de Guillermo (31/12/2026): relevamiento físico de envases ahí
    // mismo mientras atiende a cada cliente del reparto, sin tener que ir a
    // buscar otra pantalla — mismo botón ♻️ Envases de siempre, ahora
    // también en la pantalla de venta (ver PieEnvases en NuevaVenta).
    onEditarCliente: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    },
    onPerdidaCliente: registrarPerdidaCliente,
    onGuardar: (...args) => {
      // Pasa TODOS los argumentos (incluye el desglose del pago mixto: montoTrans2 y saldoDelta)
      registrarVenta(clienteId, ...args);
      // El auto-avance al siguiente cliente pendiente del recorrido solo
      // aplica cuando esto ES el recorrido diario real — una visita puntual
      // (entrada desde Gestión/Agenda/Mapa/Dormidos) simplemente guarda y
      // vuelve a donde estaba, sin "hacer todo el camino" del reparto.
      if (!rutaDiariaVenta) {
        irA(volverVentaA || "detalleCliente");
        return;
      }
      const clientesDia = clientes.filter(c => c.dia === diaActual).sort((a, b) => (a.orden || 9999) - (b.orden || 9999));
      const visitadosIds = new Set([...ventas.filter(v => v.fechaKey === fechaActual && v.dia === diaActual && !v._esCobro && !v._esAjuste && !v._esMixtoTrans).map(v => v.clienteId), ...(noVisitas || []).filter(v => v.dia === diaActual && v.fecha === fechaActual && (v.motivo === "noquiso" || v.motivo === "noesta2" || v.motivo === "noesta" || v.motivo === "salteado")).map(v => v.clienteId)]);
      visitadosIds.add(clienteId);
      const siguiente = clientesDia.find(c => !visitadosIds.has(c.id) && c.id !== clienteId);
      if (siguiente) {
        setClienteId(siguiente.id);
        irA("venta");
      } else irA("clientes");
    },
    onSaltar: () => {
      const nv = [...(noVisitas || []).filter(v => !(v.clienteId === clienteId && v.dia === diaActual && v.fecha === fechaActual)), {
        clienteId,
        dia: diaActual,
        fecha: fechaActual,
        motivo: "salteado",
        _upd: Date.now()
      }];
      saveNoVisitas(nv);
      if (!rutaDiariaVenta) {
        irA(volverVentaA || "detalleCliente");
        return;
      }
      // Auto-avanzar al siguiente cliente pendiente, respetando el orden de reparto
      const visitadosIds = new Set([...ventas.filter(v => v.fechaKey === fechaActual && v.dia === diaActual).map(v => v.clienteId), ...nv.filter(v => v.fecha === fechaActual && v.dia === diaActual).map(v => v.clienteId)]);
      const clientesDia = clientes.filter(c => c.dia === diaActual).sort((a, b) => (a.orden || 9999) - (b.orden || 9999));
      const sig = clientesDia.find(c => !visitadosIds.has(c.id) && c.id !== clienteId);
      if (sig) {
        setClienteId(sig.id);
        irA("venta");
      } else irA("clientes");
    },
    onVolver: () => irA(volverVentaA || "detalleCliente")
  }), pantalla === "nuevoCliente" && /*#__PURE__*/React.createElement(NuevoCliente, {
    diaActual: diaActual,
    prefill: prospectoAConvertir ? {
      nombre: prospectoAConvertir.nombre,
      telefono: prospectoAConvertir.telefono,
      calle: prospectoAConvertir.calle,
      barrio: prospectoAConvertir.barrio,
      esProspecto: true
    } : nuevoEsProspecto ? {
      esProspecto: true
    } : null,
    onGuardar: datos => {
      // Aviso de posible duplicado (causa real de los clientes duplicados
      // reportados: al "Convertir en cliente" un prospecto que en realidad
      // ya era cliente, se creaba un registro nuevo sin verificar contra los
      // existentes). Compara por nombre — si hay coincidencia, confirma
      // antes de crear otro registro con los mismos datos.
      const nombreNorm = (datos.nombre || "").trim().toLowerCase();
      if (nombreNorm) {
        const posibleDup = clientes.find(c => (c.nombre || "").trim().toLowerCase() === nombreNorm);
        if (posibleDup) {
          const seguir = window.confirm(`Ya existe un cliente llamado "${posibleDup.nombre}"${posibleDup.calle ? ` (${posibleDup.calle})` : ""}. ¿Seguro que querés crear otro cliente nuevo con el mismo nombre?`);
          if (!seguir) return;
        }
      }
      const orden = datos.orden;
      const nuevoIdCliente = nuevoIdCat();
      saveClientes(prevC => {
        let base = prevC;
        if (orden && prevC.some(c => c.dia === datos.dia && (c.orden || 0) === Number(orden))) {
          base = prevC.map(c => c.dia === datos.dia && (c.orden || 0) >= Number(orden) ? {
            ...c,
            orden: (c.orden || 0) + 1
          } : c);
        }
        return [...base, {
          ...datos,
          id: nuevoIdCliente,
          saldo: 0,
          dispenser: datos.dispenser || 0,
          creadoFecha: new Date().toLocaleDateString("en-CA")
        }].sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || (a.orden || 9999) - (b.orden || 9999));
      });
      ajustarStockFijoCliente(null, datos);
      // Pedido del usuario (2026-11-03): cobro de promoción cargado en el
      // propio formulario de alta — se registra aparte, no como venta.
      if (Number(datos.promoMonto) > 0) {
        registrarPromocion(nuevoIdCliente, datos.nombre, datos.promoMonto, datos.promoFormaPago);
      }
      // Si venía de "Convertir en cliente" desde un prospecto, lo marcamos
      // como convertido (no se borra, queda el historial) y volvemos a la
      // lista de prospectos en vez de a la lista de clientes.
      if (prospectoAConvertir) {
        const idProsp = prospectoAConvertir.id;
        setProspectoAConvertir(null);
        saveProspectos(prev => (prev || []).map(p => p.id === idProsp ? {
          ...p,
          estado: "convertido"
        } : p));
        irA("prospectos");
      } else {
        setNuevoEsProspecto(false);
        irA("clientes");
      }
    },
    onVolver: () => {
      const veniaDeProspecto = !!prospectoAConvertir;
      setProspectoAConvertir(null);
      setNuevoEsProspecto(false);
      irA(veniaDeProspecto ? "prospectos" : "clientes");
    }
  }), pantalla === "prospectos" && /*#__PURE__*/React.createElement(Prospectos, {
    prospectos: prospectos,
    onGuardar: p => saveProspectos(prev => [...(prev || []), p]),
    onEliminar: id => saveProspectos(prev => (prev || []).filter(p => p.id !== id)),
    onConvertir: p => {
      setProspectoAConvertir(p);
      irA("nuevoCliente");
    },
    onVolver: () => irA("menu")
  }), pantalla === "gestionClientes" && /*#__PURE__*/React.createElement(GestionClientes, {
    onIrTab: irA,
    clientes: clientes,
    onPerdida: registrarPerdida,
    onPerdidaCliente: registrarPerdidaCliente,
    onReordenarTodo: lista => saveClientes(lista),
    onEditar: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    },
    onEliminar: id => {
      window.lcConfirm("¿Eliminar cliente? Se quitará de todas las listas (clientes, ventas, no-visitas y recordatorios).", {
        peligro: true
      }).then(function (ok) {
        if (ok) {
          eliminarCliente(id);
          irA("gestionClientes");
        }
      });
    },
    onNuevo: datos => {
      const orden = datos.orden;
      saveClientes(prevC => {
        let nuevos;
        if (orden && prevC.some(c => c.dia === datos.dia && c.orden === orden)) {
          // Shift all clients with same day and order >= new order
          nuevos = prevC.map(c => c.dia === datos.dia && (c.orden || 0) >= orden ? {
            ...c,
            orden: (c.orden || 0) + 1
          } : c);
        } else {
          nuevos = [...prevC];
        }
        return [...nuevos, {
          ...datos,
          id: nuevoIdCat(),
          saldo: 0,
          dispenser: datos.dispenser || 0,
          creadoFecha: new Date().toLocaleDateString("en-CA")
        }].sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia) || (a.orden || 9999) - (b.orden || 9999));
      });
      ajustarStockFijoCliente(null, datos);
    },
    onVolver: () => irA("menu"),
    onRegistrarVenta: c => {
      setClienteId(c.id);
      // Visita puntual desde Gestión: mismo criterio que detalleCliente (ver
      // comentario ahí, raíz del bug reportado 2026-10-17) — si ya hay una
      // ruta activa, la venta se suma a ESA ruta (no pisa diaActual con el
      // día del cliente); si no había ninguna ruta abierta, se usa el día
      // de HOY (diaDeHoyOCliente). La fecha siempre es hoy.
      const hoyKey = new Date().toLocaleDateString("en-CA");
      if (fechaActual !== hoyKey) setFechaActual(hoyKey);
      if (!diaActual) setDiaActual(diaDeHoyOCliente(c.dia));
      // Visita puntual desde Gestión (no forma parte del recorrido diario):
      // al guardar, vuelve directo acá — no auto-avanza por la ruta.
      setVolverVentaA("gestionClientes");
      setRutaDiariaVenta(false);
      irA("venta");
    },
    onVerDetalle: c => {
      setClienteId(c.id);
      setOrigenDetalle("gestion");
      irA("detalleCliente");
    },
    ventas: ventas,
    productos: productos,
    onGuardarCambio: vt => {
      saveVentas(prev => [...prev, vt]);
    }
  }), pantalla === "agenda" && /*#__PURE__*/React.createElement(AgendaScreen, {
    recordatorios: recordatorios || [],
    clientes: clientes,
    inicial: jarvisAgendaInicial,
    onInicialConsumido: () => setJarvisAgendaInicial(null),
    onReordenar: nuevaLista => saveRecordatorios(nuevaLista),
    onConfirmar: id => saveRecordatorios(prev => (prev || []).map(r => r.id === id ? {
      ...r,
      confirmado: true,
      _upd: Date.now()
    } : r)),
    onEliminar: id => {
      registrarTombstoneId("recordatorios", id);
      saveRecordatorios(prev => (prev || []).filter(r => r.id !== id));
    },
    onNuevo: datos => {
      const c = clientes.find(x => x.id === datos.clienteId);
      if (!c) {
        lcAlert("Seleccioná un cliente");
        return;
      }
      saveRecordatorios(prev => [...(prev || []), {
        ...datos,
        id: Date.now(),
        clienteId: c.id,
        clienteNombre: c.nombre,
        dia: c.dia,
        confirmado: false
      }]);
    },
    onIrCliente: clienteId => {
      setClienteId(clienteId);
      setOrigenDetalle("agenda");
      irA("detalleCliente");
    },
    onVolver: () => irA("menu")
  }), pantalla === "stock" && /*#__PURE__*/React.createElement(StockGeneral, {
    stock: stockNorm,
    setStock: ns => {
      setStock(ns);
      syncData({
        stock: ns
      });
    },
    clientes: clientes,
    setClientes: saveClientes,
    ventas: ventas,
    productos: productos,
    setProductos: saveProductos,
    onEliminarProducto: id => registrarTombstoneId("productos", id),
    cargasDia: cargasDia,
    setCargasDia: saveCargasDia,
    planillas: planillas,
    perdidas: perdidas,
    registrarPerdida: registrarPerdida,
    movStock: movStock,
    onVolver: () => irA("menu"),
    onResumen: () => irA("resumen")
  }), pantalla === "resumen" && /*#__PURE__*/React.createElement(Resumen, {
    ventas: ventas,
    clientes: clientes,
    productos: productos,
    planillas: planillas,
    noVisitas: noVisitas || [],
    onVolver: () => irA("menu"),
    onSeleccionarCliente: c => {
      // Resumen no exige haber elegido un día de reparto (a diferencia de
      // Clientes/Planilla), pero detalleCliente sí lo necesita para
      // navegar — si no hay uno activo, se usa el día de HOY antes que el
      // día propio del cliente (mismo patrón que Gestión/Agenda, ver
      // diaDeHoyOCliente).
      if (!diaActual) setDiaActual(diaDeHoyOCliente(c.dia));
      setClienteId(c.id);
      setOrigenDetalle("resumen");
      irA("detalleCliente");
    }
  }), pantalla === "gananciaNeta" && /*#__PURE__*/React.createElement(GananciaNetaScreen, {
    ventas: ventas,
    clientes: clientes,
    zonasReparto: zonasReparto,
    costosVehiculo: (() => {
      // Corrección de nombre (18/11/2026): "Cambio de olla" estaba mal, es
      // "Cambio de oblea" de GNC. Solo renombra el texto, no toca montos.
      let lista;
      try { lista = JSON.parse(localStorage.getItem("cat_costos_vehiculo_v1")) || COSTOS_VEHICULO_DEFAULT; } catch { lista = COSTOS_VEHICULO_DEFAULT; }
      return (lista || []).map(it => it.nombre === "Cambio de olla (GNC)" ? { ...it, nombre: "Cambio de oblea (GNC)" } : it);
    })(),
    casaUbicacion: (() => { try { return JSON.parse(localStorage.getItem("cat_casa_ubicacion_v1")) || CASA_UBICACION_DEFAULT; } catch { return CASA_UBICACION_DEFAULT; } })(),
    onVolver: () => irA("menu"),
    onConfigurar: () => { setTabConfig("vehiculo"); irA("config"); }
  }), pantalla === "fiadosPendientes" && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(ClientesTabs, {
    activo: "fiados",
    onIr: irA
  }), /*#__PURE__*/React.createElement(FiadosPendientes, {
    clientes: clientes,
    productos: productos,
    onPerdida: registrarPerdida,
    onPerdidaCliente: registrarPerdidaCliente,
    onCobrar: (clienteId, monto, pago) => {
      const cl = clientes.find(c => c.id === clienteId);
      if (!cl) return;
      // saldoAntes/saldoDespues son solo para mostrar en el historial (referencia visual);
      // el cálculo real del saldo usa saldoDelta con forma funcional más abajo.
      const vt = {
        id: Date.now(),
        clienteId: cl.id,
        cliente: cl.nombre,
        dia: cl.dia,
        fechaKey: new Date().toLocaleDateString("en-CA"),
        fecha: new Date().toLocaleString("es-AR"),
      hora: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }),
        detalle: [{
          nombre: "Cobro de deuda",
          cantidad: 1,
          precio: monto,
          total: monto
        }],
        pago,
        obs: `Cobro de deuda ${fmt(monto)} (${pago})`,
        neto: monto,
        bruto: monto,
        desc: 0,
        costo: monto,
        ganancia: 0,
        pagadoNum: monto,
        saldoDelta: monto,
        envPrest: [],
        envDev: [],
        saldoAntes: cl.saldo || 0,
        saldoDespues: (cl.saldo || 0) + monto,
        _esCobro: true,
        // Cobro cargado fuera de la ruta: va solo a Emma Control (ver
        // "COBROS FUERA DE LA RUTA → EMMA CONTROL" más arriba).
        _ecAparte: true,
        _upd: Date.now()
      };
      saveVentas(prev => {
        const { ventasActualizadas, idsAfectados, montosAplicados } = aplicarCobroAVentasFiado(prev, clienteId, monto);
        return [...ventasActualizadas, { ...vt, _ventasSaldadas: idsAfectados, _montosAplicados: montosAplicados }];
      });
      saveClientes(prev => prev.map(c => c.id === clienteId ? {
        ...c,
        saldo: (Number(c.saldo) || 0) + monto
      } : c));
    },
    onVolver: () => irA("menu"),
    ventas: ventas,
    onEditarCliente: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    }
  })), pantalla === "clientesDormidos" && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(ClientesTabs, {
    activo: "dormidos",
    onIr: irA
  }), /*#__PURE__*/React.createElement(ClientesDormidos, {
    clientes: clientes,
    ventas: ventas,
    productos: productos,
    onPerdida: registrarPerdida,
    onPerdidaCliente: registrarPerdidaCliente,
    onVolver: () => irA("menu"),
    onSeleccionar: c => {
      setClienteId(c.id);
      // Mismo criterio que onVerDeudor (ver comentario ahí) — no pisar una
      // ruta activa con el día de este cliente; si no hay ruta activa, se
      // usa el día de HOY (diaDeHoyOCliente).
      if (!diaActual) setDiaActual(diaDeHoyOCliente(c.dia));
      setOrigenDetalle("dormidos");
      irA("detalleCliente");
    },
    onEditarCliente: (id, cambios) => {
      const antes = clientes.find(c => c.id === id);
      saveClientes(prev => prev.map(c => c.id === id ? {
        ...c,
        ...cambios
      } : c));
      if (antes) ajustarStockFijoCliente(antes, { ...antes, ...cambios });
    },
    onEliminar: eliminarCliente
  })), pantalla === "dispensersFrioCalor" && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(ClientesTabs, {
    activo: "dispenser",
    onIr: irA
  }), /*#__PURE__*/React.createElement(DispensersFrioCalor, {
    clientes: clientes,
    ventas: ventas,
    productos: productos,
    onVolver: () => irA("menu"),
    onSeleccionar: c => {
      setClienteId(c.id);
      // Si no hay ruta activa, se usa el día de HOY antes que el día
      // propio del cliente (diaDeHoyOCliente, mismo criterio que arriba).
      if (!diaActual) setDiaActual(diaDeHoyOCliente(c.dia));
      setOrigenDetalle("dispenser");
      irA("detalleCliente");
    },
    onCobrarFaltante: (clienteId, saldoNuevo, vt) => {
      saveClientes(prev => prev.map(c => c.id === clienteId ? {
        ...c,
        saldo: saldoNuevo
      } : c));
      saveVentas(prev => [...prev, vt]);
    }
  })), modalResumenDia && (() => {
    const {
      dia,
      fechaKey
    } = modalResumenDia;
    const vDia = ventas.filter(v => v.fechaKey === fechaKey && v.dia === dia && !v._esCobro && !v._esAjuste && !v._esMixtoTrans);
    const efectivo = vDia.filter(v => v.pago === "contado").reduce((a, v) => a + ((Number(v.montoTrans) || 0) > 0 ? Number(v.montoEfec) || 0 : v.pagadoNum || v.neto || 0), 0);
    const transTot = vDia.filter(v => v.pago === "transferencia").reduce((a, v) => a + (v.pagadoNum || v.neto || 0), 0);
    const transConf = vDia.filter(v => v.pago === "transferencia" && v.transConfirmada).reduce((a, v) => a + (v.pagadoNum || v.neto || 0), 0);
    const transPend = transTot - transConf;
    const fiado = vDia.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
    const total = efectivo + transTot + fiado;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.75)",
        zIndex: 2000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        background: "var(--color-background-primary)",
        borderRadius: 16,
        padding: 24,
        width: "100%",
        maxWidth: 360,
        display: "flex",
        flexDirection: "column",
        gap: 14
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "center"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 36,
        marginBottom: 6
      }
    }, "✅"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 17,
        fontWeight: 600,
        color: "var(--color-text-primary)"
      }
    }, "¡Día completado!"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-tertiary)",
        marginTop: 2,
        textTransform: "capitalize"
      }
    }, dia, " · ", new Date(fechaKey + "T12:00:00").toLocaleDateString("es-AR", {
      day: "numeric",
      month: "long"
    }))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: 8
      }
    }, [["💵 Efectivo", efectivo, "success"], ["💳 Transferencias", transTot, "info"], transPend > 0 && ["   🔴 Pendientes de confirmar", transPend, "warning"], ["📋 Fiado nuevo", fiado, "warning"]].filter(Boolean).map(([l, v, c]) => /*#__PURE__*/React.createElement("div", {
      key: l,
      style: {
        display: "flex",
        justifyContent: "space-between",
        padding: "8px 12px",
        borderRadius: 8,
        background: "var(--color-background-secondary)"
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        color: "var(--color-text-secondary)"
      }
    }, l), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 500,
        color: `var(--color-text-${c})`
      }
    }, fmt(v)))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        padding: "10px 12px",
        borderRadius: 8,
        background: "var(--color-background-tertiary)",
        borderTop: "0.5px solid var(--color-border-tertiary)"
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 600,
        color: "var(--color-text-primary)"
      }
    }, "Total del día"), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 17,
        fontWeight: 700,
        color: "var(--color-text-success)"
      }
    }, fmt(total)))), /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btnPrimary
      },
      onClick: () => {
        setModalResumenDia(null);
        irA("planilla");
      }
    }, "Ver planilla completa →"), /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btn,
        textAlign: "center"
      },
      onClick: () => setModalResumenDia(null)
    }, "Cerrar")));
  })(), pantalla === "mapaClientes" && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(ClientesTabs, {
    activo: "mapa",
    onIr: irA
  }), /*#__PURE__*/React.createElement(MapaClientes, {
    clientes: clientes,
    dia: diaActual,
    fecha: fechaActual,
    ventas: ventas,
    noVisitas: noVisitas,
    onActualizar: saveClientes,
    onSeleccionar: c => {
      setClienteId(c.id);
      setOrigenDetalle("mapa");
      irA("detalleCliente");
    },
    onVolver: () => irA("menu")
  })), pantalla === "config" && /*#__PURE__*/React.createElement(Config, {
    productos: productos,
    setProductos: saveProductos,
    onEliminarProducto: id => registrarTombstoneId("productos", id),
    clientes: clientes,
    setClientes: saveClientes,
    ventas: ventas,
    setVentas: saveVentas,
    auditoria: auditoria,
    planillas: planillas,
    setPlanillas: savePlanillasCloud,
    stock: stockNorm,
    setStock: s => {
      const ns = normStock(s);
      setStockRaw(ns);
      syncData({
        stock: ns
      });
    },
    cargasDia: cargasDia,
    setCargasDia: saveCargasDia,
    syncData: syncData,
    onVolver: () => irA("menu"),
    ecToken: ecToken,
    // Al cargar o cambiar el código en Config, además de guardarlo acá se
    // sincroniza, para que el otro dispositivo también quede vinculado.
    setEcToken: v => {
      setEcToken(v);
      syncData({
        ecToken: v
      });
    },
    tabInicial: tabConfig,
    noVisitas: noVisitas,
    onDiagnostico: () => irA("diagnostico")
  }), pantalla === "diagnostico" && /*#__PURE__*/React.createElement(Diagnostico, {
    onVolver: () => irA("config")
  }), deshacerVenta && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      left: 14,
      right: 14,
      bottom: 18,
      zIndex: 999,
      background: "var(--color-background-tertiary)",
      border: "1px solid var(--color-border-secondary)",
      borderRadius: 12,
      padding: "12px 14px",
      display: "flex",
      alignItems: "center",
      gap: 10,
      boxShadow: "0 4px 16px rgba(0,0,0,0.35)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)",
      flex: 1
    }
  }, "🗑️ Venta eliminada"), /*#__PURE__*/React.createElement("button", {
    style: {
      background: "#185FA5",
      color: "#e2eaf4",
      border: "none",
      borderRadius: 8,
      padding: "8px 16px",
      fontSize: 13,
      fontWeight: 600,
      cursor: "pointer"
    },
    onClick: deshacerUltimaVenta
  }, "↩️ Deshacer")), pantalla !== "portada" && /*#__PURE__*/React.createElement(JarvisLCBoton, {
    clientes: clientes,
    recordatorios: recordatorios || [],
    ventas: ventas,
    diaActual: diaActual,
    onNavegar: p => irA(p),
    onAbrirVenta: jarvisAbrirVenta,
    onProponerRecordatorio: jarvisProponerRecordatorio,
    onIrDia: jarvisIrDia,
    onIrPlanillaDia: jarvisIrPlanillaDia,
    onIrClientesDia: jarvisIrClientesDia
  }))));
}
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      error: null
    };
  }
  static getDerivedStateFromError(e) {
    return {
      error: e
    };
  }
  componentDidCatch(e, info) {
    try {
      window.logError && window.logError("ErrorBoundary", e);
    } catch (_) {}
    console.error("App error:", e, info);
  }
  render() {
    if (this.state.error) return /*#__PURE__*/React.createElement("div", {
      style: {
        padding: 40,
        textAlign: "center",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#0f1923"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 40,
        marginBottom: 16
      }
    }, "⚠️"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 500,
        color: "#f07070",
        marginBottom: 8
      }
    }, "Algo salió mal"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: "#7a9ab8",
        marginBottom: 20,
        maxWidth: 300
      }
    }, String(this.state.error.message || "Error desconocido")), /*#__PURE__*/React.createElement("button", {
      style: {
        background: "#185FA5",
        color: "#fff",
        border: "none",
        borderRadius: 8,
        padding: "10px 24px",
        fontSize: 14,
        cursor: "pointer"
      },
      onClick: () => {
        this.setState({
          error: null
        });
        window.location.hash = "portada";
      }
    }, "Reiniciar app"));
    return this.props.children;
  }
}

// ── AuthGate: exige una sesión real de Firebase Auth (email+password) ANTES
//    de mostrar la app. El lock local de huella/PIN (PantallaBloqueoLC) sigue
//    igual, pero ahora corre DESPUÉS de esta puerta (adentro de <App/>).
function AuthGate({
  children
}) {
  const [estado, setEstado] = React.useState("cargando"); // cargando | login | ok
  const [modoCrear, setModoCrear] = React.useState(() => !localStorage.getItem("lc_cuenta_creada"));
  const [email, setEmail] = React.useState(() => localStorage.getItem("lc_ultimo_email") || "");
  const [pass, setPass] = React.useState("");
  const [pass2, setPass2] = React.useState("");
  const [err, setErr] = React.useState("");
  const [aviso, setAviso] = React.useState("");
  const [cargando, setCargando] = React.useState(false);
  // "Olvidé mi contraseña": Firebase manda un mail con un link para poner una
  // nueva. Es la única forma de recuperarla — la contraseña no está guardada en
  // ningún lado en texto, ni acá ni en el servidor (sólo un hash, del que no se
  // puede volver atrás).
  const olvide = async () => {
    setErr("");
    setAviso("");
    const em = (email || "").trim();
    if (!em) {
      setErr("Escribí primero tu email y volvé a tocar acá.");
      return;
    }
    setCargando(true);
    try {
      await firebase.auth().sendPasswordResetEmail(em);
      setAviso(`Te mandamos un mail a ${em} con el link para poner una contraseña nueva. Si no lo ves, fijate en correo no deseado.`);
    } catch (e) {
      const c = e && e.code || "";
      if (c === "auth/user-not-found") setErr("No hay ninguna cuenta con ese email.");else if (c === "auth/invalid-email") setErr("El email no es válido.");else if (c === "auth/network-request-failed") setErr("Sin conexión. Revisá tu internet.");else setErr(e && e.message || "No se pudo enviar el mail.");
    }
    setCargando(false);
  };
  React.useEffect(() => {
    if (typeof firebase === "undefined" || !firebase.auth) {
      setEstado("ok");
      return;
    } // sin Firebase: no bloquear
    const unsub = firebase.auth().onAuthStateChanged(function (u) {
      setEstado(u && !u.isAnonymous ? "ok" : "login");
    });
    return () => unsub();
  }, []);
  const entrar = async () => {
    setErr("");
    const em = (email || "").trim();
    if (!em || !pass) {
      setErr("Completá email y contraseña.");
      return;
    }
    setCargando(true);
    try {
      if (modoCrear) {
        if (pass.length < 6) {
          setErr("La contraseña debe tener al menos 6 caracteres.");
          setCargando(false);
          return;
        }
        if (pass !== pass2) {
          setErr("Las dos contraseñas no coinciden.");
          setCargando(false);
          return;
        }
        await firebase.auth().createUserWithEmailAndPassword(em, pass);
        localStorage.setItem("lc_cuenta_creada", "1");
        try {
          if (window.db) await window.db.collection("meta").doc("cuenta").set({
            email: em,
            creada: Date.now()
          });
        } catch (e) {}
      } else {
        await firebase.auth().signInWithEmailAndPassword(em, pass);
      }
      localStorage.setItem("lc_ultimo_email", em);
      // onAuthStateChanged pasa el estado a "ok"
    } catch (e) {
      const c = e && e.code || "";
      if (c === "auth/email-already-in-use") {
        setErr("Ese email ya tiene cuenta. Entrá con tu contraseña.");
        setModoCrear(false);
      } else if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found") {
        setErr('Email o contraseña incorrectos. Si es la primera vez, tocá "Crear cuenta".');
      } else if (c === "auth/invalid-email") {
        setErr("El email no es válido.");
      } else if (c === "auth/weak-password") {
        setErr("La contraseña es muy débil (mínimo 6 caracteres).");
      } else if (c === "auth/network-request-failed") {
        setErr("Sin conexión. Revisá tu internet.");
      } else if (c === "auth/too-many-requests") {
        setErr("Demasiados intentos. Esperá un momento.");
      } else setErr(e && e.message || "No se pudo ingresar.");
    }
    setCargando(false);
  };
  if (estado === "cargando") return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#0f1923",
      color: "#7a9ab8",
      fontSize: 14
    }
  }, "Cargando…");
  if (estado === "ok") return children;
  const inp = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 10,
    border: "0.5px solid rgba(255,255,255,0.18)",
    background: "#1a2b3c",
    color: "#e2eaf4",
    fontSize: 15,
    marginBottom: 10,
    boxSizing: "border-box"
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      background: "#0f1923",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: "100%",
      maxWidth: 360
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: "icons/icon-192.png",
    alt: "",
    style: {
      width: 64,
      height: 64,
      borderRadius: 16,
      marginBottom: 10
    },
    onError: e => {
      e.target.style.display = "none";
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      fontWeight: 700,
      color: "#e2eaf4"
    }
  }, "Reparto App"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "#7a9ab8",
      marginTop: 4
    }
  }, modoCrear ? "Creá tu cuenta (solo la primera vez)" : "Ingresá con tu cuenta")), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "email",
    inputMode: "email",
    autoComplete: "username",
    placeholder: "Email",
    value: email,
    onChange: e => setEmail(e.target.value)
  }), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "password",
    autoComplete: modoCrear ? "new-password" : "current-password",
    placeholder: "Contraseña",
    value: pass,
    onChange: e => setPass(e.target.value),
    onKeyDown: e => {
      if (e.key === "Enter" && !modoCrear) entrar();
    }
  }), modoCrear && /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "password",
    autoComplete: "new-password",
    placeholder: "Repetí la contraseña",
    value: pass2,
    onChange: e => setPass2(e.target.value),
    onKeyDown: e => {
      if (e.key === "Enter") entrar();
    }
  }), err && /*#__PURE__*/React.createElement("div", {
    style: {
      color: "#f07070",
      fontSize: 13,
      marginBottom: 10,
      lineHeight: 1.4
    }
  }, err), /*#__PURE__*/React.createElement("button", {
    disabled: cargando,
    onClick: entrar,
    style: {
      width: "100%",
      padding: "13px",
      borderRadius: 10,
      border: "none",
      background: "#185FA5",
      color: "#fff",
      fontSize: 15,
      fontWeight: 700,
      cursor: "pointer",
      opacity: cargando ? 0.6 : 1
    }
  }, cargando ? "Un momento…" : modoCrear ? "Crear cuenta" : "Ingresar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setErr("");
      setModoCrear(!modoCrear);
    },
    style: {
      width: "100%",
      marginTop: 12,
      background: "none",
      border: "none",
      color: "#7a9ab8",
      fontSize: 13,
      cursor: "pointer"
    }
  }, modoCrear ? "Ya tengo cuenta — Ingresar" : "Es la primera vez — Crear cuenta"), !modoCrear && /*#__PURE__*/React.createElement("button", {
    onClick: olvide,
    disabled: cargando,
    style: {
      width: "100%",
      marginTop: 4,
      background: "none",
      border: "none",
      color: "#7a9ab8",
      fontSize: 13,
      textDecoration: "underline",
      cursor: "pointer"
    }
  }, "Olvidé mi contraseña"), aviso && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      color: "#4dd9a0",
      fontSize: 13,
      lineHeight: 1.5,
      textAlign: "center"
    }
  }, aviso), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16,
      textAlign: "center",
      fontSize: 11,
      color: "#5a6b7a"
    }
  }, "Versión ", APP_VERSION)));
}

// ── Pantalla de Diagnóstico: muestra los últimos errores registrados ──────────
function Diagnostico({
  onVolver
}) {
  const [errores, setErrores] = React.useState(() => window.lcGetErrores ? window.lcGetErrores() : []);
  const refrescar = () => setErrores(window.lcGetErrores ? window.lcGetErrores() : []);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      background: "var(--color-background-primary,#0f1923)"
    }
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: "Diagnóstico",
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: s.btn,
    onClick: refrescar
  }, "↻ Refrescar"), /*#__PURE__*/React.createElement("button", {
    style: s.btnDanger,
    onClick: () => {
      if (window.lcLimpiarErrores) window.lcLimpiarErrores();
      refrescar();
    }
  }, "Vaciar registro")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)",
      marginBottom: 10
    }
  }, "Se guardan los últimos 50 errores en este dispositivo. No se envían a ningún servidor."), (!errores || !errores.length) && /*#__PURE__*/React.createElement("div", {
    style: {
      color: "var(--color-text-secondary)",
      fontSize: 14,
      padding: "20px 0",
      textAlign: "center"
    }
  }, "✅ Sin errores registrados."), (errores || []).map((e, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      background: "var(--color-background-secondary)",
      border: "0.5px solid var(--color-border-tertiary)",
      borderRadius: 10,
      padding: "10px 12px",
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-danger)",
      fontWeight: 600
    }
  }, e.contexto || "error"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)",
      margin: "3px 0",
      wordBreak: "break-word"
    }
  }, e.mensaje), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, e.fecha), e.stack && /*#__PURE__*/React.createElement("details", {
    style: {
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("summary", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      cursor: "pointer"
    }
  }, "Detalle técnico"), /*#__PURE__*/React.createElement("pre", {
    style: {
      fontSize: 10,
      color: "var(--color-text-secondary)",
      whiteSpace: "pre-wrap",
      marginTop: 4
    }
  }, e.stack))))));
}

// ── Render raíz ──────────────────────────────────────────────────────────────
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(/*#__PURE__*/React.createElement(ErrorBoundary, null, /*#__PURE__*/React.createElement(AuthGate, null, /*#__PURE__*/React.createElement(App, null))));