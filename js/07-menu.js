// ════════════════════════════════════════════════════════════════════
// ◆  07-menu.js — MenuDias, PlanillaDelDia, InicioReparto
// ════════════════════════════════════════════════════════════════════

function MenuDias({
  dias,
  onResumen,
  onGananciaNeta,
  onConfig,
  onGestionClientes,
  onStock,
  onAgenda,
  onNuevoCliente,
  onVolver,
  darkMode,
  onToggleDark,
  scaleIdx,
  onToggleScale,
  scaleLabel,
  transferenciasPendientes,
  recordatoriosActivos,
  onConfirmarRecordatorio,
  onVerConfirmaciones,
  clientes,
  ventas,
  stock,
  zonasReparto,
  planillas,
  onSetZona,
  onDiaHoy,
  onDiaResumen,
  onIrResumenOtroDia,
  noVisitas,
  onFiados,
  onMapaClientes,
  onDormidos,
  onPlanillaAtajo,
  onIrPlanillaDia,
  onVerDeudor,
  mostrarTransferencias,
  setMostrarTransferencias,
  diasSalteados,
  onSaltearDia,
  relevamientoActivo,
  relevamientoFaltan,
  relevamientoTotal
}) {
  const [editandoZona, setEditandoZona] = React.useState(null);
  // Qué día tiene desplegada la lista de clientes en deuda (uno solo a la
  // vez, igual que editandoZona).
  const [deudaExpandida, setDeudaExpandida] = React.useState(null);
  const [mostrarRecordatorios, setMostrarRecordatorios] = React.useState(false);
  const hoyDiaNombre = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][new Date().getDay()];
  // Usar hora LOCAL para evitar bug de zona horaria (Argentina UTC-3)
  const hoyFechaKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const hoyLabel = new Date().toLocaleDateString("es-AR", {
    day: "numeric",
    month: "short"
  });

  // Ícono de acceso rápido, por día — ANTES solo se mostraba un ícono, en el
  // día que coincidía justo con hoy (d === hoyDiaNombre): si quedaba
  // pendiente y pasaba la fecha (ej. el reparto del lunes sin terminar, y
  // ya es martes), el ícono de Lunes desaparecía de golpe. BUG REPORTADO
  // 2026-10-16: tiene que seguir cada día con lo suyo — si quedó algo
  // pendiente de Lunes y además salís el Martes, tienen que aparecer LOS 2
  // íconos (Lunes en rojo por lo pendiente, Martes con el suyo para
  // arrancar). Por día se calcula si corresponde mostrar ícono, si ya está
  // completo, y con qué fecha real sigue la sesión.
  const horaActual = new Date().getHours();
  const hoy0 = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  // Lunes de esta semana — un día sin cerrar de la semana PASADA ya no se
  // arrastra acá con ícono propio (sigue accesible por "Fechas de visita"),
  // para no acumular íconos indefinidamente.
  const inicioSemana = (() => {
    const d = new Date(hoy0);
    const delta = d.getDay() === 0 ? 6 : d.getDay() - 1;
    d.setDate(d.getDate() - delta);
    return d;
  })();
  const estadoPorDia = {};
  (dias || []).forEach(d => {
    const dowTarget = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"].indexOf(d);
    const cur = new Date(hoy0);
    while (cur.getDay() !== dowTarget) cur.setDate(cur.getDate() - 1);
    const ultimaFechaKey = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    const esHoyDia = d === hoyDiaNombre;
    const esPasado = cur.getTime() < hoy0.getTime();
    // Se muestra ícono si es el día de hoy, o si quedó pendiente de un día
    // hábil anterior DENTRO de esta misma semana.
    if (!esHoyDia && !(esPasado && cur.getTime() >= inicioSemana.getTime())) return;
    // Mismo criterio que ListaClientes (08-clientes.js): un cliente recién
    // creado HOY no cuenta para el total — cargarlo YA fue la visita.
    // BUG REPORTADO 19/11/2026 (Guillermo, cliente Bazán -- quincenal, no
    // le tocaba esta semana): este conteo no excluía a los clientes
    // quincenales que esta semana NO les toca (ListaClientes sí los excluye,
    // por eso ahí no aparecían para atender). Acá seguían contando como
    // pendientes, así que el ícono del día quedaba en rojo aunque la lista
    // ya estuviera completa de verdad -- obligaba a entrar al cliente y
    // marcarlo "no quiere" (dato falso) solo para que cierre en verde.
    // Mismo cálculo que noLeTocaQuincenal de 08-clientes.js, usando la
    // fecha de ESTE día de la semana como referencia.
    const noLeTocaQuincenalMenu = c => {
      if (c.frecuencia !== "quincenal") return false;
      const reales = (ventas || []).filter(v => v.clienteId === c.id && !v._esCobro && !v._esAjuste && !v._esAjusteEnvases && !v._esCambio && !v._esMixtoTrans && v.fechaKey);
      if (!reales.length) return false;
      const ultimaFk = reales.reduce((a, v) => v.fechaKey > a ? v.fechaKey : a, reales[0].fechaKey);
      const diasDesde = Math.floor((new Date(ultimaFechaKey + "T12:00:00") - new Date(ultimaFk + "T12:00:00")) / 86400000);
      return diasDesde < 10;
    };
    const clientesD = (clientes || []).filter(c => c.dia === d && !c._retirado && c.creadoFecha !== hoyFechaKey && !noLeTocaQuincenalMenu(c));
    // BUG REPORTADO 2026-10-16: un día sin ningún cliente cargado (ej.
    // "Lunes" con 0 clientes) quedaba igual con el ícono en rojo
    // "Pendiente 0/0" — no hay nada que entregar, no corresponde mostrar
    // nada.
    if (clientesD.length === 0) return;
    // OJO: acá NO se filtra por v.dia === d (a propósito). Un cliente
    // pendiente de Lunes puede terminar comprando desde la lista combinada
    // de Martes (sección "⏪ Pendientes de Lunes" en ListaClientes), y esa
    // venta queda etiquetada con dia:"Martes" — si acá exigiéramos
    // v.dia==="Lunes" para contarlo como visitado, el ícono de Lunes se
    // quedaría en rojo para siempre aunque ya se le haya entregado.
    const ventasDIds = new Set((ventas || []).filter(v => v.fechaKey >= ultimaFechaKey).map(v => v.clienteId));
    const noVisitasDIds = new Set((noVisitas || []).filter(v => v.fecha >= ultimaFechaKey && (v.motivo === "noesta2" || v.motivo === "noquiso")).map(v => v.clienteId));
    const visitadosD = clientesD.filter(c => ventasDIds.has(c.id) || noVisitasDIds.has(c.id));
    const completoD = clientesD.length > 0 && visitadosD.length >= clientesD.length;
    // Fecha real de la sesión: si ya se arrancó (hay planilla, venta o marca
    // cargada desde ultimaFechaKey en adelante), se sigue esa misma fecha —
    // así no se parte un mismo reparto en dos fechas. Si todavía no se tocó
    // nada, al arrancarlo ahora queda con la fecha real de HOY — la fecha
    // del día en que efectivamente se hizo (pedido 2026-10-16: la planilla
    // es del día que corresponde, pero la fecha es la del día en que se
    // hizo, p.ej. viernes hecho el sábado queda con fecha de sábado).
    // BUG REPORTADO 2026-10-17: acá también se seguía cualquier venta o
    // marca suelta con este día para encontrar la fecha de la sesión — una
    // venta puntual a un cliente de este día hecha desde Gestión/Agenda/
    // Mapa/Dormidos otro día (ver fix en 14-app.js) hacía que el ícono
    // apuntara a esa fecha suelta en vez de la propia. Ahora sólo cuenta
    // una planilla real (la crea "Inicio del reparto" al arrancar de
    // verdad la jornada de este día).
    let fechaSesion = null;
    Object.keys(planillas || {}).forEach(k => {
      if (k.indexOf(d + "_") === 0) {
        const fk = k.slice(d.length + 1);
        if (fk >= ultimaFechaKey && (!fechaSesion || fk > fechaSesion)) fechaSesion = fk;
      }
    });
    if (!fechaSesion) fechaSesion = hoyFechaKey;
    // BUG REPORTADO 2026-10-16: un día anterior ya completo (ej. Martes,
    // Miércoles, Jueves ya cerrados hace días) seguía mostrando el ✅ verde
    // toda la semana — tiene que desaparecer, se vuelve a habilitar recién
    // cuando llegue su turno la semana que viene. PERO — BUG REPORTADO
    // 2026-10-17: si lo que se completó es un arrastre que se terminó HOY
    // (ej. el reparto del viernes, terminado hoy sábado), tiene que seguir
    // apareciendo: es la única forma de entrar directo a su planilla del
    // día recién cerrado. La diferencia es si la sesión real (fechaSesion)
    // es la de HOY o la de un día anterior.
    if (!esHoyDia && completoD && fechaSesion !== hoyFechaKey) return;
    // Estado del recuadro según la hora del reloj (si quedó sin terminar):
    //   antes de las 12 → normal (azul) · 12 a 17 hs → naranja · 17 hs en
    //   adelante → rojo/pendiente. Si no es el día de hoy (quedó de un día
    //   anterior sin cerrar), directamente rojo: ya está vencido.
    // Pedido de Guillermo (26/12/2026): si salteó a mano este día para
    // esta fecha puntual (ej. feriado), no mostrar más el ícono -- queda
    // como un día cualquiera, sin cartel. Si ese mismo día vuelve a quedar
    // pendiente otra semana (nueva ultimaFechaKey), el cartel reaparece
    // normal: el salteo es sólo para esa ocurrencia.
    const salteadoEstaVez = (diasSalteados || []).some(s => s.dia === d && s.fechaKey === ultimaFechaKey);
    if (salteadoEstaVez) return;
    const estado = completoD ? "listo" : !esHoyDia ? "rojo" : horaActual >= 17 ? "rojo" : horaActual >= 12 ? "naranja" : "normal";
    // Pedido de Guillermo (29/12/2026): si este día se resolvió entero
    // dentro de la sesión de OTRO día ("Hacer otro reparto"), tocar su
    // recuadro acá en el Menú tiene que llevar al resumen de ese reparto
    // (ResumenOtroDia) en vez de "Inicio del reparto" (no tiene sentido
    // pedirle que cargue envases para un día que ya se repartió entero) ni
    // de la planilla real vacía (nunca se creó una planilla propia para
    // este día). Mismo criterio aditivo que en AtajoPlanillaSemana: no se
    // toca ventaIdsDia/completoD (ya cuentan bien estos casos), esto es
    // sólo para decidir A DÓNDE navega el tap.
    const plPropia = (planillas || {})[`${d}_${fechaSesion}`];
    // 29/12/2026, 2do pedido de Guillermo: no alcanza con mirar
    // _origenDia/_origenFecha (eso sólo lo pone "Hacer otro reparto") --
    // una venta a un cliente de este día cargada por CUALQUIER camino
    // (ej. entrando directo a "Clientes" de este día) tiene que contar
    // igual. Por eso acá se busca por CLIENTE: cualquier venta de un
    // cliente de este día que no sea la sesión propia de este día.
    const idsClientesDMenu = new Set(clientesD.map(c => c.id));
    const entregadoOtroDiaMenu = {};
    (ventas || []).filter(v => idsClientesDMenu.has(v.clienteId) && v.fechaKey >= ultimaFechaKey && !(v.dia === d && v.fechaKey === fechaSesion)).forEach(v => {
      const key = `${v.dia}_${v.fechaKey}`;
      if (!entregadoOtroDiaMenu[key]) entregadoOtroDiaMenu[key] = { dia: v.dia, fechaKey: v.fechaKey, clienteIds: new Set() };
      entregadoOtroDiaMenu[key].clienteIds.add(v.clienteId);
    });
    const gruposOtroDiaMenu = Object.values(entregadoOtroDiaMenu);
    const resueltoOtroDiaMenu = completoD && gruposOtroDiaMenu.length > 0 && !(plPropia && plPropia.iniciado);
    estadoPorDia[d] = {
      clientesD,
      visitadosD,
      completoD,
      fechaSesion,
      ultimaFechaKey,
      estado,
      resueltoOtroDiaMenu,
      gruposOtroDiaMenu
    };
  });
  // Notificaciones (Recordatorios pendientes / Transferencias sin confirmar):
  // en vez de un solo número, mostrar días y clientes distintos por
  // separado ("2d, 5c") para saber de un vistazo el alcance real.
  const recDiasCount = new Set((recordatoriosActivos || []).map(r => r.dia)).size;
  const recClientesCount = new Set((recordatoriosActivos || []).map(r => r.clienteId)).size;
  const transDiasCount = (transferenciasPendientes || []).length;
  const transClientesCount = new Set((transferenciasPendientes || []).flatMap(t => (t.ventas || []).map(v => v.clienteId))).size;
  const transMontoBruto = (transferenciasPendientes || []).reduce((a, t) => a + (t.monto || 0), 0);
  const transMontoNeto = transMontoBruto - Math.round(transMontoBruto * 0.025);

  const temaIdActual = (typeof getTemaLC === "function") ? getTemaLC() : "oscuro-azul";
  const temaInfoActual = (typeof TEMAS_LC !== "undefined" && TEMAS_LC[temaIdActual]) || {};
  const estiloActual = temaInfoActual.redondo ? "metalico" : (temaInfoActual.relieve ? "cuadrado" : "clasico");

  if (estiloActual === "clasico") {
  return /*#__PURE__*/React.createElement("div", {
    style: { ...s.screen, position: "relative", isolation: "isolate" }
  }, /*#__PURE__*/React.createElement(MarcaAguaLC, null), /*#__PURE__*/React.createElement(HeaderApp, {
    onVolver: onVolver,
    logo: true
  }), recordatoriosActivos && recordatoriosActivos.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: "8px 14px 4px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 500,
      color: "#5daaff",
      marginBottom: 6,
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      gap: 4,
      // Mismo recuadro que el encabezado de "Transferencias sin confirmar",
      // con los colores azules propios de los recordatorios.
      background: "#1e2e4a",
      border: "1px solid #5daaff",
      borderRadius: 8,
      padding: "8px 10px"
    },
    onClick: () => setMostrarRecordatorios(v => !v)
  }, mostrarRecordatorios ? "▼" : "▶", " 🔔 Recordatorios pendientes (D:", recDiasCount, ") ; (C:", recClientesCount, ")"), mostrarRecordatorios && recordatoriosActivos.slice(0, 5).map(r => /*#__PURE__*/React.createElement("div", {
    key: r.id,
    style: {
      ...s.card,
      margin: "0 0 6px",
      background: "#1e2e4a",
      border: "0.5px solid #5daaff",
      display: "flex",
      gap: 8,
      alignItems: "flex-start"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      cursor: "pointer"
    },
    onClick: () => onAgenda && onAgenda()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "#5daaff"
    }
  }, r.clienteNombre, " · ", r.dia, " ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      opacity: 0.7
    }
  }, "→ tocá para ver")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-primary)",
      marginTop: 2
    }
  }, r.tipo === "cobro" ? "💰" : "🏠", " ", r.motivo), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)",
      marginTop: 2
    }
  }, r.fecha, r.hora ? ` · ${r.hora}` : "")), /*#__PURE__*/React.createElement("button", {
    style: {
      background: "#4dd9a0",
      color: "#0a2e1f",
      border: "none",
      borderRadius: 6,
      padding: "4px 8px",
      fontSize: 11,
      fontWeight: 600,
      cursor: "pointer",
      flexShrink: 0,
      marginTop: 2
    },
    onClick: () => onConfirmarRecordatorio && onConfirmarRecordatorio(r.id)
  }, "✓"))), mostrarRecordatorios && recordatoriosActivos.length > 5 && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      textAlign: "center"
    }
  }, "+", recordatoriosActivos.length - 5, " más")), transferenciasPendientes && transferenciasPendientes.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: "8px 14px 4px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 500,
      color: "#f5b942",
      marginBottom: 6,
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      gap: 4,
      background: "#1e3a5f",
      border: "1px solid #f5b942",
      borderRadius: 8,
      padding: "8px 10px"
    },
    onClick: () => setMostrarTransferencias(v => !v)
  }, mostrarTransferencias ? "▼" : "▶", " 🔴 Transf. pendientes (D:", transDiasCount, " · C:", transClientesCount, ") · ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 700,
      letterSpacing: 0
    }
  }, fmt(transMontoNeto))), mostrarTransferencias && transferenciasPendientes.map(({
    dia,
    fecha,
    count,
    monto,
    ventas: vts
  }) => /*#__PURE__*/React.createElement("button", {
    key: dia + fecha,
    style: {
      ...s.card,
      width: "100%",
      margin: "0 0 6px",
      background: "#1e3a5f",
      border: "1px solid #f5b942",
      display: "flex",
      alignItems: "center",
      gap: 10,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => onVerConfirmaciones && onVerConfirmaciones(dia)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "🔴"), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "#f5b942"
    }
  }, dia, " · ", count, " transfer. sin confirmar"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      marginTop: 2
    }
  }, vts.slice(0, 3).map(v => v.cliente).join(", "), vts.length > 3 ? ` +${vts.length - 3} más` : "")), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "#f5b942"
    }
  }, fmt(monto)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)"
    }
  }, fecha))))), /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Días de reparto"), relevamientoActivo && relevamientoFaltan > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: "0 16px 10px",
      padding: 12,
      borderRadius: 12,
      background: "var(--color-background-danger)",
      border: "1px solid var(--color-border-danger)",
      display: "flex",
      alignItems: "center",
      gap: 10,
      cursor: "pointer"
    },
    onClick: () => onGestionClientes && onGestionClientes()
  }, /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 20 }
  }, "📦"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 13, fontWeight: 700, color: "var(--color-text-danger)" }
  }, "Toca relevamiento de envases"), /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }
  }, `Faltan ${relevamientoFaltan} de ${relevamientoTotal} clientes por revisar`))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "0 16px",
      display: "flex",
      flexDirection: "column",
      gap: 8
    }
  }, dias.map((d, idx) => {
    const deudas = (clientes || []).filter(c => c.dia === d && c.saldo < 0);
    const totalDeuda = deudas.reduce((a, c) => a + Math.abs(c.saldo), 0);
    const totalClientes = (clientes || []).filter(c => c.dia === d).length;
    const zona = (zonasReparto || {})[d] || "";
    return /*#__PURE__*/React.createElement(React.Fragment, {
      key: d
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 6,
        alignItems: "stretch"
      }
    }, /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.card,
        margin: 0,
        flex: 1,
        textAlign: "left",
        cursor: "pointer",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "14px 16px"
      },
      onClick: () => onIrPlanillaDia(d)
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 6,
        marginBottom: 5
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 15,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, d), zona && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 15,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, "·"), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 15,
        fontWeight: 500,
        color: "var(--color-text-primary)",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        cursor: "pointer",
        // Subrayado punteado tenue: la única señal de que se puede tocar para
        // editar (reemplaza al cartelito "editar zona" que estaba abajo).
        borderBottom: "1px dotted var(--color-text-tertiary)"
      },
      title: "Tocá para editar la zona",
      onClick: e => {
        e.stopPropagation();
        setEditandoZona(d);
      }
    }, zona)), !zona && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-tertiary)",
        fontStyle: "italic",
        cursor: "pointer"
      },
      onClick: e => {
        e.stopPropagation();
        setEditandoZona(d);
      }
    }, "+ zona")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }
    }, totalDeuda > 0 ? /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-danger)",
        cursor: "pointer",
        textDecoration: "underline",
        textDecorationStyle: "dotted"
      },
      title: "Tocá para ver quién debe",
      onClick: e => {
        e.stopPropagation();
        setDeudaExpandida(deudaExpandida === d ? null : d);
      }
    }, "⚠ ", deudas.length, " cliente", deudas.length > 1 ? "s" : "", " ", deudas.length > 1 ? "deben" : "debe", " ", fmt(totalDeuda), " ", deudaExpandida === d ? "▲" : "▼") : /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-success)"
      }
    }, "✓ Sin deudas"), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-tertiary)"
      }
    }, totalClientes, " cliente", totalClientes !== 1 ? "s" : ""))), /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-tertiary)",
        fontSize: 18,
        marginLeft: 10
      }
    }, "→")), estadoPorDia[d] && onDiaHoy && (() => {
      const info = estadoPorDia[d];
      const cfg = {
        listo: {
          bg: "#0a5c3a",
          border: "1.5px solid #4dd9a0",
          icon: "✅",
          txt: "Listo",
          txtCol: "#4dd9a0",
          subCol: "#9FE1CB"
        },
        rojo: {
          bg: "#b91c1c",
          border: "1.5px solid #fca5a5",
          icon: "🔴",
          txt: "Pendiente",
          txtCol: "#ffe4e4",
          subCol: "#ffc9c9"
        },
        naranja: {
          bg: "#b45309",
          border: "1.5px solid #fcd34d",
          icon: "⏰",
          txt: "Hoy",
          txtCol: "#fff4e0",
          subCol: "#ffe0b5"
        },
        normal: {
          bg: "#185FA5",
          border: "none",
          icon: "📅",
          txt: "Hoy",
          txtCol: "#e2eaf4",
          subCol: "#b5d4f4"
        }
      }[info.estado];
      const sub = info.completoD ? "Listo" : `Faltan ${info.clientesD.length - info.visitadosD.length}`;
      // Pedido de Guillermo (26/12/2026): en rojo (pendiente vencido),
      // sumar una ✕ adentro del mismo recuadro para poder saltear el día
      // a mano sin visitar a todos los clientes -- un renglón finito
      // arriba, separado del resto por una línea, dentro del mismo botón.
      return /*#__PURE__*/React.createElement("div", {
        style: {
          background: cfg.bg,
          borderRadius: 12,
          border: cfg.border,
          minWidth: 56,
          flexShrink: 0,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column"
        }
      }, info.estado !== "listo" && onSaltearDia && /*#__PURE__*/React.createElement("div", {
        onClick: e => {
          e.stopPropagation();
          if (window.confirm(`¿Marcar el reparto de ${d} (${info.ultimaFechaKey ? new Date(info.ultimaFechaKey + "T12:00:00").toLocaleDateString("es-AR") : "hoy"}) como no atendido (feriado/no laborable)? Queda anotado en el historial de cada cliente de ese día. Los clientes van a seguir disponibles para cargarles venta en Clientes/Gestión como siempre.`)) {
            onSaltearDia(d, info.ultimaFechaKey);
          }
        },
        style: {
          padding: "2px 0",
          textAlign: "center",
          fontSize: 10,
          fontWeight: 800,
          color: cfg.subCol,
          borderBottom: "1.5px solid rgba(255,255,255,0.35)",
          cursor: "pointer"
        }
      }, "✕"), /*#__PURE__*/React.createElement("button", {
        style: {
          background: "none",
          border: "none",
          padding: "8px 10px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2,
          cursor: "pointer"
        },
        onClick: () => info.resueltoOtroDiaMenu ? (onIrResumenOtroDia && onIrResumenOtroDia(d, info.fechaSesion, info.gruposOtroDiaMenu)) : info.completoD ? onDiaResumen && onDiaResumen(d, info.fechaSesion) : onDiaHoy(d, info.fechaSesion)
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 16
        }
      }, cfg.icon), /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 9,
          color: cfg.txtCol,
          fontWeight: 500,
          textAlign: "center",
          lineHeight: 1.3
        }
      }, cfg.txt), /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 9,
          color: cfg.subCol,
          lineHeight: 1
        }
      }, sub)));
    })()), editandoZona === d && /*#__PURE__*/React.createElement("div", {
      style: {
        background: "var(--color-background-secondary)",
        border: "0.5px solid var(--color-border-secondary)",
        borderRadius: 10,
        padding: "10px 14px",
        marginTop: 2
      },
      onClick: e => e.stopPropagation()
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)",
        marginBottom: 6
      }
    }, "Zona de reparto del ", d), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("input", {
      id: `zona-${d}`,
      style: s.input,
      defaultValue: zona,
      placeholder: "Ej: Lomas de Tafí",
      autoFocus: true
    }), /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btnPrimary,
        padding: "6px 14px",
        fontSize: 13,
        whiteSpace: "nowrap"
      },
      onClick: () => {
        const v = document.getElementById(`zona-${d}`).value.trim();
        onSetZona(d, v);
        setEditandoZona(null);
      }
    }, "OK"), /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btn,
        padding: "6px 10px",
        fontSize: 13
      },
      onClick: () => setEditandoZona(null)
    }, "✕"))), deudaExpandida === d && /*#__PURE__*/React.createElement("div", {
      style: {
        background: "var(--color-background-secondary)",
        border: "0.5px solid var(--color-border-secondary)",
        borderRadius: 10,
        padding: "8px 10px",
        marginTop: 2,
        display: "flex",
        flexDirection: "column",
        gap: 4
      },
      onClick: e => e.stopPropagation()
    }, [...deudas].sort((a, b) => a.saldo - b.saldo).map(c => /*#__PURE__*/React.createElement("button", {
      key: c.id,
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        background: "none",
        border: "none",
        borderBottom: "0.5px solid var(--color-border-tertiary)",
        padding: "8px 4px",
        cursor: "pointer",
        textAlign: "left"
      },
      onClick: () => {
        setDeudaExpandida(null);
        onVerDeudor && onVerDeudor(c, d);
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        color: "var(--color-text-primary)",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap"
      }
    }, c.nombre), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        fontWeight: 600,
        color: "var(--color-text-danger)",
        flexShrink: 0
      }
    }, fmt(Math.abs(c.saldo)))))));
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr",
      gap: 6,
      padding: "4px 0 8px"
    }
  }, [{
    ico: "📅",
    lbl: "Agenda",
    fn: () => onAgenda && onAgenda()
  }, {
    ico: "📋",
    lbl: "Planilla",
    fn: () => onPlanillaAtajo && onPlanillaAtajo()
  }, {
    ico: "➕",
    lbl: "Nuevo cliente",
    fn: () => onNuevoCliente && onNuevoCliente()
  }].map(({
    ico,
    lbl,
    fn
  }) => /*#__PURE__*/React.createElement("button", {
    key: lbl,
    onClick: fn,
    style: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 3,
      padding: "10px 4px",
      borderRadius: 11,
      cursor: "pointer",
      border: "none",
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-secondary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 19
    }
  }, ico), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 9,
      fontWeight: 500,
      color: "var(--color-text-tertiary)"
    }
  }, lbl)))), /*#__PURE__*/React.createElement("div", {
    style: s.divider
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(4,1fr)",
      gap: 6,
      paddingBottom: 8
    }
  }, [{
    ico: "👥",
    lbl: "Clientes",
    fn: onGestionClientes
  }, {
    ico: "📦",
    lbl: "Stock",
    fn: onStock
  }, {
    ico: "📊",
    lbl: "Ganancia",
    fn: onGananciaNeta
  }, {
    ico: "⚙️",
    lbl: "Config",
    fn: onConfig
  }].map(({
    ico,
    lbl,
    fn
  }) => /*#__PURE__*/React.createElement("button", {
    key: lbl,
    onClick: fn,
    style: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      padding: "16px 6px",
      borderRadius: 12,
      cursor: "pointer",
      border: "2px solid transparent",
      background: "var(--color-background-tertiary)",
      boxShadow: "0 3px 6px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.06) inset",
      color: "var(--color-text-secondary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 26
    }
  }, ico), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-primary)",
      textAlign: "center"
    }
  }, lbl))))));
  }

  const diasRows = [];
  for (let i = 0; i < (dias || []).length; i += 3) diasRows.push(dias.slice(i, i + 3));
  const cfgEstado = {
    listo: { bg: "#0a5c3a", border: "1.5px solid #4dd9a0", icon: "✅", txt: "Listo", subCol: "#9FE1CB" },
    rojo: { bg: "#b91c1c", border: "1.5px solid #fca5a5", icon: "🔴", txt: "Pendiente", subCol: "#ffc9c9" },
    naranja: { bg: "#b45309", border: "1.5px solid #fcd34d", icon: "⏰", txt: "Hoy", subCol: "#ffe0b5" },
    normal: { bg: "#185FA5", border: "none", icon: "📅", txt: "Hoy", subCol: "#b5d4f4" }
  };
  const renderDia = (d, globalIdx, centered) => {
    const deudas = (clientes || []).filter(c => c.dia === d && c.saldo < 0);
    const totalDeuda = deudas.reduce((a, c) => a + Math.abs(c.saldo), 0);
    const totalClientes = (clientes || []).filter(c => c.dia === d).length;
    const zona = (zonasReparto || {})[d] || "";
    const info = estadoPorDia[d];
    const cfg = info ? cfgEstado[info.estado] : null;
    const sub = info ? (info.completoD ? cfg.txt : `${cfg.txt} · faltan ${info.clientesD.length - info.visitadosD.length}`) : null;
    return React.createElement("button", {
      key: d,
      className: "lc-dia-box",
      style: {
        ...s.card,
        margin: 0,
        // Mismo tamaño siempre, tenga la fila 3 días o 2 — antes la última
        // fila (centrada) usaba un ancho fijo distinto al de las filas de 3,
        // y los cuadros no quedaban iguales.
        flex: "0 0 calc((100% - 20px) / 3)",
        minWidth: 0,
        // Altura FIJA (no mínima) -- un día sin el badge de abajo (solo lo
        // tiene "hoy") quedaba más bajo que sus vecinos, porque el stretch
        // de flexbox solo iguala alturas DENTRO de la misma fila, no entre
        // la fila de 3 y la fila de 2 de abajo. Con altura fija los 5
        // recuadros miden exactamente lo mismo, tengan o no el badge.
        height: 144,
        padding: "14px 8px",
        paddingLeft: esCubo ? 7 : 8,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        cursor: "pointer",
        // Pedido del usuario (2026-10-22): relieve tipo "botón" — gradiente
        // sutil + sombra de base abajo (efecto tecla) + brillo fino arriba.
        background: "linear-gradient(180deg, #1c2d40 0%, #141f2d 100%)",
        border: "1px solid rgba(255,255,255,0.05)",
        // Pedido del usuario (2026-10-25): en Cubo, linea de color a la
        // izquierda segun si el dia tiene deuda (rojo) o no (verde).
        borderLeft: esCubo ? `4px solid ${totalDeuda > 0 ? "var(--color-text-danger)" : "var(--color-text-success)"} !important` : undefined,
        borderRadius: 16,
        boxShadow: "0 3px 0 0 rgba(0,0,0,0.4), 0 6px 14px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.09)"
      },
      onClick: () => onIrPlanillaDia(d)
    }, React.createElement("div", {
      style: { fontSize: 15, fontWeight: 800, color: "var(--color-text-primary)" }
    }, d), zona ? React.createElement("div", {
      style: {
        fontSize: 9.5,
        lineHeight: 1.25,
        color: "var(--color-text-tertiary)",
        marginTop: 4,
        borderBottom: "1px dotted var(--color-text-tertiary)",
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "normal",
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical"
      },
      onClick: e => {
        e.stopPropagation();
        setEditandoZona(d);
      }
    }, zona) : React.createElement("div", {
      style: { fontSize: 10, color: "var(--color-text-tertiary)", fontStyle: "italic", marginTop: 4 },
      onClick: e => {
        e.stopPropagation();
        setEditandoZona(d);
      }
    }, "+ zona"), totalDeuda > 0 ? React.createElement("div", {
      style: { fontSize: 10.5, fontWeight: 700, color: "var(--color-text-danger)", marginTop: 6 },
      onClick: e => {
        e.stopPropagation();
        setDeudaExpandida(deudaExpandida === d ? null : d);
      }
    }, "⚠ ", fmt(totalDeuda)) : React.createElement("div", {
      style: { fontSize: 10.5, fontWeight: 700, color: "var(--color-text-success)", marginTop: 6 }
    }, "✓ Sin deudas"), React.createElement("div", {
      style: { fontSize: 10, color: "var(--color-text-tertiary)", marginTop: 3 }
    }, totalClientes, " cliente", totalClientes !== 1 ? "s" : ""), cfg && React.createElement("div", {
      className: "lc-dia-badge",
      style: {
        marginTop: 8,
        maxWidth: "100%",
        boxSizing: "border-box",
        display: "flex",
        alignItems: "stretch",
        background: cfg.bg,
        border: cfg.border,
        borderRadius: 8,
        overflow: "hidden"
      }
    }, info.estado !== "listo" && onSaltearDia && React.createElement("div", {
      onClick: e => {
        e.stopPropagation();
        if (window.confirm(`¿Marcar el reparto de ${d} (${info.ultimaFechaKey ? new Date(info.ultimaFechaKey + "T12:00:00").toLocaleDateString("es-AR") : "hoy"}) como no atendido (feriado/no laborable)? Queda anotado en el historial de cada cliente de ese día. Los clientes van a seguir disponibles para cargarles venta en Clientes/Gestión como siempre.`)) {
          onSaltearDia(d, info.ultimaFechaKey);
        }
      },
      style: {
        flex: "0 0 auto",
        padding: "3px 7px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: cfg.subCol,
        fontSize: 10,
        fontWeight: 800,
        borderRight: "1.5px solid rgba(255,255,255,0.35)",
        cursor: "pointer"
      }
    }, "✕"), React.createElement("div", {
      onClick: e => {
        e.stopPropagation();
        info.resueltoOtroDiaMenu ? (onIrResumenOtroDia && onIrResumenOtroDia(d, info.fechaSesion, info.gruposOtroDiaMenu)) : info.completoD ? (onDiaResumen && onDiaResumen(d, info.fechaSesion)) : onDiaHoy(d, info.fechaSesion);
      },
      style: {
        flex: "1 1 auto",
        minWidth: 0,
        padding: "3px 8px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        cursor: "pointer"
      }
    }, React.createElement("span", { style: { fontSize: 12 } }, cfg.icon), React.createElement("span", {
      style: { fontSize: 9, fontWeight: 700, color: cfg.subCol, lineHeight: 1.25 }
    }, sub))));
  };
  // Pedido del usuario (2026-10-24): Metalico tiene que ser completamente
  // distinto a Clasico y a Cubo -- los dias van en circulo (lista, no
  // grilla), con un aro de color segun si el dia tiene deuda o no. Usa los
  // mismos datos y los mismos handlers que renderDia, solo cambia la forma.
  const renderDiaRedondo = (d) => {
    const deudas = (clientes || []).filter(c => c.dia === d && c.saldo < 0);
    const totalDeuda = deudas.reduce((a, c) => a + Math.abs(c.saldo), 0);
    const totalClientes = (clientes || []).filter(c => c.dia === d).length;
    const zona = (zonasReparto || {})[d] || "";
    const info = estadoPorDia[d];
    const cfg = info ? cfgEstado[info.estado] : null;
    const sub = info ? (info.completoD ? cfg.txt : `${cfg.txt} · faltan ${info.clientesD.length - info.visitadosD.length}`) : null;
    const aroColor = totalDeuda > 0 ? "var(--color-text-danger)" : "var(--color-text-success)";
    // Pedido del usuario (2026-10-25): en vez del aro completo, un arco de
    // un tercio del circulo, abajo a la izquierda -- box-shadow no puede
    // dibujar un aro parcial, asi que va un <svg><circle> superpuesto con
    // stroke-dasharray (y rotate para que arranque en ese punto).
    const R_ARO = 28, C_ARO = 2 * Math.PI * R_ARO, ARCO_ARO = C_ARO / 3;
    return React.createElement("div", {
      key: d,
      style: { display: "flex", alignItems: "center", gap: 12 }
    }, React.createElement("button", {
      className: "no-relieve",
      onClick: () => onIrPlanillaDia(d),
      style: {
        position: "relative",
        flex: "0 0 auto",
        width: 56,
        height: 56,
        borderRadius: "50%",
        padding: 0,
        cursor: "pointer",
        background: "var(--color-background-tertiary)",
        border: "1px solid var(--color-border-tertiary)",
        boxShadow: `inset 0 1px 2px rgba(255,255,255,0.15), inset 0 -2px 4px rgba(0,0,0,0.3), 0 2px 5px rgba(0,0,0,0.25)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12,
        fontWeight: 800,
        color: "var(--color-text-primary)"
      }
    }, d.slice(0, 3).toUpperCase(), React.createElement("svg", {
      width: 60,
      height: 60,
      viewBox: "0 0 60 60",
      style: { position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", pointerEvents: "none" }
    }, React.createElement("circle", {
      cx: 30,
      cy: 30,
      r: R_ARO,
      fill: "none",
      stroke: aroColor,
      strokeWidth: 3,
      strokeLinecap: "round",
      strokeDasharray: `${ARCO_ARO} ${C_ARO}`,
      transform: "rotate(75 30 30)"
    }))), React.createElement("div", {
      style: { flex: "0 0 auto", width: 44, fontSize: 11, color: "var(--color-text-tertiary)", textAlign: "left" }
    }, totalClientes, React.createElement("br"), "cliente", totalClientes !== 1 ? "s" : ""), React.createElement("div", {
      style: { flex: "1 1 auto", minWidth: 0, textAlign: "right" }
    }, React.createElement("div", {
      style: { fontSize: 13, fontWeight: 700, color: "var(--color-text-primary)", cursor: "pointer" },
      onClick: () => onIrPlanillaDia(d)
    }, d, " ", zona ? React.createElement("span", {
      style: { fontSize: 10, fontWeight: 400, color: "var(--color-text-tertiary)", borderBottom: "1px dotted var(--color-text-tertiary)" },
      onClick: e => { e.stopPropagation(); setEditandoZona(d); }
    }, zona) : React.createElement("span", {
      style: { fontSize: 10, fontWeight: 400, color: "var(--color-text-tertiary)", fontStyle: "italic" },
      onClick: e => { e.stopPropagation(); setEditandoZona(d); }
    }, "+ zona")), totalDeuda > 0 ? React.createElement("div", {
      style: { fontSize: 10.5, fontWeight: 700, color: "var(--color-text-danger)", marginTop: 1, cursor: "pointer" },
      onClick: () => setDeudaExpandida(deudaExpandida === d ? null : d)
    }, "⚠ ", fmt(totalDeuda)) : React.createElement("div", {
      style: { fontSize: 10.5, fontWeight: 700, color: "var(--color-text-success)", marginTop: 1 }
    }, "✓ Sin deudas"), cfg && React.createElement("div", {
      style: {
        marginTop: 4,
        maxWidth: "100%",
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "stretch",
        background: cfg.bg,
        border: cfg.border,
        borderRadius: 999,
        overflow: "hidden"
      }
    }, info.estado !== "listo" && onSaltearDia && React.createElement("div", {
      onClick: e => {
        e.stopPropagation();
        if (window.confirm(`¿Marcar el reparto de ${d} (${info.ultimaFechaKey ? new Date(info.ultimaFechaKey + "T12:00:00").toLocaleDateString("es-AR") : "hoy"}) como no atendido (feriado/no laborable)? Queda anotado en el historial de cada cliente de ese día. Los clientes van a seguir disponibles para cargarles venta en Clientes/Gestión como siempre.`)) {
          onSaltearDia(d, info.ultimaFechaKey);
        }
      },
      style: {
        flex: "0 0 auto",
        padding: "2px 7px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: cfg.subCol,
        fontSize: 9,
        fontWeight: 800,
        borderRight: "1.5px solid rgba(255,255,255,0.35)",
        cursor: "pointer"
      }
    }, "✕"), React.createElement("div", {
      onClick: () => { info.resueltoOtroDiaMenu ? (onIrResumenOtroDia && onIrResumenOtroDia(d, info.fechaSesion, info.gruposOtroDiaMenu)) : info.completoD ? (onDiaResumen && onDiaResumen(d, info.fechaSesion)) : onDiaHoy(d, info.fechaSesion); },
      style: {
        flex: "1 1 auto",
        minWidth: 0,
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 8px",
        cursor: "pointer"
      }
    }, React.createElement("span", { style: { fontSize: 10 } }, cfg.icon), React.createElement("span", {
      style: { fontSize: 8, fontWeight: 700, color: cfg.subCol }
    }, sub)))));
  };
  const notifItems = [];
  const esMetalico = estiloActual === "metalico";
  // Pedido del usuario (2026-10-25): en Cubo, Clientes/Stock/Config llevan
  // un recuadro con el acento de la paleta en vez del gris/transparente.
  const esCubo = estiloActual === "cuadrado";
  // Pedido del usuario (2026-10-22): "Opcion C" del preview - paleta
  // azul/cian en vez de naranja/rojo, para no confundir "pendiente de
  // confirmar" con un error real.
  // Acento de color (2026-10-24): en Metalico, tarjeta tipo estadio con
  // icono circular, igual al mockup aprobado Metalico-Redondo-Home.
  if (transferenciasPendientes && transferenciasPendientes.length > 0) notifItems.push(
    esMetalico
      ? React.createElement("button", {
          key: "trans",
          onClick: () => setMostrarTransferencias(v => !v),
          className: "no-relieve",
          style: {
            flex: 1,
            display: "flex",
            alignItems: "center",
            gap: 12,
            textAlign: "left",
            background: "#0c1e29",
            border: "1px solid #3f93c4",
            borderRadius: 28,
            padding: "9px 16px 9px 9px",
            cursor: "pointer"
          }
        }, React.createElement("div", {
          style: {
            flex: "0 0 auto",
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: "radial-gradient(circle at 32% 28%, #3f93c4 0%, #1f5c7a 45%, #0c2a38 100%)",
            border: "1px solid rgba(255,255,255,0.2)",
            boxShadow: "inset 0 1px 2px rgba(255,255,255,0.3), inset 0 -2px 4px rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 15
          }
        }, "🔵"), React.createElement("div", {
          style: { flex: 1, minWidth: 0 }
        }, React.createElement("div", {
          style: { fontSize: 9.5, fontWeight: 700, color: "#5bc3f0" }
        }, "TRANSFERENCIAS"), React.createElement("div", {
          style: { fontSize: 14, fontWeight: 800, color: "#a3ddf7" }
        }, fmt(transMontoNeto), " ", React.createElement("span", {
          style: { fontSize: 9.5, fontWeight: 500, color: "#6fa8c4" }
        }, "· ", transClientesCount, " sin confirmar"))))
      : React.createElement("button", {
          key: "trans",
          onClick: () => setMostrarTransferencias(v => !v),
          style: {
            flex: 1,
            textAlign: "left",
            background: "var(--color-background-tertiary)",
            border: "2px solid var(--color-accent-solid) !important",
            borderRadius: 13,
            padding: "11px 12px",
            cursor: "pointer"
          }
        }, React.createElement("div", {
          style: { fontSize: 10, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "0.04em" }
        }, "🔵 Transferencias"), React.createElement("div", {
          style: { fontSize: 14, fontWeight: 800, color: "#fff", marginTop: 3 }
        }, fmt(transMontoNeto)), React.createElement("div", {
          style: { fontSize: 10.5, color: "#fff", opacity: 0.85, marginTop: 1 }
        }, transClientesCount, " sin confirmar"))
  );
  if (recordatoriosActivos && recordatoriosActivos.length > 0) notifItems.push(React.createElement("button", {
    key: "rec",
    onClick: () => setMostrarRecordatorios(v => !v),
    style: {
      flex: 1,
      textAlign: "left",
      background: esCubo ? "var(--color-accent)" : "var(--color-background-info)",
      border: esCubo ? "none" : "1px solid var(--color-border-info)",
      borderRadius: 13,
      padding: "11px 12px",
      cursor: "pointer"
    }
  }, React.createElement("div", {
    style: { fontSize: 10, fontWeight: 800, color: esCubo ? "#fff" : "var(--color-text-info)", textTransform: "uppercase", letterSpacing: "0.04em" }
  }, "🔔 Recordatorios"), React.createElement("div", {
    style: { fontSize: 14, fontWeight: 800, color: esCubo ? "#fff" : "var(--color-text-info)", marginTop: 3 }
  }, recClientesCount, " pendientes"), React.createElement("div", {
    style: { fontSize: 10.5, color: esCubo ? "#fff" : "var(--color-text-info)", opacity: 0.8, marginTop: 1 }
  }, recDiasCount, " día", recDiasCount !== 1 ? "s" : "")));

  return React.createElement("div", { style: { ...s.screen, position: "relative", isolation: "isolate" } },
  React.createElement(MarcaAguaLC, null),
  React.createElement(HeaderApp, { onVolver: onVolver, logo: true }),

  React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      color: "var(--color-text-tertiary)",
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      textAlign: "center",
      padding: "14px 0 8px"
    }
  }, "Días de reparto"),

  React.createElement("div", {
    style: { padding: "0 16px", display: "flex", flexDirection: "column", gap: estiloActual === "metalico" ? 9 : 10 }
  }, estiloActual === "metalico"
    ? (dias || []).map(d => renderDiaRedondo(d))
    : diasRows.map((row, ri) => React.createElement("div", {
        key: ri,
        style: { display: "flex", gap: 10, justifyContent: row.length < 3 ? "center" : "flex-start" }
      }, row.map((d, ci) => renderDia(d, ri * 3 + ci, row.length < 3))))),

  editandoZona && React.createElement("div", {
    style: {
      background: "var(--color-background-secondary)",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 10,
      padding: "10px 14px",
      margin: "8px 16px 0"
    }
  }, React.createElement("div", {
    style: { fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 6 }
  }, "Zona de reparto del ", editandoZona), React.createElement("div", {
    style: { display: "flex", gap: 8 }
  }, React.createElement("input", {
    id: `zona-${editandoZona}`,
    style: s.input,
    defaultValue: (zonasReparto || {})[editandoZona] || "",
    placeholder: "Ej: Lomas de Tafí",
    autoFocus: true
  }), React.createElement("button", {
    style: { ...s.btnPrimary, padding: "6px 14px", fontSize: 13, whiteSpace: "nowrap" },
    onClick: () => {
      const v = document.getElementById(`zona-${editandoZona}`).value.trim();
      onSetZona(editandoZona, v);
      setEditandoZona(null);
    }
  }, "OK"), React.createElement("button", {
    style: { ...s.btn, padding: "6px 10px", fontSize: 13 },
    onClick: () => setEditandoZona(null)
  }, "✕"))),

  deudaExpandida && React.createElement("div", {
    style: {
      background: "var(--color-background-secondary)",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 10,
      padding: "8px 10px",
      margin: "8px 16px 0",
      display: "flex",
      flexDirection: "column",
      gap: 4
    }
  }, [...(clientes || []).filter(c => c.dia === deudaExpandida && c.saldo < 0)].sort((a, b) => a.saldo - b.saldo).map(c => React.createElement("button", {
    key: c.id,
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      background: "none",
      border: "none",
      borderBottom: "0.5px solid var(--color-border-tertiary)",
      padding: "8px 4px",
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => {
      setDeudaExpandida(null);
      onVerDeudor && onVerDeudor(c, deudaExpandida);
    }
  }, React.createElement("span", {
    style: { fontSize: 13, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
  }, c.nombre), React.createElement("span", {
    style: { fontSize: 13, fontWeight: 600, color: "var(--color-text-danger)", flexShrink: 0 }
  }, fmt(Math.abs(c.saldo)))))),

  notifItems.length > 0 && React.createElement("div", {
    style: { display: "flex", gap: 8, padding: "14px 16px 0" }
  }, notifItems),

  mostrarRecordatorios && recordatoriosActivos && recordatoriosActivos.length > 0 && React.createElement("div", {
    style: { padding: "8px 16px 0", display: "flex", flexDirection: "column", gap: 6 }
  }, recordatoriosActivos.slice(0, 5).map(r => React.createElement("div", {
    key: r.id,
    style: {
      ...s.card,
      margin: 0,
      background: "var(--color-background-info)",
      border: "0.5px solid var(--color-border-info)",
      display: "flex",
      gap: 8,
      alignItems: "flex-start"
    }
  }, React.createElement("div", {
    style: { flex: 1, cursor: "pointer" },
    onClick: () => onAgenda && onAgenda()
  }, React.createElement("div", {
    style: { fontSize: 12, fontWeight: 500, color: "var(--color-text-info)" }
  }, r.clienteNombre, " · ", r.dia, " ", React.createElement("span", {
    style: { fontSize: 10, opacity: 0.7 }
  }, "→ tocá para ver")), React.createElement("div", {
    style: { fontSize: 12, color: "var(--color-text-primary)", marginTop: 2 }
  }, r.tipo === "cobro" ? "💰" : "🏠", " ", r.motivo), React.createElement("div", {
    style: { fontSize: 10, color: "var(--color-text-tertiary)", marginTop: 2 }
  }, r.fecha, r.hora ? ` · ${r.hora}` : "")), React.createElement("button", {
    style: {
      background: "var(--color-background-success)",
      color: "var(--color-text-success)",
      border: "none",
      borderRadius: 6,
      padding: "4px 8px",
      fontSize: 11,
      fontWeight: 600,
      cursor: "pointer",
      flexShrink: 0,
      marginTop: 2
    },
    onClick: () => onConfirmarRecordatorio && onConfirmarRecordatorio(r.id)
  }, "✓"))), recordatoriosActivos.length > 5 && React.createElement("div", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", textAlign: "center" }
  }, "+", recordatoriosActivos.length - 5, " más")),

  // Mismo pedido de "Opción C" (2026-10-22): estas tarjetas desplegadas
  // también pasan de rojo a azul/cian, junto con el banner de arriba.
  mostrarTransferencias && transferenciasPendientes && transferenciasPendientes.length > 0 && React.createElement("div", {
    style: { padding: "8px 16px 0", display: "flex", flexDirection: "column", gap: 6 }
  }, transferenciasPendientes.map(({ dia, fecha, count, monto, ventas: vts }) => React.createElement("button", {
    key: dia + fecha,
    style: {
      ...s.card,
      width: "100%",
      margin: 0,
      background: "#0a1821",
      border: "1px solid #3f93c4",
      display: "flex",
      alignItems: "center",
      gap: 10,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => onVerConfirmaciones && onVerConfirmaciones(dia)
  }, React.createElement("span", {
    style: { fontSize: 18 }
  }, "🔵"), React.createElement("div", {
    style: { flex: 1 }
  }, React.createElement("div", {
    style: { fontSize: 13, fontWeight: 500, color: "#5bc3f0" }
  }, dia, " · ", count, " transfer. sin confirmar"), React.createElement("div", {
    style: { fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }
  }, vts.slice(0, 3).map(v => v.cliente).join(", "), vts.length > 3 ? ` +${vts.length - 3} más` : "")), React.createElement("div", {
    style: { textAlign: "right", flexShrink: 0 }
  }, React.createElement("div", {
    style: { fontSize: 13, fontWeight: 500, color: "#a3ddf7" }
  }, fmt(monto)), React.createElement("div", {
    style: { fontSize: 10, color: "var(--color-text-tertiary)" }
  }, fecha))))),

  React.createElement("div", {
    style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, padding: "16px 16px 8px" }
  }, [{
    ico: "📅",
    lbl: "Agenda",
    fn: () => onAgenda && onAgenda()
  }, {
    ico: "📋",
    lbl: "Planilla",
    fn: () => onPlanillaAtajo && onPlanillaAtajo()
  }, {
    ico: "➕",
    lbl: esMetalico ? "Nuevo" : "Nuevo cliente",
    fn: () => onNuevoCliente && onNuevoCliente(),
    primary: true
  }].map(({ ico, lbl, fn, primary }) => React.createElement("button", {
    key: ico,
    onClick: fn,
    className: esMetalico && primary ? "no-relieve" : undefined,
    style: {
      display: "flex",
      flexDirection: esMetalico ? "row" : "column",
      alignItems: "center",
      justifyContent: "center",
      gap: esMetalico ? 5 : 3,
      padding: esMetalico ? "11px 6px" : "10px 4px",
      borderRadius: 11,
      cursor: "pointer",
      border: esCubo && primary ? "2px solid var(--color-accent-solid) !important" : "none",
      background: esMetalico && primary ? "radial-gradient(circle at 32% 20%, #3f9ded 0%, #185FA5 55%, #0d3a66 100%)" : "var(--color-background-tertiary)",
      color: esMetalico && primary ? "#fff" : "var(--color-text-secondary)",
      boxShadow: esMetalico && primary ? "0 3px 8px rgba(24,95,165,0.35)" : undefined
    }
  }, React.createElement("span", {
    style: { fontSize: esMetalico ? 14 : 19 }
  }, ico), React.createElement("span", {
    style: { fontSize: esMetalico ? 10 : 9, fontWeight: esMetalico ? 600 : 500, color: esMetalico ? (primary ? "#fff" : "var(--color-text-secondary)") : "var(--color-text-tertiary)" }
  }, lbl)))),

  React.createElement("div", { style: s.divider }),

  React.createElement("div", {
    style: {
      padding: "4px 20px 10px",
      borderTop: "0.5px solid var(--color-border-tertiary)",
      display: "grid",
      gridTemplateColumns: "repeat(4,1fr)",
      gap: 8
    }
  }, [{
    ico: "👥",
    lbl: "Clientes",
    fn: onGestionClientes
  }, {
    ico: "📦",
    lbl: "Stock",
    fn: onStock
  }, {
    ico: "📊",
    lbl: "Ganancia",
    fn: onGananciaNeta
  }, {
    ico: "⚙️",
    lbl: "Config",
    fn: onConfig
  }].map(({ ico, lbl, fn }) => React.createElement("button", {
    key: lbl,
    onClick: fn,
    style: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      minWidth: 0,
      padding: esCubo ? "10px 4px" : "10px 0 0",
      borderRadius: esCubo ? 12 : undefined,
      border: "none",
      background: esCubo ? "var(--color-accent)" : "none",
      cursor: "pointer"
    }
  }, React.createElement("span", {
    style: { fontSize: 20 }
  }, ico), React.createElement("span", {
    style: { fontSize: 11, fontWeight: 600, color: esCubo ? "#fff" : "var(--color-text-secondary)", whiteSpace: "nowrap" }
  }, lbl))))

);
}
function DetalleTransferencias({
  ventas,
  ventasPendTrans,
  clientes,
  onConfirmarTransfer,
  onEditarMontoCobro,
  onEditarMontoVenta,
  onPasarAEfectivo
}) {
  const [abierto, setAbierto] = React.useState(false);
  const pendientes = (ventasPendTrans || []).length;
  const clientePorId = React.useMemo(() => {
    const m = {};
    (clientes || []).forEach(c => {
      m[c.id] = c;
    });
    return m;
  }, [clientes]);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      margin: "8px 0",
      borderRadius: 12,
      overflow: "hidden",
      border: "1.5px solid #185FA5",
      background: "var(--color-background-info)"
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      padding: "12px 16px",
      background: "none",
      border: "none",
      cursor: "pointer",
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      textAlign: "left"
    },
    onClick: () => setAbierto(o => !o)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16
    }
  }, "💸"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-info)"
    }
  }, "Detalle de transferencias"), pendientes > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      padding: "1px 6px",
      borderRadius: 4,
      background: "var(--color-background-warning)",
      color: "#f5b942",
      fontWeight: 600
    }
  }, "🔴 ", pendientes, " pend.")), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "var(--color-text-info)",
      fontSize: 14,
      display: "inline-block",
      transform: abierto ? "rotate(180deg)" : "rotate(0deg)"
    }
  }, "▾")), abierto && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "0 16px 12px"
    }
  }, ventas.map(v => {
    const confirmada = !!v.transConfirmada;
    const monto = (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
    const cli = clientePorId[v.clienteId];
    const tel = cli && cli.telefono;
    // Mensaje pre-armado (mismo texto en toda la app) — ver armarMsjTransferWA
    // en 03-utils.js.
    const msjWA = armarMsjTransferWA([v]);
    return /*#__PURE__*/React.createElement("div", {
      key: v.id,
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "5px 0",
        borderBottom: "0.5px solid var(--color-border-tertiary)"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-primary)",
        fontWeight: 500
      }
    }, v.cliente, v._otroDia && /*#__PURE__*/React.createElement("span", {
      style: { marginLeft: 4, fontSize: 10, fontWeight: 600, color: "var(--color-text-tertiary)" }
    }, "· otro día", cli?.dia ? ` (${cli.dia})` : "")), /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: confirmada ? "var(--color-background-success)" : "var(--color-background-warning)",
        color: confirmada ? "var(--color-text-success)" : "#f5b942",
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: confirmada ? "Transferencia confirmada — tocá para desmarcar" : "Tocá para confirmar la transferencia",
      onClick: e => {
        e.stopPropagation();
        onConfirmarTransfer && onConfirmarTransfer(v.clienteId, v.id);
      }
    }, confirmada ? "✅ Confirmada" : "🔴 Pendiente"), !confirmada && v._esCobro && onEditarMontoCobro && /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: "var(--color-background-tertiary)",
        color: "var(--color-text-secondary)",
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: "Corregir el monto de este cobro antes de confirmarlo",
      onClick: e => {
        e.stopPropagation();
        const actual = (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
        const resp = window.prompt(`Monto real transferido para "${v.cliente}" (antes: ${fmt(actual)}):`, String(actual));
        if (resp == null) return;
        const nuevo = Number(String(resp).replace(",", "."));
        if (!nuevo || nuevo <= 0) return;
        onEditarMontoCobro(v.id, nuevo);
      }
    }, "✏️ Editar monto"), !confirmada && !v._esCobro && onEditarMontoVenta && /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: "var(--color-background-tertiary)",
        color: "var(--color-text-secondary)",
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: "Corregir el monto realmente transferido antes de confirmar",
      onClick: e => {
        e.stopPropagation();
        const actual = (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
        const resp = window.prompt(`Monto realmente transferido por "${v.cliente}" (facturado: ${fmt(actual)}):`, String(actual));
        if (resp == null) return;
        const nuevo = Number(String(resp).replace(",", "."));
        if (!nuevo || nuevo <= 0) return;
        onEditarMontoVenta(v.id, nuevo);
      }
    }, "✏️ Editar monto"), !confirmada && onPasarAEfectivo && /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: "var(--color-background-tertiary)",
        color: "var(--color-text-success)",
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: "Nunca llegó la transferencia y pagó en efectivo",
      onClick: e => {
        e.stopPropagation();
        if (window.confirm(`¿"${v.cliente}" te pagó en efectivo en vez de transferir? Se va a registrar como cobrado en efectivo.`)) {
          onPasarAEfectivo(v.id);
        }
      }
    }, "💵 Efectivo"), !confirmada && tel && /*#__PURE__*/React.createElement("a", {
      href: `https://wa.me/54${tel}?text=${msjWA}`,
      target: "_blank",
      rel: "noreferrer",
      title: "Mandar WhatsApp para pedir que confirme la transferencia",
      style: {
        marginLeft: 6,
        fontSize: 13,
        textDecoration: "none"
      },
      onClick: e => e.stopPropagation()
    }, "💬")), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        fontWeight: 500,
        color: confirmada ? "var(--color-text-success)" : "#f5b942",
        flexShrink: 0,
        marginLeft: 8
      }
    }, fmt(monto)));
  })));
}
function DetalleVentasDia({
  ventas,
  clientes,
  noVisitas,
  dia,
  fecha,
  productos,
  todasLasVentas,
  onEditarVenta,
  onEliminarVenta,
  onEditarCliente,
  onPerdidaCliente,
  onConfirmarTransfer,
  onRegistrarNoVisita,
  onQuitarNoVisita,
  onCargarVenta,
  onEditarMontoCobro,
  onEditarMontoVenta
}) {
  const [abierto, setAbierto] = React.useState(false);
  // Fila de "No compraron" cuyo menú de edición está desplegado (clienteId o null) —
  // para poder corregir la marca si se tocó sin querer o se marcó mal.
  const [editandoNVId, setEditandoNVId] = React.useState(null);
  // Qué venta se está editando in-place (solo aplica a compras reales —
  // cobros/ajustes/cambios de envase solo se pueden eliminar, no editar,
  // mismo criterio que el historial del perfil del cliente).
  const [editandoVentaId, setEditandoVentaId] = React.useState(null);
  return /*#__PURE__*/React.createElement("div", {
    // 2026-12-22: pedido de Guillermo — violeta, igual que "Venta de otro
    // día", para que las dos planillas desplegables de ventas compartan
    // color (y no sea ni verde ni azul).
    style: {
      margin: "0 0 8px",
      borderRadius: 12,
      overflow: "hidden",
      border: "1.5px solid #a78bfa",
      background: "rgba(167,139,250,0.10)"
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      padding: "12px 16px",
      background: "none",
      border: "none",
      cursor: "pointer",
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      textAlign: "left"
    },
    onClick: () => setAbierto(o => !o)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16
    }
  }, "📋"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "#a78bfa"
    }
  }, "Detalle de ventas del día"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, ventas.length, " venta", ventas.length > 1 ? "s" : "")), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#a78bfa",
      fontSize: 14,
      display: "inline-block",
      transform: abierto ? "rotate(180deg)" : "rotate(0deg)"
    }
  }, "▾")), abierto && /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: "0.5px solid rgba(167,139,250,0.3)",
      background: "var(--color-background-primary)"
    }
  }, ventas.map((v, idx) => {
    const esMixto = (Number(v.montoTrans) || 0) > 0 && (Number(v.montoEfec) || 0) > 0;
    const pagoBadge = esMixto ? {
      bg: v.transConfirmada ? "var(--color-background-success)" : "var(--color-background-warning)",
      color: v.transConfirmada ? "var(--color-text-success)" : "#f5b942",
      txt: `Mixto · ef ${fmt(v.montoEfec)} + tr ${fmt(v.montoTrans)} ${v.transConfirmada ? "✅" : "🔴"}`
    } : {
      contado: {
        bg: "var(--color-background-success)",
        color: "var(--color-text-success)",
        txt: "Contado"
      },
      transferencia: {
        bg: v.transConfirmada ? "var(--color-background-success)" : "var(--color-background-warning)",
        color: v.transConfirmada ? "var(--color-text-success)" : "#f5b942",
        txt: v.transConfirmada ? "Transfer. ✅" : "Transfer. 🔴"
      },
      fiado: {
        bg: "var(--color-background-warning)",
        color: "var(--color-text-warning)",
        txt: "Fiado"
      },
      cambio: {
        bg: "rgba(129,140,248,0.15)",
        color: "#818cf8",
        txt: "🔄 Cambio"
      },
      devolucion: {
        bg: "rgba(29,158,117,0.15)",
        color: "#1D9E75",
        txt: "↩️ Devolución"
      }
    }[v.pago] || {
      bg: "var(--color-background-tertiary)",
      color: "var(--color-text-secondary)",
      txt: v.pago
    };
    const cli = (clientes || []).find(x => x.id === v.clienteId);
    const dir = cli ? direccionCliente(cli) : "";
    const esNuevo = !!(cli && cli.creadoFecha === fecha);
    const fmtEnv = arr => (arr || []).filter(e => e.prod && Number(e.cant) > 0).map(e => `${e.cant} ${e.prod}`).join(", ");
    const prestStr = fmtEnv(v.envPrest);
    const devStr = fmtEnv(v.envDev);
    // Mismo criterio que el historial del perfil del cliente (08-clientes.js):
    // cobros/ajustes/cambios de envase solo se pueden eliminar, no editar —
    // editarlos como si fueran una compra normal rompería el saldo/stock.
    const esCobro = v.pagadoNum > 0 && v.neto === 0 && !v._esAjuste;
    const esAjuste = v._esAjuste || false;
    const esCambio = v._esCambio || false;
    const esDevolucion = v._esDevolucion || false;
    const esCompraReal = !esCobro && !esAjuste && !esCambio;
    // Cuánto de lo pagado de más canceló una deuda que YA existía, cuánto
    // quedó como saldo a favor nuevo, y cuánto faltó pagar (fiado) — antes
    // todo lo pagado de más se etiquetaba siempre "Pagó deuda", aunque el
    // cliente no debiera nada (pedido de Guillermo, 03/12/2026: caso real
    // de un cliente sin deuda al que se le marcaba "Pagó deuda" por haber
    // dado unos pesos de más, cuando en realidad le quedó a favor).
    const aCobrarVenta = v.aPagar != null ? v.aPagar : v.neto || 0;
    const excedente = Math.max(0, (v.pagadoNum || 0) - aCobrarVenta);
    const faltante = Math.max(0, aCobrarVenta - (v.pagadoNum || 0));
    // BUG REPORTADO 03/12/2026 (caso real: "Colima"): saldoAntes recién se
    // empezó a guardar en cada venta hoy a las 14:26 — las ventas de ANTES
    // de esa hora no lo tienen, y el "|| 0" de antes las trataba como si
    // nunca hubieran tenido deuda, etiquetando como "Quedó a favor" lo que
    // en realidad fue el pago de una deuda real. Para esos casos viejos se
    // reconstruye el saldo de antes a partir del saldo actual del cliente
    // y lo que pasó después (ver reconstruirSaldoAntes en 03-utils.js) —
    // así no hace falta el dato guardado para que la etiqueta sea exacta.
    const saldoAntesEfectivo = v.saldoAntes != null ? v.saldoAntes : reconstruirSaldoAntes(v, cli, todasLasVentas);
    const saldoTrasAplicar = saldoAntesEfectivo - (v.saldoAplicado || 0);
    const deudaPagada = Math.min(excedente, Math.max(0, -saldoTrasAplicar));
    const quedoAFavor = excedente - deudaPagada;
    const cardStyle = {
      padding: "10px 16px",
      borderBottom: idx < ventas.length - 1 ? "0.5px solid var(--color-border-tertiary)" : "none",
      ...(esNuevo ? { background: "rgba(93,170,255,0.10)", borderLeft: "3px solid #5daaff" } : {})
    };
    if (editandoVentaId === v.id && esCompraReal && cli) {
      return /*#__PURE__*/React.createElement("div", {
        key: v.id,
        style: cardStyle
      }, /*#__PURE__*/React.createElement(NuevaVenta, {
        compacto: true,
        ventaEditar: v,
        cliente: cli,
        productos: productos,
        ventasCliente: [],
        onGuardar: (detalle, pagoArg, montoArg, saldoApl, envPrest, envDev, obs, opcionSaldo, otroLeg, _saldoDelta, transConfirmadaArg) => {
          if (opcionSaldo === "mixto_ef") {
            onEditarVenta(v.id, detalle, "mixto", montoArg, saldoApl, obs, otroLeg, transConfirmadaArg);
          } else if (opcionSaldo === "mixto_tr") {
            onEditarVenta(v.id, detalle, "mixto", otroLeg, saldoApl, obs, montoArg, transConfirmadaArg);
          } else {
            onEditarVenta(v.id, detalle, pagoArg, montoArg, saldoApl, obs, undefined, transConfirmadaArg);
          }
          setEditandoVentaId(null);
        },
        onCancelar: () => setEditandoVentaId(null)
      }));
    }
    // Fila de acciones al pie de cada tarjeta: registrar envases prestados/
    // devueltos del cliente (mismo panel "♻️ Envases" que en Gestión/perfil),
    // editar (solo compras reales) y eliminar. Antes estos botones (en
    // pastilla, con color de fondo) pesaban visualmente más que el cliente,
    // la dirección y la venta — ahora quedan como texto simple y atenuado,
    // para que lo que resalte sea la venta, no los botones (pedido de
    // Guillermo, 03/12/2026).
    const accionesRow = cli ? /*#__PURE__*/React.createElement("div", {
      style: {
        opacity: 0.8
      }
    }, /*#__PURE__*/React.createElement(PieEnvases, {
      c: cli,
      ventas: todasLasVentas || [],
      productos: productos,
      onEditar: onEditarCliente,
      onPerdidaCliente: onPerdidaCliente
    }, esCompraReal && /*#__PURE__*/React.createElement("button", {
      style: {
        fontSize: 11,
        color: "var(--color-text-secondary)",
        background: "none",
        border: "none",
        cursor: "pointer",
        padding: "3px 6px"
      },
      onClick: () => setEditandoVentaId(v.id)
    }, "✏️ Editar"), /*#__PURE__*/React.createElement("button", {
      style: {
        fontSize: 11,
        color: "var(--color-text-danger)",
        background: "none",
        border: "none",
        cursor: "pointer",
        padding: "3px 6px"
      },
      onClick: () => {
        const tipo = esCobro ? "este cobro" : esAjuste ? "este ajuste" : esDevolucion ? "esta devolución" : esCambio ? "este cambio" : "esta venta";
        if (window.confirm(`¿Eliminar ${tipo}?`)) onEliminarVenta(v.id);
      }
    }, "🗑 Eliminar"))) : null;
    return /*#__PURE__*/React.createElement("div", {
      key: v.id,
      style: cardStyle
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 5
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 16,
        fontWeight: 700,
        color: "var(--color-text-primary)"
      }
    }, v.cliente), (v.pago === "transferencia" || esMixto) ? /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: pagoBadge.bg,
        color: pagoBadge.color,
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: v.transConfirmada ? "Transfer. confirmada — tocá para desmarcar" : "Tocá para confirmar transferencia",
      onClick: e => {
        e.stopPropagation();
        onConfirmarTransfer && onConfirmarTransfer(v.clienteId, v.id);
      }
    }, pagoBadge.txt) : /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: pagoBadge.bg,
        color: pagoBadge.color,
        fontWeight: 600
      }
    }, pagoBadge.txt), !v.transConfirmada && esCobro && onEditarMontoCobro && /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: "var(--color-background-tertiary)",
        color: "var(--color-text-secondary)",
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: "Corregir el monto de este cobro antes de confirmarlo",
      onClick: e => {
        e.stopPropagation();
        const actual = (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
        const resp = window.prompt(`Monto real transferido para "${v.cliente}" (antes: ${fmt(actual)}):`, String(actual));
        if (resp == null) return;
        const nuevo = Number(String(resp).replace(",", "."));
        if (!nuevo || nuevo <= 0) return;
        onEditarMontoCobro(v.id, nuevo);
      }
    }, "✏️ Editar monto"), !v.transConfirmada && !esCobro && (v.pago === "transferencia" || esMixto) && onEditarMontoVenta && /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: "var(--color-background-tertiary)",
        color: "var(--color-text-secondary)",
        fontWeight: 600,
        border: "none",
        cursor: "pointer"
      },
      title: "Corregir el monto realmente transferido antes de confirmar",
      onClick: e => {
        e.stopPropagation();
        const actual = (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
        const resp = window.prompt(`Monto realmente transferido por "${v.cliente}" (facturado: ${fmt(actual)}):`, String(actual));
        if (resp == null) return;
        const nuevo = Number(String(resp).replace(",", "."));
        if (!nuevo || nuevo <= 0) return;
        onEditarMontoVenta(v.id, nuevo);
      }
    }, "✏️ Editar monto"), !v.transConfirmada && (v.pago === "transferencia" || esMixto) && cli && cli.telefono && /*#__PURE__*/React.createElement("a", {
      href: `https://wa.me/54${cli.telefono}?text=${armarMsjTransferWA([v])}`,
      target: "_blank",
      rel: "noreferrer",
      title: "Mandar WhatsApp para pedir que confirme la transferencia",
      onClick: e => e.stopPropagation(),
      style: {
        marginLeft: 6,
        fontSize: 13,
        textDecoration: "none"
      }
    }, "💬"), esNuevo && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        padding: "1px 6px",
        borderRadius: 4,
        background: "rgba(93,170,255,0.2)",
        color: "#5daaff",
        fontWeight: 700
      }
    }, "🆕 Nuevo"), v.hora && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 6,
        fontSize: 10,
        color: "var(--color-text-tertiary)"
      }
    }, "🕐 ", v.hora), dir && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12.5,
        color: "var(--color-text-secondary)",
        marginTop: 2
      }
    }, "📍 ", dir)), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 16,
        fontWeight: 700,
        // BUG REPORTADO 22/12/2026: antes usaba var(--color-accent), que en el
        // estilo "relieve" (Cubo) se pisa con un linear-gradient (pensado
        // para "background" de botones) — un gradient no es válido en
        // "color" para texto, el navegador lo ignora y cae a negro por
        // default, invisible sobre fondo oscuro. Se usa el texto primario
        // del tema (blanco en oscuros, oscuro en claros) para que el total
        // de la venta siempre se vea bien, en cualquier tema.
        color: "var(--color-text-primary)"
      }
    }, fmt(v.neto || 0))), (v.detalle || []).map((d, di) => /*#__PURE__*/React.createElement("div", {
      key: di,
      style: {
        display: "flex",
        justifyContent: "space-between",
        padding: "2px 0 2px 8px"
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13.5,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, d.nombre, " × ", d.cantidad), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        color: "var(--color-text-secondary)"
      }
    }, fmt(d.total)))), (v.saldoAplicado > 0 || deudaPagada > 0 || quedoAFavor > 0 || faltante > 0 || prestStr || devStr) && /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: 3,
        padding: "6px 8px",
        marginTop: 4,
        borderRadius: 6,
        background: "var(--color-background-info)"
      }
    }, v.saldoAplicado > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: "var(--color-text-success)"
      }
    }, "Saldo a favor aplicado: −", fmt(v.saldoAplicado)), deudaPagada > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: "var(--color-text-success)"
      }
    }, "💵 Pagó deuda: +", fmt(deudaPagada)), quedoAFavor > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: "var(--color-text-success)"
      }
    }, "⭐ Quedó a favor: +", fmt(quedoAFavor)), esCompraReal && faltante > 0 && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: "var(--color-text-danger)"
      }
    }, "🔴 Debe: ", fmt(faltante)), prestStr && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontWeight: 600,
        color: "#f5b942",
        background: "rgba(245,185,66,0.15)",
        padding: "3px 8px",
        borderRadius: 6,
        width: "fit-content"
      }
    }, "📦 Prestó: ", prestStr), devStr && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontWeight: 600,
        color: "#1D9E75",
        background: "rgba(29,158,117,0.15)",
        padding: "3px 8px",
        borderRadius: 6,
        width: "fit-content"
      }
    }, "↩️ Devolvió: ", devStr)), accionesRow);
  }), (() => {
    // BUG REPORTADO 2026-10-15: "registrarNoQuiereConEnvases" (14-app.js)
    // crea un registro en "ventas" cuando el cliente que dijo "No quiere"
    // igual dejó/llevó envases (para que quede el movimiento asentado y
    // mueva stock) — pero ese registro NO es una compra real. Acá abajo se
    // armaba "ventaIds" con TODAS las ventas del día sin filtrar, así que
    // ese cliente dejaba de aparecer en "No compraron" (quedaba "tapado"
    // por su propio registro de envases) aunque sí dijo que no quería —
    // exactamente lo que el usuario reportó: "No se registra la devolución"
    // cuando en realidad sí se registraba, solo que el cliente desaparecía
    // de la lista donde se esperaba verlo. Ahora solo cuentan como "ya
    // compró" las ventas reales (se excluyen cobros, ajustes, cambios de
    // envase y la parte-transferencia de un pago mixto).
    const ventaIds = new Set(ventas.filter(v => !v._esCobro && !v._esAjuste && !v._esCambio && !v._esMixtoTrans).map(v => v.clienteId));
    const noComp = (noVisitas || []).filter(n => n.fecha === fecha && !ventaIds.has(n.clienteId) && n.motivo !== "salteado");
    if (noComp.length === 0) return null;
    const lbl = m => m === "noquiso" ? {
      t: "No quiso",
      c: "var(--color-text-danger)",
      ic: "🚫"
    } : {
      t: "No estaba",
      c: "var(--color-text-warning)",
      ic: "🔄"
    };
    return /*#__PURE__*/React.createElement("div", {
      style: {
        borderTop: "0.5px solid var(--color-border-tertiary)"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        padding: "8px 16px 4px",
        fontSize: 11,
        fontWeight: 600,
        color: "var(--color-text-tertiary)",
        textTransform: "uppercase",
        letterSpacing: "0.05em"
      }
    }, "No compraron (", noComp.length, ")"), noComp.map((n, i) => {
      const p = (clientes || []).find(x => x.id === n.clienteId) || {};
      const info = lbl(n.motivo);
      const dir = direccionCliente(p);
      // Si "No quiere" vino con envases (ver registrarNoQuiereConEnvases en
      // 14-app.js), queda un registro en "ventas" solo para eso — mostrarlo
      // acá también, al lado de "No quiso", que es donde el usuario lo
      // busca primero (antes solo se veía en "Detalle de ventas del día").
      const ventaEnvNV = ventas.find(v => v.clienteId === n.clienteId && v._esAjuste && ((v.envPrest || []).length || (v.envDev || []).length));
      const fmtEnvNV = arr => (arr || []).filter(e => e.prod && Number(e.cant) > 0).map(e => `${e.cant} ${e.prod}`).join(", ");
      const prestStrNV = ventaEnvNV ? fmtEnvNV(ventaEnvNV.envPrest) : "";
      const devStrNV = ventaEnvNV ? fmtEnvNV(ventaEnvNV.envDev) : "";
      return /*#__PURE__*/React.createElement("div", {
        key: "nv" + i,
        style: {
          padding: "7px 16px",
          borderTop: i > 0 ? "0.5px solid var(--color-border-tertiary)" : "none"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          minWidth: 0
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 13,
          color: "var(--color-text-secondary)"
        }
      }, p.nombre || "Cliente"), dir && /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 11,
          color: "var(--color-text-tertiary)"
        }
      }, "📍 ", dir)), /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          color: info.c,
          flexShrink: 0
        }
      }, info.ic, " ", info.t)), (prestStrNV || devStrNV) && /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          marginTop: 4
        }
      }, prestStrNV && /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          color: "#f5b942",
          background: "rgba(245,185,66,0.15)",
          padding: "3px 8px",
          borderRadius: 6,
          width: "fit-content"
        }
      }, "📦 Prestó: ", prestStrNV), devStrNV && /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          color: "#1D9E75",
          background: "rgba(29,158,117,0.15)",
          padding: "3px 8px",
          borderRadius: 6,
          width: "fit-content"
        }
      }, "↩️ Devolvió: ", devStrNV)), /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 6,
          marginTop: 8
        }
      }, p.id && /*#__PURE__*/React.createElement(PieEnvases, {
        c: p,
        ventas: todasLasVentas || [],
        productos: productos,
        onEditar: onEditarCliente,
        onPerdidaCliente: onPerdidaCliente
      }), (onRegistrarNoVisita || onQuitarNoVisita) && /*#__PURE__*/React.createElement("button", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          padding: "5px 12px",
          borderRadius: 20,
          cursor: "pointer",
          background: editandoNVId === n.clienteId ? "var(--color-background-info)" : "var(--color-background-tertiary)",
          color: editandoNVId === n.clienteId ? "var(--color-text-info)" : "var(--color-text-secondary)",
          border: editandoNVId === n.clienteId ? "1px solid var(--color-border-info)" : "0.5px solid var(--color-border-secondary)"
        },
        onClick: () => setEditandoNVId(editandoNVId === n.clienteId ? null : n.clienteId)
      }, "✏️ Editar")), editandoNVId === n.clienteId && /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          marginTop: 8,
          paddingTop: 8,
          borderTop: "0.5px dashed var(--color-border-tertiary)"
        }
      }, /*#__PURE__*/React.createElement("button", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          padding: "5px 12px",
          borderRadius: 20,
          cursor: "pointer",
          background: "var(--color-background-warning)",
          color: "var(--color-text-warning)",
          border: "1px solid var(--color-border-warning)"
        },
        onClick: () => {
          onRegistrarNoVisita && onRegistrarNoVisita(n.clienteId, "noesta");
          setEditandoNVId(null);
        }
      }, "🚪 No estaba"), /*#__PURE__*/React.createElement("button", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          padding: "5px 12px",
          borderRadius: 20,
          cursor: "pointer",
          background: "var(--color-background-danger)",
          color: "var(--color-text-danger)",
          border: "1px solid var(--color-border-danger)"
        },
        onClick: () => {
          onRegistrarNoVisita && onRegistrarNoVisita(n.clienteId, "noquiso");
          setEditandoNVId(null);
        }
      }, "🙅 No quiso"), /*#__PURE__*/React.createElement("button", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          padding: "5px 12px",
          borderRadius: 20,
          cursor: "pointer",
          background: "var(--color-background-tertiary)",
          color: "var(--color-text-secondary)",
          border: "0.5px solid var(--color-border-secondary)"
        },
        onClick: () => {
          onQuitarNoVisita && onQuitarNoVisita(n.clienteId);
          setEditandoNVId(null);
          onCargarVenta && onCargarVenta(n.clienteId);
        }
      }, "🗑️ Quitar marca")));
    }));
  })()));
}
// "Planilla general" — resumen combinado de 2 (o más) planillas de días
// distintos que caen en la MISMA fecha real (ej. reparto de Martes hecho a
// la mañana del Miércoles + reparto propio del Miércoles, pedido de
// Guillermo 2026-12-07). Cada planilla sigue siendo independiente (se
// arman y se cierran por separado, como siempre); esto es sólo una vista
// de lectura que las junta.
function PlanillaGeneral({
  fecha,
  dias,
  ventas,
  clientes,
  onVerPlanilla,
  onVolver
}) {
  const resumenes = (dias || []).map(d => calcResumenDiaPlanilla(d, fecha, ventas, clientes));
  const total = resumenes.reduce((a, r) => ({
    cantEntregas: a.cantEntregas + r.cantEntregas,
    cobEfectivo: a.cobEfectivo + r.cobEfectivo,
    cobTransNeto: a.cobTransNeto + r.cobTransNeto,
    cobFiado: a.cobFiado + r.cobFiado,
    totalCobrado: a.totalCobrado + r.totalCobrado
  }), { cantEntregas: 0, cobEfectivo: 0, cobTransNeto: 0, cobFiado: 0, totalCobrado: 0 });
  const fechaFmt = (() => {
    try {
      return new Date(fecha + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
    } catch {
      return fecha;
    }
  })();
  return /*#__PURE__*/React.createElement("div", { style: s.screen },
    /*#__PURE__*/React.createElement(HeaderApp, { titulo: "📊 Planilla general", onVolver }),
    /*#__PURE__*/React.createElement("div", {
      style: { padding: "12px 14px 0", fontSize: 13, color: "var(--color-text-secondary)", textTransform: "capitalize" }
    }, fechaFmt, " · ", dias.join(" + ")),
    /*#__PURE__*/React.createElement("div", {
      style: { ...s.card, background: "var(--color-background-tertiary)" }
    },
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 6 } }, "Total combinado"),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 26, fontWeight: 600, color: "var(--color-text-primary)" } }, fmt(total.totalCobrado)),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 13, color: "var(--color-text-secondary)", marginTop: 4 } },
        total.cantEntregas, " entregas · Efectivo ", fmt(total.cobEfectivo), " · Transferencia ", fmt(total.cobTransNeto),
        total.cobFiado > 0 && ` · Fiado ${fmt(total.cobFiado)}`
      )
    ),
    resumenes.map(r => /*#__PURE__*/React.createElement("div", {
      key: r.dia,
      style: { ...s.card, display: "flex", justifyContent: "space-between", alignItems: "center" }
    },
      /*#__PURE__*/React.createElement("div", null,
        /*#__PURE__*/React.createElement("div", { style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" } }, r.dia),
        /*#__PURE__*/React.createElement("div", { style: { fontSize: 12.5, color: "var(--color-text-secondary)", marginTop: 2 } },
          r.cantEntregas, " entregas · ", fmt(r.totalCobrado)
        )
      ),
      /*#__PURE__*/React.createElement("button", {
        style: { ...s.btn, cursor: "pointer" },
        onClick: () => onVerPlanilla(r.dia)
      }, "Ver →")
    ))
  );
}

function ResumenOtroDia({
  dia, fecha, grupos, productos, clientes, noVisitas, todasLasVentas,
  onEditarVenta, onEliminarVenta, onEditarCliente, onPerdidaCliente,
  onConfirmarTransfer, onRegistrarNoVisita, onQuitarNoVisita, onCargarVenta,
  onEditarMontoCobro, onEditarMontoVenta, onPasarAEfectivo, onVolver
}) {
  const h = React.createElement;
  const fmtN = n => "$" + Math.round(n || 0).toLocaleString("es-AR");
  const getCosto = nombre => {
    const p = (productos || []).find(x => x.nombre === nombre);
    return p && p.costo ? p.costo : (nombre === "Sifón 1.5L" ? 133.33 : nombre === "Bidón 10L" ? 800 : nombre === "Bidón 20L" ? 1100 : 0);
  };
  const costSifon = getCosto("Sifón 1.5L");
  const costB10 = getCosto("Bidón 10L");
  const costB20 = getCosto("Bidón 20L");
  const calcCajones = sifones => {
    const full = Math.floor(sifones / 6);
    return sifones % 6 >= 4 ? full + 1 : full;
  };
  return h("div", { style: s.screen },
    h(HeaderApp, { titulo: `Planilla · ${dia}`, onVolver }),
    h("div", { style: { padding: "10px 16px 24px" } },
      grupos.map(g => {
        const fG = new Date(g.fechaKey + "T12:00:00");
        const fPropia = new Date(fecha + "T12:00:00");

        // Envases vendidos (de este reparto) + costo de llenado
        const prodsTabla = [
          { id: "soda", nombre: "Sifón 1.5L" },
          { id: "b10", nombre: "Bidón 10L" },
          { id: "b20", nombre: "Bidón 20L" }
        ];
        const envases = { soda: { cant: 0, plata: 0 }, b10: { cant: 0, plata: 0 }, b20: { cant: 0, plata: 0 } };
        g.ventas.forEach(v => (v.detalle || []).forEach(d => {
          const k = d.nombre === "Sifón 1.5L" ? "soda" : d.nombre === "Bidón 10L" ? "b10" : d.nombre === "Bidón 20L" ? "b20" : null;
          if (!k) return;
          envases[k].cant += Number(d.cantidad) || 0;
          envases[k].plata += Number(d.total) || 0;
        }));
        const sodaCajones = calcCajones(envases.soda.cant);
        const llenar = {
          soda: sodaCajones * costSifon * 6,
          b10: envases.b10.cant * costB10,
          b20: envases.b20.cant * costB20
        };
        const totalPlataProd = envases.soda.plata + envases.b10.plata + envases.b20.plata;
        const totalLlenar = llenar.soda + llenar.b10 + llenar.b20;

        // Cobranza de este reparto
        const efectivo = g.ventas.filter(v => v.pago === "contado").reduce((a, v) => {
          const esMixto = (Number(v.montoTrans) || 0) > 0;
          return a + (esMixto ? (Number(v.montoEfec) || 0) : ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0));
        }, 0);
        const transBruto = g.ventas.reduce((a, v) => {
          if (v.pago === "transferencia") return a + ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0);
          if (v.pago === "contado" && (Number(v.montoTrans) || 0) > 0) return a + (Number(v.montoTrans) || 0);
          return a;
        }, 0);
        const transDesc = Math.round(transBruto * 0.025);
        const transNeto = transBruto - transDesc;
        const fiado = g.ventas.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
        const ganancia = efectivo + transNeto - totalLlenar;

        return h(React.Fragment, { key: g.dia + "_" + g.fechaKey },
          // Banner: qué reparto es y cuándo se hizo
          h("div", {
            style: { ...s.card, margin: "0 0 10px", background: "var(--color-background-info)", border: "1px solid var(--color-border-info)" }
          },
            h("div", { style: { fontSize: 13, fontWeight: 700, color: "var(--color-text-info)" } },
              "📦 Reparto ", fPropia.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })),
            h("div", { style: { fontSize: 12, color: "var(--color-text-info)", opacity: 0.85, marginTop: 2 } },
              "hecho el ", fG.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }))
          ),

          // Envases vendidos + costo de llenado (mismo formato que "Al salir a repartir")
          h("div", {
            style: { background: "var(--color-background-secondary)", borderRadius: 10, overflow: "hidden", marginBottom: 10, border: "1.5px solid #5daaff" }
          },
            h("div", {
              style: { display: "grid", gridTemplateColumns: "1.6fr 0.9fr 1fr 1.1fr", gap: 4, padding: "6px 10px", borderBottom: "0.5px solid var(--color-border-tertiary)" }
            }, ["Producto", "Vendido", "Plata", "Llenar"].map(hd => h("div", {
              key: hd,
              style: { fontSize: 11, color: "var(--color-text-secondary)", fontWeight: 500, textAlign: hd === "Producto" ? "left" : "right" }
            }, hd))),
            prodsTabla.map(p => h("div", {
              key: p.id,
              style: { display: "grid", gridTemplateColumns: "1.6fr 0.9fr 1fr 1.1fr", gap: 4, padding: "6px 10px", borderBottom: "0.5px solid var(--color-border-tertiary)", alignItems: "center" }
            },
              h("div", null,
                h("div", { style: { fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)" } }, p.nombre),
                p.id === "soda" && sodaCajones > 0 && h("div", { style: { fontSize: 10, color: "#f5b942" } }, sodaCajones, " caj.")
              ),
              h("div", { style: { textAlign: "right", fontSize: 13, color: "var(--color-text-secondary)" } }, envases[p.id].cant || "—"),
              h("div", { style: { textAlign: "right", fontSize: 13, color: "var(--color-text-primary)" } }, envases[p.id].plata ? fmtN(envases[p.id].plata) : "—"),
              h("div", { style: { textAlign: "right", fontSize: 13, color: "var(--color-text-danger)" } }, llenar[p.id] ? fmtN(llenar[p.id]) : "—")
            )),
            h("div", {
              style: { display: "grid", gridTemplateColumns: "1.6fr 0.9fr 1fr 1.1fr", gap: 4, padding: "8px 10px", background: "var(--color-background-tertiary)" }
            },
              h("div", { style: { fontSize: 12, color: "var(--color-text-secondary)", fontWeight: 500 } }, "Totales"),
              h("div", null),
              h("div", { style: { textAlign: "right", fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)" } }, fmtN(totalPlataProd)),
              h("div", { style: { textAlign: "right", fontSize: 13, fontWeight: 800, color: "#ff8a8a" } }, fmtN(totalLlenar))
            )
          ),

          // Efectivo en mano
          h("div", { style: { ...s.card, margin: "0 0 10px", background: "var(--color-background-success)" } },
            h("div", { style: { fontSize: 10.5, fontWeight: 700, color: "var(--color-text-success)", marginBottom: 6, textTransform: "uppercase" } }, "Efectivo cobrado (contado)"),
            h("div", { style: { fontSize: 22, fontWeight: 800, color: "var(--color-text-success)" } }, fmtN(efectivo))
          ),

          // Transferencias -- mismo desplegable que la planilla comun y
          // corriente, para poder confirmar/editar/pasar a efectivo igual que ahi.
          (() => {
            const transDelDia = g.ventas.filter(v => v.pago === "transferencia" || (v._esMixtoTrans));
            if (!transDelDia.length) return null;
            const ventasPendTrans = g.ventas.filter(v => (v.pago === "transferencia" || (v.pago === "mixto" && Number(v.montoTrans) > 0)) && !v.transConfirmada);
            return h(DetalleTransferencias, {
              ventas: transDelDia,
              ventasPendTrans,
              clientes,
              onConfirmarTransfer,
              onEditarMontoCobro,
              onEditarMontoVenta,
              onPasarAEfectivo
            });
          })(),

          // Fiado
          fiado > 0 && h("div", {
            style: { ...s.card, margin: "0 0 10px", padding: "14px 16px", background: "rgba(240,150,150,0.10)", borderLeft: "3px solid #e49a9a" }
          },
            h("div", { style: { fontSize: 12, fontWeight: 500, color: "#e49a9a", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.05em" } }, "Fiado pendiente"),
            h("div", { style: { fontSize: 16, fontWeight: 500, color: "var(--color-text-warning)" } }, fmtN(fiado))
          ),

          // Ganancia
          h("div", {
            style: { ...s.card, margin: "0 0 16px", padding: "14px 16px", background: "rgba(198,204,211,0.10)", borderLeft: "3px solid #c6ccd3" }
          },
            h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
              h("div", null,
                h("div", { style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" } }, "Ganancia de este reparto"),
                h("div", { style: { fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 2 } }, "Efectivo + transferencias netas − llenado")
              ),
              h("span", { style: { fontSize: 20, fontWeight: 500, color: ganancia >= 0 ? "var(--color-text-success)" : "var(--color-text-danger)" } }, fmtN(ganancia))
            )
          ),

          g.ventas.length > 0 && h(DetalleVentasDia, {
            ventas: g.ventas,
            clientes,
            noVisitas,
            dia: g.dia,
            fecha: g.fechaKey,
            productos,
            todasLasVentas,
            onEditarVenta,
            onEliminarVenta,
            onEditarCliente,
            onPerdidaCliente,
            onConfirmarTransfer,
            onRegistrarNoVisita,
            onQuitarNoVisita,
            onCargarVenta,
            onEditarMontoCobro,
            onEditarMontoVenta
          })
        );
      })
    )
  );
}

function PlanillaDelDia({
  dia,
  fecha,
  ventas,
  todasLasVentas,
  dispMovs,
  clientes,
  planilla,
  planillasPorDiaFecha,
  productos,
  stock,
  setStock,
  syncData,
  onGuardar,
  onVolver,
  autoCierre,
  onAutoGuardar,
  noVisitas,
  cargasDia,
  setCargasDia,
  onEditarVenta,
  onEliminarVenta,
  onEditarCliente,
  onPerdidaCliente,
  onPerdida,
  onConfirmarTransfer,
  onEditarMontoCobro,
  onEditarMontoVenta,
  onPasarAEfectivo,
  onEditarCarga,
  onCargarVenta,
  onRegistrarNoVisita,
  onQuitarNoVisita,
  perdidas,
  movStock,
  promociones,
  ecToken,
  costosVehiculo,
  casaUbicacion,
  creditosSoderia,
  registrarCreditoSoderia,
  aplicarCreditoSoderia,
  revertirCreditoSoderia
}) {
  // Separar ventas del día propio vs ventas de clientes de otro día
  const clientesDia = new Set((clientes || []).filter(c => c.dia === dia).map(c => c.id));
  const ventasPropias = ventas.filter(v => clientesDia.has(v.clienteId) && v.fechaKey === fecha && !v._esMixtoTrans);
  // Pedido de Guillermo (2026-12-09, corregido 2026-12-11): sumar al total
  // de este día lo cobrado a un cliente de OTRO día (pedido 22/10/2026)
  // tiene sentido para el caso que lo motivó -- clientes sueltos que
  // quedaron pendientes y se atienden de paso -- pero NO cuando ese otro
  // día se trabajó como ruta propia, separada (con SU PROPIA planilla
  // iniciada ese mismo día): eso tiene que verse solo ahí, nunca mezclado
  // acá. Antes se usaba una cantidad fija (más de 3 clientes = "ruta
  // completa"), pero eso fue mal: caso real 11/12/2026, Guillermo atendió
  // de paso 6 clientes sueltos de Miércoles en su ruta de Viernes (ninguno
  // con planilla propia de Miércoles iniciada esa fecha) y quedaron
  // afuera del total por error -- la cantidad de clientes no sirve como
  // indicador. Lo que importa es si ESE otro día tiene su propia planilla
  // iniciada en esta misma fecha (si se hizo su ruta completa, por
  // separado): ahí sí se excluye porque ya se ve en su propia planilla.
  const ventasExtraDiaSinFiltrar = ventas.filter(v => !clientesDia.has(v.clienteId) && v.fechaKey === fecha && !v._esMixtoTrans);
  const clientesPorIdExtra = new Map((clientes || []).map(c => [c.id, c]));
  const diasConPlanillaPropiaIniciada = new Set(
    [...new Set(ventasExtraDiaSinFiltrar.map(v => {
      const cExtra = clientesPorIdExtra.get(v.clienteId);
      return cExtra ? cExtra.dia : "(sin día)";
    }))].filter(dOtro => !!(planillasPorDiaFecha || {})[`${dOtro}_${fecha}`]?.iniciado)
  );
  const ventasExtraDia = ventasExtraDiaSinFiltrar.filter(v => {
    const cExtra = clientesPorIdExtra.get(v.clienteId);
    const diaDelCliente = cExtra ? cExtra.dia : "(sin día)";
    return !diasConPlanillaPropiaIniciada.has(diaDelCliente);
  });

  // ── Pedido de Guillermo (19/11/2026, "terminalo completo"): el cierre del
  //    día usaba 3 claves cortas fijas (soda/b10/b20) sin relación con las
  //    de stock, y dejaba afuera cualquier producto nuevo. Ahora se arma
  //    solo, a partir de los productos reales marcados para ir al camión
  //    (ver productosDeCarga/claveCargaDeProducto en 03-utils.js) — los 3
  //    de siempre quedan con sus claves de toda la vida, cualquier producto
  //    nuevo entra con su propia clave de stock (ya única).
  const productosCarga = productosDeCarga(productos);
  const clavesCarga = productosCarga.map(claveCargaDeProducto);
  const dispProd = (productos || []).find(p => p.esDispenser);
  const dispNombre = dispProd ? dispProd.nombre : "Dispenser";
  const ceroCarga = () => Object.fromEntries(clavesCarga.map(k => [k, 0]));
  const ceroCargaSk = () => Object.fromEntries(productosCarga.map(p => [claveStockDeProducto(p), 0]));
  const nombreAPk = Object.fromEntries(productosCarga.map(p => [p.nombre, claveCargaDeProducto(p)]));
  const PROD_A_PK_ENV = { ...nombreAPk, [dispNombre]: "disp" };
  // Lista con la MISMA forma que PRODUCTOS_CONFIG (id/nombre/costoUnit) pero
  // armada desde los productos reales -- así la tabla de carga del cierre
  // ("Producto/Llenos/Vacíos/Plata/Llenar") muestra cualquier producto nuevo,
  // no solo los 3 de siempre.
  const prodsCargaUI = productosCarga.map(p => ({ id: claveCargaDeProducto(p), nombre: p.nombre, costoUnit: p.costo || 0 }));
  // Etiquetas cortas para las tarjetas de "Movimiento de la sodería" /
  // "Movimiento de envases de hoy" -- antes 2 copias hardcodeadas a los 3
  // de siempre (+ dispenser en una de ellas), ahora UNA sola fuente.
  const labelCorto = p => (p && p.nombre || "").replace(" 1.5L", "");
  const movSoderia = productosCarga.map(p => [labelCorto(p), claveCargaDeProducto(p)]);
  const movLabels = [...movSoderia, [labelCorto(dispProd) || dispNombre, "disp"]];
  const PROD_LBL = { ...Object.fromEntries(movSoderia.map(([lbl, pk]) => [pk, lbl])), disp: labelCorto(dispProd) || dispNombre };
  // Auto-calcular desde ventas del dia
  const CAJON_SODA = 6;
  const getProdCosto = nombre => {
    const p = (productos || []).find(x => x.nombre === nombre);
    return p ? p.costo || 0 : 0;
  };
  const costSifon = getProdCosto("Sifón 1.5L") || 133.33;
  const costB10 = getProdCosto("Bidón 10L") || 800;
  const costB20 = getProdCosto("Bidón 20L") || 1100;
  const COSTO_CAJON_SODA = costSifon * CAJON_SODA;
  const prodKey = nombreAPk;
  // BUG RAÍZ 2026-10-17 (reportado por el usuario: "esta planilla está
  // agregando ventas y plata a las listas de los días"): antes esto incluía
  // ventasExtraDia (ventas de clientes de OTRO día que cayeron en esta misma
  // fecha calendario) en TODOS los cálculos de plata y envases de este día
  // — cobEfectivo, cobFiado, cobTransBruto, ganancia, el botón
  // "Autocompletar desde ventas", "Guardar planilla" y el envío a Emma
  // Control. Si esta pantalla no era la dueña real de esa fecha (ej. una
  // planilla con el día pisado por el bug de diaActual ya arreglado más
  // arriba), terminaba guardando y hasta cerrando el día con la plata de
  // OTRO día — duplicándola en cualquier resumen que sume todas las
  // planillas, y hasta duplicando el movimiento de stock del cierre.
  // Las ventas de otros días siguen mostrándose aparte (más abajo, tarjeta
  // "Ventas de otros días"), pero ya NUNCA se suman a la plata/stock de
  // ESTE día.
  const todasVentasDia = ventasPropias;
  const totalesPorProd = Object.fromEntries(clavesCarga.map(pk => [
    pk,
    pk === "soda" ? { vacios: 0, plata: 0, llenar: 0, cajones: 0 } : { vacios: 0, plata: 0, llenar: 0 }
  ]));
  todasVentasDia.forEach(v => {
    v.detalle.forEach(d => {
      const k = prodKey[d.nombre];
      if (!k) return;
      totalesPorProd[k].vacios += d.cantidad;
      totalesPorProd[k].plata += d.total;
    });
  });
  // Pedido del usuario (2026-10-23, caso real: 2 Bidones 20L vendidos hoy a
  // un cliente del Martes no aparecían acá): "Vacíos"/"Llenar" son
  // cantidades FÍSICAS de envases (cuántos volvieron hoy, cuánto cuesta
  // llenarlos) — a diferencia de "Plata" (dinero, que se mantiene puro de
  // ESTE día por el fix de duplicación del 2026-10-17, ver nota arriba), un
  // envase vendido hoy a un cliente de OTRO día hay que lavarlo y llenarlo
  // igual que cualquier otro — el gasto de llenado es real. Se suma acá
  // aparte (solo vacíos, nunca plata) para no tocar esa pureza del dinero.
  ventasExtraDia.forEach(v => {
    v.detalle.forEach(d => {
      const k = prodKey[d.nombre];
      if (!k) return;
      totalesPorProd[k].vacios += d.cantidad;
    });
  });
  // Cajones: resto ≤ 3 no suma, resto ≥ 4 suma un cajón más
  const calcCajones = sifones => {
    const full = Math.floor(sifones / CAJON_SODA);
    return sifones % CAJON_SODA >= 4 ? full + 1 : full;
  };
  const sodaCajones = calcCajones(totalesPorProd.soda.vacios);
  totalesPorProd.soda.cajones = sodaCajones;
  totalesPorProd.soda.llenar = sodaCajones * COSTO_CAJON_SODA;
  productosCarga.forEach(p => {
    const pk = claveCargaDeProducto(p);
    if (pk === "soda") return; // la soda ya se calculó arriba, por cajón
    totalesPorProd[pk].llenar = totalesPorProd[pk].vacios * (p.costo || 0);
  });
  // Peso desde la CARGA INICIAL del día (lo que salió en el camión — dato de la planilla)
  const sifonesCargados = Number(planilla?.productos?.soda?.llenos || 0);
  const b10Cargados = Number(planilla?.productos?.b10?.llenos || 0);
  const b20Cargados = Number(planilla?.productos?.b20?.llenos || 0);
  const cajonesCargados = calcCajones(sifonesCargados);
  // Pedido de Guillermo (19/11/2026): el peso/bultos es solo un detalle
  // informativo de cuánto lleva el camión -- "se puede calcular a ojo,
  // pero está bueno que la app lo muestre". Para sifón/10L/20L el peso por
  // unidad ya está calibrado a mano (13/10/20 kg); un producto NUEVO suma
  // su propio peso SOLO si Guillermo lo cargó al crearlo (campo opcional
  // "peso" del producto, kg por unidad) -- si no lo puso, no inventa un
  // número, simplemente no suma nada (como pasaba antes de que existiera).
  const otrosProdsPeso = productosCarga.filter(p => !["soda", "b10", "b20"].includes(claveCargaDeProducto(p)));
  const pesoExtra = otrosProdsPeso.reduce((acc, p) => acc + Number(planilla?.productos?.[claveCargaDeProducto(p)]?.llenos || 0) * (Number(p.peso) || 0), 0);
  const bultosExtra = otrosProdsPeso.reduce((acc, p) => acc + Number(planilla?.productos?.[claveCargaDeProducto(p)]?.llenos || 0), 0);
  const pesoAuto = cajonesCargados * 13 + b10Cargados * 10 + b20Cargados * 20 + pesoExtra;
  // Bultos = cajones vendidos + bidones vendidos (con la misma regla de cajones) + productos nuevos cargados
  const bultosAuto = cajonesCargados + b10Cargados + b20Cargados + bultosExtra;
  const totalVentaPlata = Object.values(totalesPorProd).reduce((a, p) => a + p.plata, 0);
  // Pedido de Guillermo (20/11/2026): totalVentaLlenar pasa a ser el NETO
  // (ya descontado el crédito sodería aplicado hoy, si corresponde) -- se
  // redefine mas abajo, despues de calcular totalCreditoAplicadoHoy, para
  // que ganancia/efectivo en mano usen siempre el neto sin tocar esas
  // lineas. El bruto (sin descuento) queda en totalVentaLlenarBruto, que es
  // lo que se sigue mostrando en la fila "Totales" de Envases cargados.
  const totalVentaLlenarBruto = Object.values(totalesPorProd).reduce((a, p) => a + p.llenar, 0);
  // Totales ventas de otros días
  // v.pagadoNum || v.neto || 0 trataba un pago totalmente cubierto con saldo
  // a favor (pagadoNum === 0, un valor real y válido) igual que un pagadoNum
  // faltante (undefined, dato viejo) — "0 || neto" cae a neto por el 0 ser
  // falsy en JS, contando como cobrado algo que en realidad se pagó con
  // crédito. Ahora solo se usa neto como respaldo cuando pagadoNum no existe.
  const extraEfectivo = ventasExtraDia.filter(v => v.pago === "contado").reduce((a, v) => a + ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0), 0);
  const extraTrans = ventasExtraDia.filter(v => v.pago === "transferencia").reduce((a, v) => a + ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0), 0);
  const extraFiado = ventasExtraDia.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
  const extraTotal = extraEfectivo + extraTrans + extraFiado;
  // Cobranza — todas las ventas del día (propias + otros días)
  // Para pago mixto: la venta principal (pago="contado") tiene montoEfec y montoTrans guardados
  // cobEfectivo debe contar solo la parte efectivo del mixto, no el total
  const cobEfectivo = todasVentasDia.filter(v => v.pago === "contado").reduce((a, v) => {
    const esMixto = (Number(v.montoTrans) || 0) > 0;
    return a + (esMixto ? Number(v.montoEfec) || 0 : (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0);
  }, 0);
  // cobTransBruto: transferencias puras + parte transferencia de pagos mixtos
  const cobTransBruto = todasVentasDia.reduce((a, v) => {
    if (v.pago === "transferencia") return a + ((v.pagadoNum != null ? v.pagadoNum : v.neto) || 0);
    if (v.pago === "contado" && (Number(v.montoTrans) || 0) > 0) return a + (Number(v.montoTrans) || 0);
    return a;
  }, 0);
  // Plata del día que se cubrió con saldo a favor (crédito generado en una
  // planilla anterior) — no es efectivo ni transferencia nueva, así que no
  // suma a "Total cobrado", pero se muestra aparte para que quede claro
  // adónde fue esa parte de la venta.
  const cobSaldoUsado = todasVentasDia.filter(v => v.pago === "contado" || v.pago === "transferencia").reduce((a, v) => a + (Number(v.saldoAplicado) || 0), 0);
  const cobTransDesc = Math.round(cobTransBruto * 0.025);
  const cobTransNeto = cobTransBruto - cobTransDesc;
  // Pedido del usuario (2026-10-22): los totales que se VEN en pantalla
  // (Total cobrado, Efectivo en mano, Transferencias) tienen que sumar
  // también lo cobrado hoy a un cliente de OTRO día (ventasExtraDia) — ya
  // no se queda afuera en silencio, con una línea aparte que avisa cuánto
  // de ese total es "de otro día". Lo que NO cambia son
  // efectivo/cobEfectivo/cobTransBruto/cobTransNeto "puros" (sin extra):
  // esos siguen siendo solo de este día, porque se usan para guardar la
  // planilla, el costo de llenado de envases y la ganancia neta, que son
  // cálculos propios de la ruta de hoy.
  const extraTransDesc = Math.round(extraTrans * 0.025);
  const extraTransNeto = extraTrans - extraTransDesc;
  const cobEfectivoConExtra = cobEfectivo + extraEfectivo;
  const cobTransBrutoConExtra = cobTransBruto + extraTrans;
  const cobTransNetoConExtra = cobTransNeto + extraTransNeto;
  // Cantidad de cobros por transferencia — "de hoy" vs "de otro día" (clientes
  // fuera de clientesDia), para mostrar el desglose arriba en la tarjeta de
  // Transferencias. Mismo criterio que mixtoTransDia/mixtoTransExtraDia más
  // abajo (DetalleTransferencias), pero contando acá para el resumen.
  const mixtoTransDiaCount = ventas.filter(v => v._esMixtoTrans && v.fechaKey === fecha && clientesDia.has(v.clienteId)).length;
  const mixtoTransExtraDiaCount = ventas.filter(v => v._esMixtoTrans && v.fechaKey === fecha && !clientesDia.has(v.clienteId)).length;
  const transHoyCount = todasVentasDia.filter(v => v.pago === "transferencia").length + mixtoTransDiaCount;
  const transOtroDiaCount = ventasExtraDia.filter(v => v.pago === "transferencia").length + mixtoTransExtraDiaCount;
  const ventasPendTrans = ventas.filter(v => (v.pago === "transferencia" || v.pago === "mixto" && Number(v.montoTrans) > 0) && !v.transConfirmada);
  const cobFiado = todasVentasDia.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
  const cobSaldosEfec = todasVentasDia.filter(v => v.pago === "contado").reduce((a, v) => {
    const extra = (v.pagadoNum || 0) - (v.neto || 0);
    return a + (extra > 0 ? extra : 0);
  }, 0);
  const cobSaldosTrans = todasVentasDia.filter(v => v.pago === "transferencia").reduce((a, v) => {
    const extra = (v.pagadoNum || 0) - (v.neto || 0);
    return a + (extra > 0 ? extra : 0);
  }, 0);
  const cobSaldos = cobSaldosEfec + cobSaldosTrans;
  const fiadoNeto = cobFiado - cobSaldos;
  const [datos, setDatos] = useState(() => ({
    ...planilla,
    peso: planilla.peso || (pesoAuto > 0 ? String(pesoAuto) : ""),
    bultos: planilla.bultos || (bultosAuto > 0 ? String(bultosAuto) : ""),
    efectivo: planilla.efectivo || (cobEfectivo > 0 ? String(Math.round(cobEfectivo)) : ""),
    fiado: planilla.fiado || (cobFiado > 0 ? String(Math.round(cobFiado)) : ""),
    retenciones: planilla.retenciones || (cobTransDesc > 0 ? String(cobTransDesc) : "")
  }));
  const set = (k, v) => setDatos(d => ({
    ...d,
    [k]: v
  }));
  const cierreKey = `cierre_${dia}_${fecha}`;
  // Si ya se confirmó el cierre alguna vez para este día (localStorage se
  // marca de inmediato en confirmarCierre, antes incluso de que la planilla
  // sincronizada vuelva a bajar como prop), no hay que volver a pedir la
  // verificación de envases.
  const yaCerrado = !!planilla._diaCerrado || !!localStorage.getItem(cierreKey);
  const [mostrarCierre, setMostrarCierre] = useState(() => autoCierre && !(planilla._diaCerrado || localStorage.getItem(cierreKey)));
  const [enviandoCierre, setEnviandoCierre] = useState(false);
  const [realesLlenos, setRealesLlenos] = useState({
    soda: "",
    b10: "",
    b20: ""
  });
  const [realesVacios, setRealesVacios] = useState({
    soda: "",
    b10: "",
    b20: ""
  });
  const [realesParaLlenar, setRealesParaLlenar] = useState({
    soda: "",
    b10: "",
    b20: ""
  });
  const [realesVendido, setRealesVendido] = useState({
    soda: "",
    b10: "",
    b20: ""
  });
  const [realesPrestado, setRealesPrestado] = useState({
    soda: "",
    b10: "",
    b20: ""
  });
  const [realesDevuelto, setRealesDevuelto] = useState({
    soda: "",
    b10: "",
    b20: ""
  });
  // Cartel de confirmación antes de mover algo del/al Depósito — pedido del
  // usuario: la app tiene que avisar y preguntar, no mover en silencio.
  const [mostrarConfirmDeposito, setMostrarConfirmDeposito] = useState(false);
  // Detalle por cliente en "Movimiento de envases de hoy" — pedido del
  // usuario: "que se vea quien fue el que devolvio y a quien se le
  // presto", desplegable y arranca cerrado para no alargar la planilla.
  const [mostrarDetalleClientesEnv, setMostrarDetalleClientesEnv] = useState(false);
  // 2026-12-22: pedido de Guillermo — la tarjeta "Movimiento de envases de
  // hoy" (al pie de la planilla) también desplegable entera, aparte del
  // desplegable de "Detalle por cliente" que ya tiene adentro.
  const [mostrarMovEnv, setMostrarMovEnv] = useState(false);
  // "Ventas de otros días" — pedido del usuario 2026-10-17: que sea
  // desplegable (arranca cerrado) para no mostrar de entrada las ventas
  // de otro día que solo sirven para reconciliar caja.
  const [mostrarExtraDia, setMostrarExtraDia] = useState(false);
  // Pedido del usuario (2026-11-03): desplegable "Promociones" en el
  // Resumen del día, debajo de "Ganancia neta del día" — arranca cerrado,
  // mismo criterio que el resto de los desplegables de esta pantalla.
  const [mostrarPromociones, setMostrarPromociones] = useState(false);
  // Pedido del usuario (2026-10-22): la tabla "Movimiento de envases de
  // hoy" se calcula sola a partir de ventas/movStock/perdidas, pero ese
  // cálculo puede terminar registrando algo que no es (ver bug reportado
  // con clientes de Jueves). Por eso cada celda se puede tocar y corregir
  // a mano — la corrección se guarda en la propia planilla
  // (datos.envMovOverride) y sólo cambia lo que se MUESTRA ese día; no
  // vuelve a tocar stock de sodería/depósito ni el prestado/fijo real del
  // cliente, que ya quedaron aplicados cuando pasó el movimiento real.
  const [editandoCeldaEnv, setEditandoCeldaEnv] = useState(null);
  // Pedido del usuario (2026-10-22): "Agregar cliente" en el Detalle por
  // cliente tiene que buscar en la lista real de clientes de la app (no
  // texto libre, para no desalinearse del nombre real del cliente).
  const [agregarClienteUI, setAgregarClienteUI] = useState(null);
  // Pedido del usuario (27/11/2026): poder anotar un envase roto/perdido
  // (se cayo, se rompio durante el reparto, etc) directo desde aca, sin
  // tener que entrar al perfil de un cliente -- usa el mismo registro real
  // de perdidas (onPerdida/registrarPerdida) pero con clienteNombre null.
  const [agregarPerdidaUI, setAgregarPerdidaUI] = useState(null);
  // 25/11/2026: Guillermo marcó que el "+" de prestado/devuelto en el
  // Detalle por cliente abría un prompt de texto vacío, sin ningún
  // desplegable de productos — "tendría que aparecer un desplegable con
  // las cantidades para que yo directamente lo agregue, no para que lo
  // tenga que escribir". Este estado reemplaza ese prompt por un mini
  // selector inline (producto + cantidad) que arma el mismo formato de
  // texto ("2 Bidón 10L") que ya entendía parseTextoEnv, así no hay que
  // tocar el resto del parseo/acumulado.
  const [agregandoEnv, setAgregandoEnv] = useState(null); // {nombre, tipo, prod, cant} o null
  const envOverride = datos.envMovOverride || {};
  const envVal = (pk, campo, calc) => {
    const ov = envOverride[pk];
    return ov && ov[campo] !== undefined ? ov[campo] : calc;
  };
  const guardarOverrideEnv = (pk, campo, valorStr) => {
    const limpio = (valorStr || "").trim();
    const val = limpio === "" ? undefined : Math.max(0, Math.round(Number(limpio) || 0));
    const nuevo = { ...envOverride };
    const porPk = { ...(nuevo[pk] || {}) };
    if (val === undefined) delete porPk[campo];else porPk[campo] = val;
    if (Object.keys(porPk).length) nuevo[pk] = porPk;else delete nuevo[pk];
    const d2 = { ...datos, envMovOverride: nuevo };
    setDatos(d2);
    onAutoGuardar && onAutoGuardar(d2);
  };
  const COLOR_ENV = {
    prestado: "var(--color-text-warning)",
    devuelto: "var(--color-text-success)",
    rotos: "#ff6b6b",
    fugados: "#e8936a",
    clienteNuevo: "#5daaff",
    fijoNuevo: "#7ab8ff"
  };
  const celdaEnv = (pk, campo, valor) => {
    const key = `${pk}_${campo}`;
    if (editandoCeldaEnv === key) {
      return /*#__PURE__*/React.createElement("input", {
        key,
        autoFocus: true,
        type: "number",
        inputMode: "numeric",
        defaultValue: valor || "",
        onBlur: e => {
          guardarOverrideEnv(pk, campo, e.target.value);
          setEditandoCeldaEnv(null);
        },
        onKeyDown: e => {
          if (e.key === "Enter") e.target.blur();
        },
        style: { width: 28, textAlign: "center", fontSize: 12, background: "var(--color-background-tertiary)", border: "1px solid var(--color-border-info)", borderRadius: 6, color: "var(--color-text-primary)", padding: "2px 0" }
      });
    }
    return /*#__PURE__*/React.createElement("span", {
      key,
      onClick: () => setEditandoCeldaEnv(key),
      style: { textAlign: "center", fontSize: 12, color: valor ? COLOR_ENV[campo] : "var(--color-text-tertiary)", cursor: "pointer" }
    }, valor || "—");
  };
  // Pedido del usuario (2026-10-22): el "Detalle por cliente" de la misma
  // tarjeta también se puede corregir a mano — borrar una etiqueta que no
  // corresponde (ej. un "(fijo)" duplicado, como pasó con Leiva/Soria),
  // corregir la cantidad de una, o agregar una que faltó. Igual que la
  // tabla de arriba: la corrección queda guardada en esta planilla
  // (datos.detalleClienteOverride) y no vuelve a tocar stock ni el
  // prestado real del cliente — esa parte ya se corrige desde "♻️ Envases"
  // en el perfil del cliente.
  const detalleOverride = datos.detalleClienteOverride || {};
  const guardarDetalleCliente = (nombre, tipo, lista) => {
    const nuevo = { ...(datos.detalleClienteOverride || {}) };
    const porNombre = { ...(nuevo[nombre] || {}) };
    porNombre[tipo] = lista;
    nuevo[nombre] = porNombre;
    const d2 = { ...datos, detalleClienteOverride: nuevo };
    setDatos(d2);
    onAutoGuardar && onAutoGuardar(d2);
  };
  const COLOR_TIPO_ENV = { prestado: "#f5b942", devuelto: "#1D9E75" };
  const chipsListaEnv = (nombre, tipo, lista) => {
    const chips = (lista || []).map((texto, i) => /*#__PURE__*/React.createElement("span", {
      key: `${tipo}-${i}`,
      style: { fontSize: 10.5, fontWeight: 600, color: COLOR_TIPO_ENV[tipo], background: "rgba(255,255,255,0.08)", padding: "2px 5px 2px 7px", borderRadius: 6, display: "inline-flex", alignItems: "center", gap: 5 }
    }, /*#__PURE__*/React.createElement("span", {
      onClick: () => {
        const actual = window.prompt("Corregir (dejalo vacío para borrar):", texto);
        if (actual === null) return;
        const t = actual.trim();
        const nueva = [...lista];
        if (t) nueva[i] = t;else nueva.splice(i, 1);
        guardarDetalleCliente(nombre, tipo, nueva);
      },
      style: { cursor: "pointer" }
    }, texto), /*#__PURE__*/React.createElement("span", {
      onClick: () => guardarDetalleCliente(nombre, tipo, lista.filter((_, j) => j !== i)),
      style: { cursor: "pointer", color: "#ff6b6b", fontWeight: 800, fontSize: 11 }
    }, "✕")));
    const keyAdd = `${nombre}__${tipo}`;
    const opcionesProd = [...productosCarga.map(p => p.nombre), dispNombre];
    if (agregandoEnv && agregandoEnv.nombre === nombre && agregandoEnv.tipo === tipo) {
      chips.push(/*#__PURE__*/React.createElement("span", {
        key: `${tipo}-picker`,
        style: { display: "inline-flex", gap: 4, alignItems: "center" }
      }, /*#__PURE__*/React.createElement("select", {
        autoFocus: true,
        value: agregandoEnv.prod,
        onChange: e => setAgregandoEnv(u => ({ ...u, prod: e.target.value })),
        style: { fontSize: 10.5, padding: "2px 3px", borderRadius: 6, background: "var(--color-background-tertiary)", color: "var(--color-text-primary)", border: "0.5px solid var(--color-border-secondary)" }
      }, /*#__PURE__*/React.createElement("option", { value: "" }, "— Producto —"), opcionesProd.map(n => /*#__PURE__*/React.createElement("option", { key: n, value: n }, n))), /*#__PURE__*/React.createElement("input", {
        type: "number",
        inputMode: "numeric",
        placeholder: "Cant",
        value: agregandoEnv.cant,
        onChange: e => setAgregandoEnv(u => ({ ...u, cant: e.target.value })),
        style: { width: 38, fontSize: 10.5, padding: "2px 3px", borderRadius: 6, background: "var(--color-background-tertiary)", color: "var(--color-text-primary)", border: "0.5px solid var(--color-border-secondary)" }
      }), /*#__PURE__*/React.createElement("span", {
        onClick: () => {
          const cantNum = Math.round(Number(agregandoEnv.cant) || 0);
          if (!agregandoEnv.prod || cantNum <= 0) return;
          guardarDetalleCliente(nombre, tipo, [...(lista || []), `${cantNum} ${agregandoEnv.prod}`]);
          setAgregandoEnv(null);
        },
        style: { cursor: "pointer", color: "var(--color-text-success)", fontWeight: 800, fontSize: 13 }
      }, "✓"), /*#__PURE__*/React.createElement("span", {
        onClick: () => setAgregandoEnv(null),
        style: { cursor: "pointer", color: "#ff6b6b", fontWeight: 800, fontSize: 11 }
      }, "✕")));
    } else {
      chips.push(/*#__PURE__*/React.createElement("span", {
        key: `${tipo}-add`,
        onClick: () => setAgregandoEnv({ nombre, tipo, prod: "", cant: "" }),
        style: { fontSize: 10.5, fontWeight: 700, color: "var(--color-text-tertiary)", border: "1px dashed var(--color-border-tertiary)", padding: "2px 7px", borderRadius: 6, cursor: "pointer" }
      }, "+ ", tipo === "prestado" ? "prestado" : "devuelto"));
    }
    return chips;
  };
  const movForCliente = (porClienteEnv, nombre) => {
    const calc = porClienteEnv[nombre] || { prestado: [], devuelto: [] };
    const ov = detalleOverride[nombre];
    return {
      prestado: ov && ov.prestado ? ov.prestado : calc.prestado,
      devuelto: ov && ov.devuelto ? ov.devuelto : calc.devuelto
    };
  };
  // Pedido del usuario (2026-10-23): corregir en "Detalle por cliente"
  // (borrar/corregir/agregar un badge) tiene que actualizar también el
  // número de la tabla "Movimiento de envases de hoy" de arriba — antes
  // eran dos capas independientes (la tabla se calculaba directo de
  // ventas/movStock, sin mirar las correcciones por cliente), y corregir
  // abajo no cambiaba nada arriba. Esto NO toca prestadosDia/devueltosDia
  // (los reales, que siguen alimentando vaciosRec/calcularMovimientoDeposito
  // para el movimiento de stock al cerrar) — es solo para lo que se
  // MUESTRA en la tabla: se suma lo mismo que ya se ve en "Detalle por
  // cliente" (con sus correcciones aplicadas), parseando el texto de cada
  // badge ("2 Sifón 1.5L", "1 Bidón 10L (fijo)", "2 Sifón 1.5L, 1 Bidón 10L
  // (baja de cliente)") para saber cuánto es de cada producto.
  const parseTextoEnv = texto => {
    const sinAnotacion = (texto || "").replace(/\s*\([^)]*\)\s*$/, "");
    const partes = {};
    sinAnotacion.split(",").forEach(parte => {
      const m = parte.trim().match(/^(\d+)\s+(.+)$/);
      if (!m) return;
      const cant = Number(m[1]) || 0;
      if (!cant) return;
      const prodTexto = m[2].trim();
      const sinAcentos = prodTexto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      let pk = PROD_A_PK_ENV[prodTexto] || null;
      if (!pk) {
        if (/disp/.test(sinAcentos)) pk = "disp";else if (/sif/.test(sinAcentos)) pk = "soda";else if (/bid/.test(sinAcentos) && /20/.test(sinAcentos)) pk = "b20";else if (/bid/.test(sinAcentos) && /10/.test(sinAcentos)) pk = "b10";
      }
      if (!pk) return;
      partes[pk] = (partes[pk] || 0) + cant;
    });
    return partes;
  };
  const sumarPorProductoDesdeTextos = lista => {
    const tot = { soda: 0, b10: 0, b20: 0, disp: 0 };
    (lista || []).forEach(texto => {
      const partes = parseTextoEnv(texto);
      Object.keys(partes).forEach(pk => {
        tot[pk] += partes[pk];
      });
    });
    return tot;
  };
  const sumarMostradoPorCliente = (porClienteEnv, nombresConMovEnv) => {
    const prestadoMostrado = { soda: 0, b10: 0, b20: 0, disp: 0 };
    const devueltoMostrado = { soda: 0, b10: 0, b20: 0, disp: 0 };
    nombresConMovEnv.forEach(nombre => {
      const mov = movForCliente(porClienteEnv, nombre);
      const p = sumarPorProductoDesdeTextos(mov.prestado);
      const d = sumarPorProductoDesdeTextos(mov.devuelto);
      Object.keys(prestadoMostrado).forEach(pk => {
        prestadoMostrado[pk] += p[pk] || 0;
        devueltoMostrado[pk] += d[pk] || 0;
      });
    });
    return { prestadoMostrado, devueltoMostrado };
  };
  const nombresConMovDe = porClienteEnv => Array.from(new Set([...Object.keys(porClienteEnv), ...Object.keys(detalleOverride)])).sort((a, b) => a.localeCompare(b, "es"));
  // Botón + panel "Agregar cliente" del Detalle por cliente — busca en la
  // lista real de clientes de la app (clientes, prop ya disponible acá) en
  // vez de pedir el nombre por texto libre, para no desalinearse del
  // nombre real guardado en el perfil del cliente.
  const renderAgregarCliente = porClienteEnv => {
    if (!agregarClienteUI) {
      return /*#__PURE__*/React.createElement("button", {
        key: "agregar-cliente",
        onClick: () => setAgregarClienteUI({ tipo: "prestado", query: "" }),
        style: { marginTop: 6, width: "100%", fontSize: 11.5, fontWeight: 700, color: "var(--color-text-info)", background: "none", border: "1px dashed var(--color-border-info)", borderRadius: 8, padding: "7px 0", cursor: "pointer" }
      }, "+ Agregar cliente");
    }
    const q = (agregarClienteUI.query || "").trim().toLowerCase();
    const resultados = q ? (clientes || []).filter(c => (c.nombre || "").toLowerCase().includes(q)).slice(0, 8) : [];
    // 25/11/2026: antes, elegir un cliente acá abría un prompt de texto
    // vacío para escribir qué prestó/devolvió ("Esto es lo que me
    // aparece si yo quiero editar... Tendría que aparecer un desplegable").
    // Ahora elegir cliente pasa a un segundo paso con desplegable de
    // producto + cantidad, sin texto libre.
    const elegirCliente = c => setAgregarClienteUI(u => ({ ...u, cliente: c, prod: "", cant: "" }));
    const opcionesProd = [...productosCarga.map(p => p.nombre), dispNombre];
    if (agregarClienteUI.cliente) {
      const confirmarAgregado = () => {
        const cantNum = Math.round(Number(agregarClienteUI.cant) || 0);
        if (!agregarClienteUI.prod || cantNum <= 0) return;
        const actual = movForCliente(porClienteEnv, agregarClienteUI.cliente.nombre)[agregarClienteUI.tipo] || [];
        guardarDetalleCliente(agregarClienteUI.cliente.nombre, agregarClienteUI.tipo, [...actual, `${cantNum} ${agregarClienteUI.prod}`]);
        setAgregarClienteUI(null);
      };
      return /*#__PURE__*/React.createElement("div", {
        key: "agregar-cliente",
        style: { marginTop: 6, background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-secondary)", borderRadius: 10, padding: "10px 12px" }
      }, /*#__PURE__*/React.createElement("div", {
        style: { fontSize: 12.5, fontWeight: 700, marginBottom: 8, color: "var(--color-text-primary)" }
      }, (agregarClienteUI.tipo === "prestado" ? "📦 Prestó — " : "↩️ Devolvió — "), agregarClienteUI.cliente.nombre), /*#__PURE__*/React.createElement("div", {
        style: { display: "flex", gap: 6, marginBottom: 8 }
      }, /*#__PURE__*/React.createElement("select", {
        autoFocus: true,
        value: agregarClienteUI.prod,
        onChange: e => setAgregarClienteUI(u => ({ ...u, prod: e.target.value })),
        style: { ...s.select, flex: 2 }
      }, /*#__PURE__*/React.createElement("option", { value: "" }, "— Producto —"), opcionesProd.map(n => /*#__PURE__*/React.createElement("option", { key: n, value: n }, n))), /*#__PURE__*/React.createElement("input", {
        type: "number",
        inputMode: "numeric",
        placeholder: "Cant",
        value: agregarClienteUI.cant,
        onChange: e => setAgregarClienteUI(u => ({ ...u, cant: e.target.value })),
        style: { ...s.input, flex: 1 }
      })), /*#__PURE__*/React.createElement("div", {
        style: { display: "flex", gap: 6 }
      }, /*#__PURE__*/React.createElement("button", {
        onClick: () => setAgregarClienteUI(u => ({ ...u, cliente: null })),
        style: { ...s.btn, flex: 1 }
      }, "← Volver"), /*#__PURE__*/React.createElement("button", {
        onClick: confirmarAgregado,
        style: { ...s.btn, flex: 1, background: "#185FA5", color: "#fff", border: "none" }
      }, "✓ Agregar")));
    }
    return /*#__PURE__*/React.createElement("div", {
      key: "agregar-cliente",
      style: { marginTop: 6, background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-secondary)", borderRadius: 10, padding: "10px 12px" }
    }, /*#__PURE__*/React.createElement("div", {
      style: { display: "flex", gap: 6, marginBottom: 8 }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setAgregarClienteUI(u => ({ ...u, tipo: "prestado" })),
      style: { flex: 1, padding: "6px 0", borderRadius: 8, border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", background: agregarClienteUI.tipo === "prestado" ? "rgba(245,185,66,0.25)" : "var(--color-background-tertiary)", color: agregarClienteUI.tipo === "prestado" ? "#f5b942" : "var(--color-text-tertiary)" }
    }, "📦 Prestó"), /*#__PURE__*/React.createElement("button", {
      onClick: () => setAgregarClienteUI(u => ({ ...u, tipo: "devuelto" })),
      style: { flex: 1, padding: "6px 0", borderRadius: 8, border: "none", fontSize: 12, fontWeight: 700, cursor: "pointer", background: agregarClienteUI.tipo === "devuelto" ? "rgba(29,158,117,0.25)" : "var(--color-background-tertiary)", color: agregarClienteUI.tipo === "devuelto" ? "#1D9E75" : "var(--color-text-tertiary)" }
    }, "↩️ Devolvió"), /*#__PURE__*/React.createElement("button", {
      onClick: () => setAgregarClienteUI(null),
      style: { padding: "6px 10px", borderRadius: 8, border: "none", fontSize: 12, color: "var(--color-text-tertiary)", background: "var(--color-background-tertiary)", cursor: "pointer" }
    }, "✕")), /*#__PURE__*/React.createElement("input", {
      autoFocus: true,
      value: agregarClienteUI.query,
      onChange: e => setAgregarClienteUI(u => ({ ...u, query: e.target.value })),
      placeholder: "Buscar cliente...",
      style: { ...s.input, marginBottom: 6 }
    }), /*#__PURE__*/React.createElement("div", {
      style: { maxHeight: 160, overflowY: "auto" }
    }, resultados.map(c => /*#__PURE__*/React.createElement("button", {
      key: c.id,
      onClick: () => elegirCliente(c),
      style: { display: "block", width: "100%", textAlign: "left", padding: "6px 8px", background: "none", border: "none", borderBottom: "0.5px solid var(--color-border-tertiary)", fontSize: 12.5, color: "var(--color-text-primary)", cursor: "pointer" }
    }, c.nombre, " ", /*#__PURE__*/React.createElement("span", {
      style: { color: "var(--color-text-tertiary)", fontSize: 10.5 }
    }, "· ", c.dia))), q && resultados.length === 0 && /*#__PURE__*/React.createElement("div", {
      style: { fontSize: 11.5, color: "var(--color-text-tertiary)", padding: "4px 2px" }
    }, "Sin coincidencias")));
  };
  // Panel "+ Roto/perdido" -- mismo patron que renderAgregarCliente, pero
  // sin paso de cliente: elige producto + cantidad y listo. Llama a
  // onPerdida (= registrarPerdida) con clienteNombre null, que ya soporta
  // ese caso (perdidas.clienteNombre: clienteNombre || null). Se guarda
  // como perdida real (afecta stock), no como override de display.
  const renderAgregarPerdida = () => {
    const PRODS_PERDIDA = (productos || []).filter(p => p.trackStock !== false).map(p => [claveStockDeProducto(p), p.nombre]);
    if (!agregarPerdidaUI) {
      return /*#__PURE__*/React.createElement("button", {
        key: "agregar-perdida",
        onClick: () => setAgregarPerdidaUI({ prod: PRODS_PERDIDA[0] ? PRODS_PERDIDA[0][0] : "", cant: "", motivo: "" }),
        style: { marginTop: 6, width: "100%", fontSize: 11.5, fontWeight: 700, color: "#ff6b6b", background: "none", border: "1px dashed rgba(255,107,107,0.5)", borderRadius: 8, padding: "7px 0", cursor: "pointer" }
      }, "+ Roto / perdido (sin cliente)");
    }
    const confirmarPerdida = () => {
      const cantNum = Math.round(Number(agregarPerdidaUI.cant) || 0);
      if (!agregarPerdidaUI.prod || cantNum <= 0) return;
      onPerdida && onPerdida({ [agregarPerdidaUI.prod]: cantNum }, agregarPerdidaUI.motivo?.trim() || "Roto/perdido durante el reparto", null);
      setAgregarPerdidaUI(null);
    };
    return /*#__PURE__*/React.createElement("div", {
      key: "agregar-perdida",
      style: { marginTop: 6, background: "var(--color-background-secondary)", border: "0.5px solid rgba(255,107,107,0.4)", borderRadius: 10, padding: "10px 12px" }
    }, /*#__PURE__*/React.createElement("div", {
      style: { fontSize: 12.5, fontWeight: 700, marginBottom: 8, color: "#ff6b6b" }
    }, "💥 Roto / perdido (sin cliente)"), /*#__PURE__*/React.createElement("div", {
      style: { display: "flex", gap: 6, marginBottom: 8 }
    }, /*#__PURE__*/React.createElement("select", {
      autoFocus: true,
      value: agregarPerdidaUI.prod,
      onChange: e => setAgregarPerdidaUI(u => ({ ...u, prod: e.target.value })),
      style: { ...s.select, flex: 2 }
    }, PRODS_PERDIDA.map(([k, nombre]) => /*#__PURE__*/React.createElement("option", { key: k, value: k }, nombre))), /*#__PURE__*/React.createElement("input", {
      type: "number",
      inputMode: "numeric",
      placeholder: "Cant",
      value: agregarPerdidaUI.cant,
      onChange: e => setAgregarPerdidaUI(u => ({ ...u, cant: e.target.value })),
      style: { ...s.input, flex: 1 }
    })), /*#__PURE__*/React.createElement("input", {
      value: agregarPerdidaUI.motivo,
      onChange: e => setAgregarPerdidaUI(u => ({ ...u, motivo: e.target.value })),
      placeholder: "Motivo (opcional, ej: se cayó)",
      style: { ...s.input, marginBottom: 8, width: "100%" }
    }), /*#__PURE__*/React.createElement("div", {
      style: { display: "flex", gap: 6 }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setAgregarPerdidaUI(null),
      style: { ...s.btn, flex: 1 }
    }, "✕ Cancelar"), /*#__PURE__*/React.createElement("button", {
      onClick: confirmarPerdida,
      style: { ...s.btn, flex: 1, background: "#ff6b6b", color: "#fff", border: "none" }
    }, "✓ Agregar")));
  };

  // ── Cálculo de stock para el cierre del día ──────────────────
  const CAJON = 6;
  const planKeyToSk = Object.fromEntries(productosCarga.map(p => [claveCargaDeProducto(p), claveStockDeProducto(p)]));
  // Base de referencia de sodería (se edita solo desde la pantalla Stock,
  // acá es de solo lectura). Se usa para saber cuánto es "de más" al
  // cerrar el día — ver calcularMovimientoDeposito más abajo.
  const BASE_DEFAULT_REF = { sifon: 150, bidon10: 70, bidon20: 21 };
  const baseRefFor = sk => stock?.capacidadFija?.[sk] ?? BASE_DEFAULT_REF[sk] ?? 0;
  const llenosCargados = Object.fromEntries(
    clavesCarga.map(pk => [pk, Number(datos.productos?.[pk]?.llenos || 0)])
  );
  const vendidosDia = { ...ceroCarga(), disp: 0 };
  const prestadosDia = { ...ceroCarga(), disp: 0 };
  const devueltosDia = { ...ceroCarga(), disp: 0 };
  const prodKeyPl = nombreAPk;
  ventas.forEach(v => {
    v.detalle.forEach(d => {
      const k = prodKeyPl[d.nombre];
      if (k) vendidosDia[k] += d.cantidad;
    });
    (v.envPrest || []).forEach(e => {
      const k = prodKeyPl[e.prod];
      if (k) prestadosDia[k] += Number(e.cant) || 0;
    });
    (v.envDev || []).forEach(e => {
      const k = prodKeyPl[e.prod];
      if (k) devueltosDia[k] += Number(e.cant) || 0;
    });
  });
  // Dispenser: no se "vende", se presta/retira en comodato directo al
  // cliente (ver registrarDispMov en 14-app.js) — se suma acá por separado
  // para que aparezca en el mismo informe del día que sifón/bidones.
  (dispMovs || []).forEach(m => {
    if (m.delta > 0) prestadosDia.disp += m.delta;else devueltosDia.disp += -m.delta;
  });
  // Perdidos y retirados de HOY (pedido del usuario: que el movimiento de
  // envases del día se vea reflejado en la planilla de cierre, no solo el
  // neto). "fecha" acá es la fecha de ESTA planilla (no necesariamente la
  // de hoy-hoy si se está cerrando un día atrasado) — se compara contra
  // eso, no contra la fecha real del sistema.
  const skToPl = {
    ...Object.fromEntries(productosCarga.map(p => [claveStockDeProducto(p), claveCargaDeProducto(p)])),
    [dispProd ? claveStockDeProducto(dispProd) : "dispenser"]: "disp"
  };
  const rotosDia = { ...ceroCarga(), disp: 0 };
  const fugadosDia = { ...ceroCarga(), disp: 0 };
  // Pedido del usuario (2026-10-22): separar "Rotos" (roto/perdido suelto)
  // de "Fugados" (cliente que se fue y no devolvió) — antes las dos eran
  // una sola columna "Perdido". retirarCliente/eliminarCliente dejan
  // "sin recuperar" en el motivo cuando es por abandono del cliente; todo
  // lo demás (rotura en el reparto, pérdida suelta desde Stock) es Rotos.
  (perdidas || []).forEach(p => {
    if ((p.fecha || "").slice(0, 10) !== fecha) return;
    const destino = (p.motivo || "").includes("sin recuperar") ? fugadosDia : rotosDia;
    Object.keys(skToPl).forEach(sk => {
      destino[skToPl[sk]] += Number(p[sk]) || 0;
    });
  });
  const retiradosDia = { ...ceroCarga(), disp: 0 };
  (movStock || []).forEach(m => {
    if (m.tipo !== "retiro" || (m.fecha || "").slice(0, 10) !== fecha) return;
    Object.keys(skToPl).forEach(sk => {
      retiradosDia[skToPl[sk]] += Number(m.detalle?.[sk]) || 0;
    });
  });
  // Envases que hoy se le dejaron a un cliente nuevo o al editarle el fijo
  // (ver ajustarStockFijoCliente en 14-app.js) — salen de sodería al toque,
  // sin esperar el cierre, y el usuario también los quiere ver acá.
  const altaClienteDia = { ...ceroCarga(), disp: 0 };
  const fijoCorregidoDia = { ...ceroCarga(), disp: 0 };
  // Envases que un cliente devolvió hoy porque se le achicó el fijo (no un
  // préstamo) — ej. edición manual en "♻️ Envases → Fijos". BUG REPORTADO:
  // esto SÍ movía el stock bien (ajustarStockFijoCliente ya sumaba de
  // vuelta a sodería), pero no se veía en ningún lado de la planilla — la
  // devolución sólo deja rastro acá vía movStock (nota "Envases fijos de
  // cliente..."), no como venta, así que NO entra a devueltosDia (que sale
  // de ventas.envDev) para no duplicar el ajuste de stock que ya se hizo al
  // toque. Se suma aparte y se mezcla solo en la columna "Devuelto" de la
  // tabla de abajo, a efectos de mostrarlo.
  const devueltosFijoDia = { ...ceroCarga(), disp: 0 };
  (movStock || []).forEach(m => {
    // OJO: solo "Envases fijos de cliente..." — las correcciones de
    // "Envases prestados de cliente..." (✏️ Envases → Prestados) quedan
    // AFUERA a propósito: esas ya se cuentan en prestadosDia/devueltosDia
    // más arriba (vía el registro de venta que genera
    // window._lcRegistrarAjusteEnvases al confirmar el panel). Si también
    // entraran acá, cada corrección de Prestados se contaba DOBLE: una vez
    // en Prestado/Devuelto y otra vez en Cliente nuevo/Devuelto.
    if (m.tipo !== "ajuste" || !(m.nota || "").startsWith("Envases fijos de cliente") || (m.fecha || "").slice(0, 10) !== fecha) return;
    // Pedido del usuario (2026-10-22): "Cliente nuevo" (alta real) separado
    // de "Fijo nuevo" (corrección manual a un cliente existente) — antes
    // las dos compartían la misma nota genérica. Ver ajustarStockFijoCliente
    // en 14-app.js, que ahora deja escrito cuál de las dos fue.
    const esAltaMov = (m.nota || "").startsWith("Envases fijos de cliente nuevo");
    Object.keys(skToPl).forEach(sk => {
      const d = Number(m.detalle?.[sk]) || 0;
      // detalle viene negativo (sale de sodería) — acá se muestra en positivo,
      // como cantidad entregada. Si es positivo, es lo opuesto: volvió.
      if (d < 0) {
        if (esAltaMov) altaClienteDia[skToPl[sk]] += -d;else fijoCorregidoDia[skToPl[sk]] += -d;
      } else if (d > 0) devueltosFijoDia[skToPl[sk]] += d;
    });
  });
  // FÓRMULA CORRECTA:
  // Sobrantes llenos = cargados − vendidos (prestados no reducen llenos, se compensan con devueltos)
  // Vacíos del día = vendidos + devueltos − prestados (los prestados de hoy cancelan devueltos de hoy)
  const sobrantes = ceroCarga();
  const vaciosRec = ceroCarga();
  clavesCarga.forEach(pk => {
    sobrantes[pk] = Math.max(0, llenosCargados[pk] - vendidosDia[pk]);
    vaciosRec[pk] = Math.max(0, vendidosDia[pk] + devueltosDia[pk] - prestadosDia[pk]);
  });
  // Sodería después del cierre
  const soderiaActual = stock?.soderia || ceroCargaSk();
  const soderiaVaciosActual = stock?.soderia_vacios || ceroCargaSk();
  const soderiaPost = ceroCarga();
  const soderiaVaciosPost = ceroCarga();
  clavesCarga.forEach(pk => {
    const sk = planKeyToSk[pk];
    soderiaPost[pk] = (soderiaActual[sk] || 0) + sobrantes[pk];
    soderiaVaciosPost[pk] = (soderiaVaciosActual[sk] || 0) + vaciosRec[pk];
  });

  // Cuánto necesitás para la salida del PRÓXIMO día (según la carga real
  // aprendida la última vez que saliste ese día — ver saveCargasDia en 14-app.js)
  const DIAS_ORDEN = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const diaSiguiente = DIAS_ORDEN[(DIAS_ORDEN.indexOf(dia) + 1) % DIAS_ORDEN.length];
  const necesarioManana = cargasDia && cargasDia[diaSiguiente] || {
    soda: 0,
    b10: 0,
    b20: 0
  };
  // "Para llenar" (calculado) = de los vacíos que vuelven HOY, cuántos hacen
  // falta llenar para completar lo que se necesita mañana — teniendo en
  // cuenta lo que YA había en sodería de días anteriores, no solo lo de hoy.
  // El resto de los vacíos de hoy queda sin urgencia.
  const paraLlenarCalc = ceroCarga();
  const vaciosRestoCalc = ceroCarga();
  clavesCarga.forEach(pk => {
    const sk = planKeyToSk[pk];
    const llenosHoy = pk === "soda" ? Math.floor(sobrantes[pk] / CAJON) : sobrantes[pk];
    const vaciosHoy = pk === "soda" ? Math.floor(vaciosRec[pk] / CAJON) : vaciosRec[pk];
    const llenosYaHabia = pk === "soda" ? Math.floor((soderiaActual[sk] || 0) / CAJON) : soderiaActual[sk] || 0;
    const necDisp = pk === "soda" ? Math.ceil((necesarioManana[pk] || 0) / CAJON) : necesarioManana[pk] || 0;
    // Cuánto falta, contando lo que ya había sentado en sodería + lo que vuelve hoy
    const falta = Math.max(0, necDisp - llenosYaHabia - llenosHoy);
    paraLlenarCalc[pk] = Math.min(falta, vaciosHoy); // no se puede llenar más de lo que vuelve vacío hoy
    vaciosRestoCalc[pk] = Math.max(0, vaciosHoy - paraLlenarCalc[pk]);
  });
    // Calcula cuánto hay que sumar o sacar del Depósito para que sodería
  // vuelva a su número fijo (ver notas abajo). Se separa de confirmarCierre
  // para poder mostrar el mismo resultado en el cartel de confirmación
  // ANTES de tocar el stock — pedido del usuario: que la app avise y
  // pregunte antes de mover algo del/al depósito.
  const calcularMovimientoDeposito = () => {
    // Usar valores reales si el usuario los modificó, si no usar los calculados
    const llenVuelta = ceroCarga();
    const vacVuelta = ceroCarga();
    clavesCarga.forEach(pk => {
      const calcL = sobrantes[pk];
      const calcPL = paraLlenarCalc[pk];
      const calcV = vaciosRestoCalc[pk];
      const cajon = pk === "soda" ? CAJON : 1;
      const sueltosLL = pk === "soda" ? sobrantes[pk] % CAJON : 0;
      // BUG REAL (causa de "falta un cajón" en el cierre): vaciosRestoCalc
      // sale de un Math.floor(vaciosRec/CAJON) — los sifones vacíos que
      // sobran sin completar un cajón entero (0 a 5) se perdían acá y no
      // volvían a aparecer en ningún lado. Los llenos SÍ se salvaban con
      // "sueltosLL" (ver arriba); a vacíos le faltaba el mismo tratamiento.
      // Un cajón físico que tiene, por ejemplo, 3 sifones vacíos (no lleno
      // el cajón entero de vacíos) igual tiene esos 3 vacíos reales — hay
      // que sumarlos, no descartarlos.
      const sueltosVV = pk === "soda" ? vaciosRec[pk] % CAJON : 0;
      const llenosReal = realesLlenos[pk] !== "" ? Number(realesLlenos[pk]) * cajon + sueltosLL : calcL;
      const paraLlenarReal = realesParaLlenar[pk] !== "" ? Number(realesParaLlenar[pk]) * cajon : calcPL * cajon;
      const vaciosReal = (realesVacios[pk] !== "" ? Number(realesVacios[pk]) * cajon : calcV * cajon) + sueltosVV;
      // "Para llenar" se llena antes de salir mañana — para el stock ya
      // cuenta como LLENO, no como vacío (aunque hoy físicamente esté vacío).
      llenVuelta[pk] = llenosReal + paraLlenarReal;
      vacVuelta[pk] = vaciosReal;
    });
    // Registrar diferencias para auditoría
    const diffs = {};
    clavesCarga.forEach(pk => {
      const dl = llenVuelta[pk] - sobrantes[pk];
      const dv = vacVuelta[pk] - vaciosRec[pk];
      if (dl !== 0 || dv !== 0) diffs[pk] = {
        llenos: dl,
        vacios: dv
      };
    });
    // REDISEÑADO 2026-10-14: antes, acá se forzaba a que lo que vuelve a
    // sodería sea SIEMPRE exactamente "lo que salió cargado" (esperado),
    // escalando llenVuelta/vacVuelta con un factor para que sumen justo eso
    // — cualquier diferencia real (una devolución de envases viejos, un
    // préstamo, una pérdida) se mandaba entera al Depósito en vez de
    // reflejarse en sodería. Resultado reportado por el usuario: devolvían
    // envases y "no se registraba nada en sodería" — el factor los
    // absorbía para mantener el número fijo, y el Depósito (rotulado en
    // Stock como "vacíos nuevos, sin uso") terminaba siendo un bolsón de
    // diferencias que no le correspondían.
    // Ahora sodería recibe el conteo REAL de hoy tal cual (llenVuelta +
    // vacVuelta, sin escalar) — si devolvieron algo, sube; si se prestó o
    // se perdió algo, baja.
    // SEGUNDA VUELTA 2026-10-14: sodería SÍ se vincula con Depósito, y es
    // en los DOS sentidos — al cerrar, el total de sodería (lo que quedó
    // sin cargar + lo que vuelve) se compara contra la Base de ese
    // producto: si sobra, el excedente pasa a Depósito; si falta, el
    // faltante se completa automáticamente sacándolo de Depósito (son
    // envases vacíos sin usar todavía, listos para llenar). Si Depósito no
    // tiene suficiente para cubrir el faltante, se saca lo que haya y
    // sodería queda corta en el resto (no se puede sacar de donde no hay).
    // Ejemplo real del usuario: sodería con Base 20 (bidón 10L), salen 7
    // cargados, vuelven 1 lleno + 6 vacíos (ventas) + 2 vacíos (una
    // devolución vieja, sin venta) = 9; más los 13 que quedaron sin cargar
    // = 22. Como la Base es 20, los 2 de más pasan a Depósito y sodería se
    // queda en 20.
    const llenVueltaFijo = {},
      vacVueltaFijo = {};
    const diffBase = {},
      movDeposito = {}; // > 0: entra a Depósito · < 0: sale de Depósito
    clavesCarga.forEach(pk => {
      const sk = planKeyToSk[pk];
      llenVueltaFijo[pk] = Math.max(0, Math.round(llenVuelta[pk]));
      vacVueltaFijo[pk] = Math.max(0, Math.round(vacVuelta[pk]));
      const baseRef = baseRefFor(sk);
      const quedoLleno = (soderiaActual[sk] || 0) + llenVueltaFijo[pk];
      const quedoVacio = (soderiaVaciosActual[sk] || 0) + vacVueltaFijo[pk];
      diffBase[pk] = quedoLleno + quedoVacio - baseRef;
      if (diffBase[pk] > 0) {
        // Sobra: el excedente sale primero de los vacíos que vuelven (ahí
        // es donde entran las devoluciones de más); si no alcanza, se saca
        // de los llenos. Lo que efectivamente se sacó es lo que entra a
        // Depósito.
        let restante = diffBase[pk];
        const deVacios = Math.min(restante, vacVueltaFijo[pk]);
        vacVueltaFijo[pk] -= deVacios;
        restante -= deVacios;
        const deLlenos = Math.min(restante, llenVueltaFijo[pk]);
        llenVueltaFijo[pk] -= deLlenos;
        restante -= deLlenos;
        movDeposito[pk] = deVacios + deLlenos;
      } else if (diffBase[pk] < 0) {
        // Falta: se completa con lo que haya en Depósito, como vacíos
        // (envases sin usar todavía, listos para llenar mañana).
        const faltante = -diffBase[pk];
        const disponibleDeposito = stock?.casa?.[sk] || 0;
        const aTomar = Math.min(faltante, disponibleDeposito);
        vacVueltaFijo[pk] += aTomar;
        movDeposito[pk] = -aTomar;
      } else {
        movDeposito[pk] = 0;
      }
    });
    return {
      diffs,
      diffBase,
      movDeposito,
      llenVueltaFijo,
      vacVueltaFijo
    };
  };
  // Manda a Emma Control los ingresos (efectivo y transferencia por separado) y los gastos confirmados del día.
  // Se llama al guardar la planilla Y automáticamente al cerrar el día. Los ids son fijos por fecha, así que
  // reenviar sobrescribe y nunca duplica; si falla (sin señal, cuota) queda en la cola con reintento.
  // Arma lo que va a Emma Control con los números de esta planilla:
  // efectivo en mano (ya descontado el llenado), transferencia neta (-2,5%) y
  // los gastos confirmados. Los cobros cargados fuera de la ruta (`_ecAparte`,
  // desde 13/12/2026) la planilla los sigue mostrando, pero Emma Control ya los
  // recibe uno por uno (14-app.js), así que acá se descuentan para no
  // contarlos dos veces.
  const armarEnvioEC = () => {
    const montoV = v => (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
    const aparteEf = lista => lista.filter(v => v._ecAparte && v.pago === "contado").reduce((a, v) => a + montoV(v), 0);
    const aparteTr = lista => lista.filter(v => v._ecAparte && v.pago === "transferencia").reduce((a, v) => a + montoV(v), 0);
    const trPropia = cobTransBruto - aparteTr(todasVentasDia);
    const trExtra = extraTrans - aparteTr(ventasExtraDia);
    const efectivoNeto = Math.round(cobEfectivoConExtra - aparteEf(todasVentasDia) - aparteEf(ventasExtraDia) - totalVentaLlenar);
    const transferenciaNeta = Math.round(trPropia - Math.round(trPropia * 0.025) + trExtra - Math.round(trExtra * 0.025));
    const gastosData = (datos.gastos || []).filter(g => g.confirmado && Number(g.monto) > 0).map(g => ({
      desc: g.desc || 'Gasto reparto',
      monto: Number(g.monto),
      cat: g.cat || 'Otros',
      metodo: g.metodo || 'efectivo'
    }));
    const ingresosEC = {
      total: efectivoNeto + transferenciaNeta,
      efectivo: efectivoNeto,
      transferencia: transferenciaNeta
    };
    const firma = JSON.stringify([efectivoNeto, transferenciaNeta, gastosData.map(g => [g.desc, g.monto, g.cat, g.metodo])]);
    return { ingresosEC, gastosData, efectivoNeto, transferenciaNeta, firma };
  };
  // Lo último que se mandó a Emma Control de cada planilla (fecha_día), en
  // este equipo. Sirve para darse cuenta de que la planilla cambió después de
  // mandarla (por ejemplo, una venta fiada que se editó a transferencia) y
  // volver a mandarla sola. 15/12/2026.
  const EC_FIRMAS_KEY = "lc_ec_planilla_firmas_v1";
  const claveFirmaEC = `${fecha}_${dia}`;
  const leerFirmasEC = () => {
    try {
      const m = JSON.parse(localStorage.getItem(EC_FIRMAS_KEY) || "{}");
      return m && typeof m === "object" ? m : {};
    } catch {
      return {};
    }
  };
  const guardarFirmaEC = firma => {
    try {
      const m = leerFirmasEC();
      m[claveFirmaEC] = firma;
      // Quedarse con las últimas 90 planillas.
      const claves = Object.keys(m);
      if (claves.length > 90) claves.sort((x, y) => String(x.split("_").pop()).localeCompare(String(y.split("_").pop()))).slice(0, claves.length - 90).forEach(k => delete m[k]);
      localStorage.setItem(EC_FIRMAS_KEY, JSON.stringify(m));
    } catch {}
  };
  // aviso: true cuando lo pide el botón "Guardar planilla" o el cierre ->
  // muestra un cartel con el resultado (enviado / sin código / pendiente).
  // modo "actualizada": reenvío solo porque la planilla cambió. 15/12/2026.
  const enviarIngresosAControl = (aviso, modo) => {
    const avisar = (msg, tipo) => {
      if (aviso && window.lcToast) window.lcToast(msg, tipo, 6000);
    };
    // Si no llega el código por props, se toma el guardado en este equipo, o el
    // de la nube (15/12/2026: el código no llegaba a esta pantalla y nunca se
    // enviaba nada).
    let tokenEC = ecToken;
    try {
      if (!tokenEC) tokenEC = localStorage.getItem("lc_ec_token") || "";
      if (!tokenEC && window._lcEcTokenNube) {
        tokenEC = window._lcEcTokenNube;
        localStorage.setItem("lc_ec_token", tokenEC);
      }
    } catch {}
    if (!tokenEC) {
      avisar("⚠️ Planilla guardada, pero este equipo no tiene el código de Emma Control. Cargalo en Config → Vincular con Emma Control.", "warn");
      return;
    }
    if (!(window._lcEncolarEC || window.enviarAEmmaControl)) {
      avisar("⚠️ Planilla guardada. No se pudo conectar con Emma Control; probá de nuevo en un rato.", "warn");
      return;
    }
    try {
      const { ingresosEC, gastosData, efectivoNeto, transferenciaNeta, firma } = armarEnvioEC();
      const envio = window._lcEncolarEC ? window._lcEncolarEC(fecha, ingresosEC, gastosData, dia) : window.enviarAEmmaControl(tokenEC, fecha, ingresosEC, gastosData, dia).then(ok => ok ? "ok" : "pendiente");
      const resumen = `efectivo ${fmt(efectivoNeto)} · transf. ${fmt(transferenciaNeta)}` + (gastosData.length ? ` · ${gastosData.length} gasto(s)` : "");
      const titulo = modo === "actualizada" ? `✅ Planilla del ${dia} actualizada en Emma Control` : "✅ Planilla enviada a Emma Control";
      Promise.resolve(envio).then(r => {
        if (r === "sin_codigo") {
          avisar("⚠️ Planilla guardada, pero este equipo no tiene el código de Emma Control. Cargalo en Config → Vincular con Emma Control.", "warn");
          return;
        }
        // Enviado o en la cola (se reintenta solo): queda anotado.
        guardarFirmaEC(firma);
        if (r === "ok") avisar(`${titulo} (${resumen}). En Emma Control tocá 🔄.`, "ok");
        else avisar("⏳ Planilla guardada. Sin conexión con Emma Control: queda pendiente y se manda sola cuando haya señal.", "warn");
      }).catch(() => avisar("⏳ Planilla guardada. Queda pendiente para Emma Control y se reintenta sola.", "warn"));
    } catch (e) {
      console.error('Envío a Emma Control:', e);
      avisar("⚠️ Planilla guardada, pero hubo un error al armar el envío a Emma Control.", "warn");
    }
  };
  // Si esta planilla ya se mandó a Emma Control desde este equipo y ahora los
  // números son otros (se editó una venta: fiado → transferencia, un monto, un
  // gasto), se vuelve a mandar sola. Los ids son fijos, así que reemplaza lo
  // anterior y no duplica. Espera 1,5 s sin cambios antes de mandar.
  const ultimoIntentoECRef = React.useRef("");
  React.useEffect(() => {
    const previa = leerFirmasEC()[claveFirmaEC];
    if (previa == null) return;
    let actual;
    try {
      actual = armarEnvioEC().firma;
    } catch {
      return;
    }
    if (actual === previa || actual === ultimoIntentoECRef.current) return;
    const t = setTimeout(() => {
      ultimoIntentoECRef.current = actual;
      enviarIngresosAControl(true, "actualizada");
    }, 1500);
    return () => clearTimeout(t);
  });
  const confirmarCierre = () => {
    if (enviandoCierre) return;
    // Bloquear el botón de inmediato: sin este freno, un doble-toque podía
    // ejecutar confirmarCierre() dos veces seguidas y sumar los mismos
    // envases a sodería dos veces (causa real de acumulación de envases,
    // encontrada y corregida en Individual/Multiple — mismo arreglo acá).
    setEnviandoCierre(true);
    localStorage.setItem(cierreKey, "1"); // marcar como confirmado
    const {
      diffs,
      diffBase,
      movDeposito,
      llenVueltaFijo,
      vacVueltaFijo
    } = calcularMovimientoDeposito();
    setStock(prev => {
      const s = JSON.parse(JSON.stringify(prev || {}));
      if (!s.soderia) s.soderia = {};
      if (!s.soderia_vacios) s.soderia_vacios = {};
      if (!s.casa) s.casa = {};
      clavesCarga.forEach(pk => {
        const sk = planKeyToSk[pk];
        s.soderia[sk] = (s.soderia[sk] || 0) + llenVueltaFijo[pk];
        s.soderia_vacios[sk] = (s.soderia_vacios[sk] || 0) + vacVueltaFijo[pk];
        // Depósito se mueve en los dos sentidos acá — ver nota en
        // calcularMovimientoDeposito. Si sobró, suma; si faltó y había
        // stock en depósito, resta (ya viene recortado a lo disponible).
        if (movDeposito[pk]) s.casa[sk] = Math.max(0, (s.casa[sk] || 0) + movDeposito[pk]);
      });
      syncData && syncData({
        stock: s
      });
      return s;
    });
    if (window._lcRegistrarMovimientoStock) {
      const detalleCierre = {};
      clavesCarga.forEach(pk => {
        const sk = planKeyToSk[pk];
        const soderiaVuelta = (llenVueltaFijo[pk] || 0) + (vacVueltaFijo[pk] || 0);
        const dif = diffBase[pk] || 0;
        const aDeposito = movDeposito[pk] || 0;
        // "dif" = cuánto difirió de la Base de sodería; "aDeposito" = lo
        // que efectivamente se movió con Depósito (+ entra, − sale).
        if (soderiaVuelta || dif) detalleCierre[sk] = {
          soderia: soderiaVuelta,
          dif,
          aDeposito
        };
      });
      window._lcRegistrarMovimientoStock("cierre", detalleCierre, `Cierre del día ${dia} (${fecha})`);
    }
    onGuardar({
      ...datos,
      _diaCerrado: true,
      _stockActualizado: true,
      _cierreDiffs: Object.keys(diffs).length > 0 ? diffs : null
    });
    // Cierre confirmado: los ingresos del día pasan solos a Emma Control (sin tener que tocar «Guardar planilla»).
    enviarIngresosAControl(true);
    setMostrarCierre(false);
    setMostrarConfirmDeposito(false);
  };
  // Antes de cerrar, si hace falta agregar o sacar algo del Depósito (porque
  // sobra o falta en sodería), se pregunta primero — si no hace falta mover
  // nada, se cierra directo sin molestar con un cartel de más.
  const intentarCerrar = () => {
    if (enviandoCierre) return;
    const { diffBase } = calcularMovimientoDeposito();
    const hayMovimiento = clavesCarga.some(pk => diffBase[pk] !== 0);
    if (hayMovimiento) setMostrarConfirmDeposito(true);else confirmarCierre();
  };
  const setProd = (pid, campo, v) => setDatos(d => ({
    ...d,
    productos: {
      ...d.productos,
      [pid]: {
        ...d.productos[pid],
        [campo]: v
      }
    }
  }));
  const setGasto = (i, campo, v) => {
    const g = [...(datos.gastos || [])];
    g[i] = {
      ...g[i],
      [campo]: v
    };
    setDatos(d => ({
      ...d,
      gastos: g
    }));
  };
  // Pedido de Guillermo (20/11/2026): créditos pendientes con la sodería
  // (cobro de más que queda a favor para la próxima carga). Mientras no se
  // apliquen siguen apareciendo acá, en cualquier día, como aviso.
  const _lblTipoCred = t => ({ sifon: "Sifón", bidon10: "Bidón 10L", bidon20: "Bidón 20L", otro: "Otro" })[t] || t || "";
  const _lblCatGasto = c => c === "credito_soderia" ? "💳 Crédito sodería" : (c || "").charAt(0).toUpperCase() + (c || "").slice(1);
  const creditosPendientes = (creditosSoderia || []).filter(c => !c.usado);
  const creditosAplicadosHoyIds = datos.creditosSoderiaAplicados || [];
  const creditosAplicadosHoy = (creditosSoderia || []).filter(c => creditosAplicadosHoyIds.includes(c.id));
  const totalCreditoAplicadoHoy = creditosAplicadosHoy.reduce((a, c) => a + (Number(c.monto) || 0), 0);
  const aplicarCreditoHoy = credito => {
    const next = [...creditosAplicadosHoyIds, credito.id];
    setDatos(d => ({
      ...d,
      creditosSoderiaAplicados: next
    }));
    aplicarCreditoSoderia && aplicarCreditoSoderia(credito.id, fecha);
    onAutoGuardar && onAutoGuardar({
      ...datos,
      creditosSoderiaAplicados: next
    });
  };
  const deshacerCreditoHoy = credito => {
    const next = creditosAplicadosHoyIds.filter(id => id !== credito.id);
    setDatos(d => ({
      ...d,
      creditosSoderiaAplicados: next
    }));
    revertirCreditoSoderia && revertirCreditoSoderia(credito.id);
    onAutoGuardar && onAutoGuardar({
      ...datos,
      creditosSoderiaAplicados: next
    });
  };
  const addGasto = () => setDatos(d => ({
    ...d,
    gastos: [...(d.gastos || []), {
      cat: "propina",
      monto: "",
      esCredito: false,
      tipoEnvase: "sifon",
      cantidadEnvases: ""
    }]
  }));
  const delGasto = i => setDatos(d => ({
    ...d,
    gastos: d.gastos.filter((_, j) => j !== i)
  }));
  // El credito soderia ahora descuenta del costo de llenado (lo que se le
  // paga a la sodería), no de "Gastos extras" -- ver mas arriba.
  const totalVentaLlenar = totalVentaLlenarBruto - totalCreditoAplicadoHoy;
  const totalGastos = (datos.gastos || []).filter(g => g.confirmado).reduce((a, g) => a + num(g.monto), 0);
  const efectivo = num(datos.efectivo),
    fiado = num(datos.fiado),
    retenciones = num(datos.retenciones);
  const sobrante = efectivo - (totalVentaPlata - fiado); // retenciones es informativo, no afecta el sobrante
  const ganancia = cobEfectivoConExtra - totalVentaLlenar - totalGastos + cobTransNetoConExtra;
  // Gasto vehiculo estimado de HOY (segun los km reales recorridos) y la
  // ganancia real que quedaria despues de descontarlo -- pedido de
  // Guillermo, 19/11/2026, para verlo aca mismo al cerrar el dia sin tener
  // que ir a "Ganancia neta". Mismo calculo que esa pantalla
  // (16-ganancianeta.js), asi los numeros siempre coinciden.
  const datosVehiculoHoy = (costosVehiculo && costosVehiculo.length && typeof calcularDatosDelDia === "function")
    ? calcularDatosDelDia(fecha, todasVentasDia, clientes, costosVehiculo, casaUbicacion)
    : null;
  const gastoVehiculoHoy = datosVehiculoHoy ? datosVehiculoHoy.gastoVehiculo : 0;
  const pctGastoVehiculoHoy = (datosVehiculoHoy && ganancia > 0) ? Math.round(gastoVehiculoHoy / ganancia * 100) : 0;
  const gananciaRealHoy = ganancia - gastoVehiculoHoy;
  // Pedido del usuario (2026-11-03): promociones (envases que se dejan a
  // un cliente NUEVO con un cobro aparte, ej. 2 sifones + 1 bidón 10L por
  // $2000) — NO es venta, por eso vive en su propia lista ("promociones",
  // ver registrarPromocion en 14-app.js) y no toca ganancia/efectivo en
  // mano/ningún total de arriba. Se filtra por fecha, igual criterio que
  // perdidas/movStock más abajo.
  const promocionesDia = (promociones || []).filter(p => (p.fecha || "").slice(0, 10) === fecha);
  const promoEfectivoDia = promocionesDia.filter(p => p.formaPago !== "transferencia");
  const promoTransfDia = promocionesDia.filter(p => p.formaPago === "transferencia");
  const promoEfectivoTotal = promoEfectivoDia.reduce((a, p) => a + (Number(p.monto) || 0), 0);
  const promoTransfTotal = promoTransfDia.reduce((a, p) => a + (Number(p.monto) || 0), 0);
  const promoTotalDia = promoEfectivoTotal + promoTransfTotal;
  // Antes sumaba unidades sueltas de los 3 productos (bidones + sifones)
  // sin más — mezclaba "39 bidones" con "90 sifones" en un solo número que
  // no significaba nada real. Todo en este negocio se piensa en bultos
  // (igual que "Bultos auto" arriba), así que el total de abajo usa la
  // misma cuenta: sifones a cajón, bidones 1 bulto cada uno.
  const totalBultosIngresados = calcCajones(num(datos.productos.soda?.llenos)) + num(datos.productos.b10?.llenos) + num(datos.productos.b20?.llenos);

  // ── Early return: pantalla de cierre ─────────────────────────────
  // Pedido del usuario: nada de recuento manual (Fijo/Lleno/Para llenar/
  // Vacío con inputs editables) — eso se sacó de la vista. Lo que se
  // muestra es: 1) cuánto sale, vuelve y queda en sodería por producto
  // (se calcula solo, igual que antes, sólo que ya no se expone el
  // ajuste manual en pantalla), 2) el mismo detalle de envases por
  // cliente que ya se ve en la planilla normal, y 3) un solo botón
  // "Confirmar" que llama a confirmarCierre() directo — sin el popup
  // de "Diferencia respecto a la Base" de antes (el ajuste automático
  // contra Depósito sigue pasando igual adentro de confirmarCierre()).
  if (mostrarCierre) {
    return /*#__PURE__*/React.createElement("div", {
      style: s.screen
    }, /*#__PURE__*/React.createElement(HeaderApp, {
      titulo: `Cierre del día · ${dia}`,
      onVolver: () => setMostrarCierre(false)
    }), /*#__PURE__*/React.createElement("div", {
      style: { padding: 16 }
    }, /*#__PURE__*/React.createElement("div", {
      style: { ...s.card, margin: "0 0 12px", padding: "14px 16px" }
    }, /*#__PURE__*/React.createElement("div", {
      style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 4 }
    }, "🧴 Movimiento de la sodería"), /*#__PURE__*/React.createElement("p", {
      style: { fontSize: 11, color: "var(--color-text-tertiary)", margin: "0 0 10px" }
    }, "Lo que salió, lo que volvió y lo que queda. Se calcula solo."), /*#__PURE__*/React.createElement("div", {
      style: { display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 1fr", gap: 4, fontSize: 10, color: "var(--color-text-tertiary)", marginBottom: 4 }
    }, /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Salió"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Volvió"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Queda")), movSoderia.map(([label, pk]) => {
      const cajon = pk === "soda" ? CAJON : 1;
      const div = n => pk === "soda" ? Math.floor(n / cajon) : n;
      const sueltosVV = pk === "soda" ? vaciosRec[pk] % cajon : 0;
      const llenReal = sobrantes[pk];
      const vacReal = vaciosRestoCalc[pk] * cajon + sueltosVV;
      const salio = llenosCargados[pk];
      const volvio = llenReal + vacReal;
      const sk = planKeyToSk[pk];
      const queda = (soderiaActual[sk] || 0) + llenReal + (soderiaVaciosActual[sk] || 0) + vacReal;
      return /*#__PURE__*/React.createElement("div", {
        key: pk,
        style: { display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 1fr", gap: 4, alignItems: "center", padding: "7px 0", borderTop: "0.5px solid var(--color-border-tertiary)" }
      }, /*#__PURE__*/React.createElement("span", { style: { fontSize: 13, color: "var(--color-text-primary)" } }, label), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center", fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)" } }, div(salio)), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center", fontSize: 14, fontWeight: 600, color: "var(--color-text-success)" } }, div(volvio)), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center", fontSize: 14, fontWeight: 600, color: "var(--color-text-primary)" } }, div(queda)));
    })), (() => {
      // Misma tarjeta "Movimiento de envases de hoy" (con Detalle por
      // cliente) que ya se ve en la planilla normal — se reusa tal cual
      // para que el cierre muestre exactamente lo mismo.
      const dv = (pk, n) => n;
      const porClienteEnv = {};
      const addMovCliente = (nombre, tipo, texto) => {
        const key = (nombre || "").trim() || "Sin nombre";
        if (!porClienteEnv[key]) porClienteEnv[key] = { prestado: [], devuelto: [] };
        porClienteEnv[key][tipo].push(texto);
      };
      ventas.forEach(v => {
        (v.envPrest || []).forEach(e => {
          const cant = Number(e.cant) || 0;
          if (cant > 0) addMovCliente(v.cliente, "prestado", `${cant} ${e.prod}`);
        });
        (v.envDev || []).forEach(e => {
          const cant = Number(e.cant) || 0;
          if (cant > 0) addMovCliente(v.cliente, "devuelto", `${cant} ${e.prod}`);
        });
      });
      (movStock || []).forEach(m => {
        if (m.tipo !== "ajuste" || (m.fecha || "").slice(0, 10) !== fecha) return;
        if (!(m.nota || "").startsWith("Envases fijos de cliente")) return;
        const nombre = (m.nota.split(" — ")[1] || "").trim();
        if (!nombre) return;
        Object.keys(skToPl).forEach(sk => {
          const d = Number(m.detalle?.[sk]) || 0;
          if (!d) return;
          const pk = skToPl[sk];
          const lbl = PROD_LBL[pk];
          if (d < 0) addMovCliente(nombre, "prestado", `${-d} ${lbl} (fijo)`);else addMovCliente(nombre, "devuelto", `${d} ${lbl} (fijo)`);
        });
      });
      (dispMovs || []).forEach(m => {
        const nombre = m.clienteNombre;
        if (!nombre || !m.delta) return;
        if (m.delta > 0) addMovCliente(nombre, "prestado", `${m.delta} Dispenser`);else addMovCliente(nombre, "devuelto", `${-m.delta} Dispenser`);
      });
      (movStock || []).forEach(m => {
        if (m.tipo !== "retiro" || (m.fecha || "").slice(0, 10) !== fecha) return;
        const nombre = (m.nota || "").replace("Cliente retirado:", "").trim();
        if (!nombre) return;
        const partes = Object.keys(skToPl).map(sk => {
          const d = Number(m.detalle?.[sk]) || 0;
          return d ? `${d} ${PROD_LBL[skToPl[sk]]}` : null;
        }).filter(Boolean);
        if (partes.length) addMovCliente(nombre, "devuelto", `${partes.join(", ")} (baja de cliente)`);
      });
      const nombresConMovEnv = nombresConMovDe(porClienteEnv);
      const { prestadoMostrado, devueltoMostrado } = sumarMostradoPorCliente(porClienteEnv, nombresConMovEnv);
      return /*#__PURE__*/React.createElement("div", {
        style: { ...s.card, margin: "0 0 12px", padding: "14px 16px" }
      }, /*#__PURE__*/React.createElement("div", {
        style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 4 }
      }, "📋 Movimiento de envases de hoy"), /*#__PURE__*/React.createElement("p", {
        style: { fontSize: 11, color: "var(--color-text-tertiary)", margin: "0 0 8px" }
      }, "Prestado, devuelto (incluye retiros con envases), rotos, fugados, altas y correcciones de fijo del día — tocá cualquier número para corregirlo."), /*#__PURE__*/React.createElement("div", {
        style: { display: "grid", gridTemplateColumns: "1.05fr 0.85fr 0.85fr 0.7fr 0.75fr 0.85fr 0.8fr", gap: 3, fontSize: 9, color: "var(--color-text-tertiary)", marginBottom: 4 }
      }, /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Prestado"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Devuelto"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Rotos"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Fugados"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Cliente nuevo"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Fijo nuevo")), movLabels.map(([label, pk]) => {
        return /*#__PURE__*/React.createElement("div", {
          key: pk,
          style: { display: "grid", gridTemplateColumns: "1.05fr 0.85fr 0.85fr 0.7fr 0.75fr 0.85fr 0.8fr", gap: 3, alignItems: "center", padding: "5px 0", borderTop: "0.5px solid var(--color-border-tertiary)" }
        }, /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, color: "var(--color-text-primary)" } }, label), celdaEnv(pk, "prestado", envVal(pk, "prestado", prestadoMostrado[pk])), celdaEnv(pk, "devuelto", envVal(pk, "devuelto", devueltoMostrado[pk])), celdaEnv(pk, "rotos", envVal(pk, "rotos", rotosDia[pk])), celdaEnv(pk, "fugados", envVal(pk, "fugados", fugadosDia[pk])), celdaEnv(pk, "clienteNuevo", envVal(pk, "clienteNuevo", altaClienteDia[pk])), celdaEnv(pk, "fijoNuevo", envVal(pk, "fijoNuevo", fijoCorregidoDia[pk])));
      }), nombresConMovEnv.length > 0 && /*#__PURE__*/React.createElement("div", {
        style: { margin: "10px 0 0", borderRadius: 12, overflow: "hidden", border: "1.5px solid #185FA5", background: "var(--color-background-info)" }
      }, /*#__PURE__*/React.createElement("button", {
        onClick: () => setMostrarDetalleClientesEnv(v => !v),
        style: { width: "100%", padding: "12px 16px", background: "none", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", textAlign: "left" }
      }, /*#__PURE__*/React.createElement("div", {
        style: { display: "flex", alignItems: "center", gap: 8 }
      }, /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 16 }
      }, "👥"), /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 13, fontWeight: 500, color: "var(--color-text-info)" }
      }, "Detalle por cliente"), /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 11, color: "var(--color-text-tertiary)" }
      }, nombresConMovEnv.length, " cliente", nombresConMovEnv.length === 1 ? "" : "s")), /*#__PURE__*/React.createElement("span", {
        style: { color: "var(--color-text-info)", fontSize: 14, display: "inline-block", transform: mostrarDetalleClientesEnv ? "rotate(180deg)" : "rotate(0deg)" }
      }, "▾")), mostrarDetalleClientesEnv && /*#__PURE__*/React.createElement("div", {
        style: { padding: "0 16px 12px" }
      }, nombresConMovEnv.map(nombre => {
        const mov = movForCliente(porClienteEnv, nombre);
        return /*#__PURE__*/React.createElement("div", {
          key: nombre,
          style: { padding: "6px 0", borderTop: "0.5px solid var(--color-border-tertiary)" }
        }, /*#__PURE__*/React.createElement("div", {
          style: { fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 2 }
        }, nombre), /*#__PURE__*/React.createElement("div", {
          style: { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }
        }, ...chipsListaEnv(nombre, "prestado", mov.prestado), ...chipsListaEnv(nombre, "devuelto", mov.devuelto)));
      }).concat([renderAgregarCliente(porClienteEnv), renderAgregarPerdida()]))));
    })(), /*#__PURE__*/React.createElement("button", {
      style: {
        width: "100%",
        padding: "16px",
        borderRadius: 10,
        border: "none",
        background: "#1d9e75",
        color: "#fff",
        fontSize: 15,
        fontWeight: 700,
        cursor: enviandoCierre ? "default" : "pointer",
        opacity: enviandoCierre ? 0.7 : 1
      },
      disabled: enviandoCierre,
      onClick: confirmarCierre
    }, enviandoCierre ? "⏳ Cerrando día..." : "✓ Confirmar")));
  }
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: `Planilla · ${dia}`,
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "0 14px",
      display: "flex",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: 2,
      marginTop: -4,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-end",
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, fecha), planilla._autoGuardado && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      color: "#4dd9a0",
      fontWeight: 500
    }
  }, "✓ Auto-guardado"), planilla._stockActualizado && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      color: "var(--color-text-info)",
      fontWeight: 500
    }
  }, "📦 Stock actualizado"), onEditarCarga && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-info)",
      fontWeight: 500,
      cursor: "pointer",
      textDecoration: "underline"
    },
    onClick: onEditarCarga
  }, "✏️ Editar envases con los que salió"))), /*#__PURE__*/React.createElement("div",
  {
    style: {
      padding: 16
    }
  },
  /*#__PURE__*/React.createElement("span", {
    style: {
      ...s.sectionTitle,
      padding: "0 0 8px"
    }
  }, "Al salir a repartir"),
  /*#__PURE__*/React.createElement("div", {
    style: s.grid3
  }, [["fecha", "Fecha", "text"], ["peso", "Peso kg", "number"], ["bultos", "Bultos", "number"]].map(([k, l, t]) => /*#__PURE__*/React.createElement("div", {
    key: k
  }, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, l), /*#__PURE__*/React.createElement("input", {
    style: s.inputNum,
    type: t,
    placeholder: t === "text" ? "dd/mm/aaaa" : "0",
    value: datos[k] || "",
    onChange: e => set(k, e.target.value)
  })))),
  /*#__PURE__*/React.createElement("span", {
    style: {
      ...s.sectionTitle,
      padding: "12px 0 8px"
    }
  }, "Envases cargados (solo ingresá los llenos)"),
  /*#__PURE__*/React.createElement("div", {
    // 2026-12-22: pedido de Guillermo — esta es la tabla más importante de
    // toda la planilla ("Al salir a repartir"), tiene que resaltar del
    // resto: borde + sombra en vez del recuadro gris plano de antes.
    style: {
      background: "var(--color-background-secondary)",
      borderRadius: 10,
      overflow: "hidden",
      marginBottom: 4,
      border: "1.5px solid #5daaff",
      boxShadow: "0 0 0 1px rgba(93,170,255,0.15)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1.5fr 0.7fr 0.85fr 1fr 1.1fr", // 2026-12-23: columna "Llenos" más angosta (ahora el input es chico), resto corrido a la derecha
      gap: 4,
      padding: "6px 10px",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, ["Producto", "Llenos", "Vacíos", "Plata", "Llenar"].map(h => /*#__PURE__*/React.createElement("div", {
    key: h,
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      fontWeight: 500,
      textAlign: h === "Producto" ? "left" : "right"
    }
  }, h))), prodsCargaUI.map(p => {
    const auto = totalesPorProd[p.id];
    const esSoda = p.id === "soda";
    return /*#__PURE__*/React.createElement("div", {
      key: p.id,
      style: {
        display: "grid",
        gridTemplateColumns: "1.5fr 0.7fr 0.85fr 1fr 1.1fr", // 2026-12-23: columna "Llenos" más angosta (ahora el input es chico), resto corrido a la derecha
        gap: 4,
        padding: "6px 10px",
        borderBottom: "0.5px solid var(--color-border-tertiary)",
        alignItems: "center"
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, p.nombre), esSoda && auto.cajones > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 10,
        color: "#f5b942"
      }
    }, auto.cajones, " caj. (", auto.vacios, " un.)")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("input", {
      type: "number",
      style: {
        ...s.inputNum,
        width: 56, // 2026-12-23: pedido de Guillermo — que el recuadro de "Llenos" sea del tamaño del número, no toda la columna
        display: "block",
        marginLeft: "auto",
        fontSize: 13,
        textAlign: "center",
        padding: "6px 4px"
      },
      value: datos.productos[p.id]?.llenos || "",
      onChange: e => setProd(p.id, "llenos", e.target.value),
      placeholder: "0"
    }), esSoda && datos.productos[p.id]?.llenos > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 10,
        color: "var(--color-text-tertiary)",
        textAlign: "right"
      }
    }, Math.floor((datos.productos[p.id]?.llenos || 0) / 6), " caj.")), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "right",
        fontSize: 13,
        color: "var(--color-text-secondary)"
      }
    }, esSoda ? `${auto.cajones || "—"} caj` : auto.vacios || "—"), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "right",
        fontSize: 13,
        color: "var(--color-text-primary)"
      }
    }, auto.plata ? fmt(auto.plata).replace("$", "") : "—"), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "right",
        fontSize: 13,
        color: "var(--color-text-danger)"
      }
    }, auto.llenar ? fmt(auto.llenar).replace("$", "") : "—"));
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1.5fr 0.7fr 0.85fr 1fr 1.1fr", // 2026-12-23: mismas proporciones que el encabezado y las filas, para que quede alineado
      gap: 4,
      padding: "8px 2px 8px 10px", // 2026-12-23: menos padding a la derecha, para que el recuadro de "Llenar" quede pegado al borde
      background: "var(--color-background-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      fontWeight: 500
    }
  }, "Totales"), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, totalBultosIngresados || "—"), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, Object.values(totalesPorProd).reduce((a, p) => a + (p.cajones != null ? p.cajones : p.vacios), 0) || "—"), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, totalVentaPlata ? fmt(totalVentaPlata).replace("$", "") : "—"), /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", marginRight: -6 } // 2026-12-23: pegado al borde derecho de la tarjeta
  },
    // 2026-12-22: pedido de Guillermo — este total ("Llenar") tiene que
    // resaltar más que el resto de la fila de Totales (incluida "Plata"):
    // letra más grande y su propio recuadro.
    totalVentaLlenarBruto ? /*#__PURE__*/React.createElement("span", {
      style: {
        display: "inline-block",
        fontSize: 16,
        fontWeight: 800,
        color: "#ff8a8a",
        background: "rgba(240,112,112,0.22)",
        border: "1px solid #f07070",
        borderRadius: 7,
        padding: "3px 8px"
      }
    }, fmt(totalVentaLlenarBruto).replace("$", "")) : /*#__PURE__*/React.createElement("span", {
      style: { fontSize: 12, fontWeight: 500, color: "var(--color-text-danger)" }
    }, "—")
  ))),
  creditosPendientes.map(c => /*#__PURE__*/React.createElement("div", {
    key: "cred_" + c.id,
    onClick: () => aplicarCreditoHoy(c),
    style: {
      ...s.card,
      margin: "8px 0 0",
      padding: "10px 12px",
      background: "var(--color-background-success)",
      border: "0.5px solid var(--color-border-success)",
      cursor: "pointer"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-success)"
    }
  }, "💳 Tenés ", fmt(c.monto), " a favor de la sodería", c.cantidad ? ` (${c.cantidad} ${_lblTipoCred(c.tipo)})` : "", " — tocá para aplicarlo hoy"))),
  creditosAplicadosHoy.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: "8px 0 0",
      padding: "8px 10px",
      borderRadius: 8,
      background: "var(--color-background-tertiary)"
    }
  }, creditosAplicadosHoy.map(c => /*#__PURE__*/React.createElement("div", {
    key: "aplic_" + c.id,
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      fontSize: 12,
      color: "var(--color-text-success)",
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("span", null, "Descontando crédito sodería", c.cantidad ? ` (${c.cantidad} ${_lblTipoCred(c.tipo)})` : "", ": −", fmt(c.monto)), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      fontSize: 10,
      padding: "2px 8px"
    },
    onClick: () => deshacerCreditoHoy(c)
  }, "Deshacer"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      fontSize: 13,
      fontWeight: 600,
      color: "var(--color-text-primary)",
      paddingTop: 4,
      borderTop: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", null, "Subtotal a llenar"), /*#__PURE__*/React.createElement("span", null, fmt(totalVentaLlenar)))),
  /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginBottom: 12
    }
  }, "Vacíos, plata y llenar se calculan automáticamente desde las ventas del día."),
  /*#__PURE__*/React.createElement("div", {
    style: s.divider
  }),
  /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      fontWeight: 500,
      textTransform: "uppercase",
      letterSpacing: "0.06em"
    }
  }, "Gastos extras (efectivo)"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "4px 12px"
    },
    onClick: addGasto
  }, "+ Agregar")),
  (datos.gastos || []).length === 0 && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: "var(--color-text-tertiary)",
      marginBottom: 8
    }
  }, "Sin gastos extras"),
  (datos.gastos || []).map((g, i) => g.confirmado ? /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      ...s.card,
      margin: "0 0 6px",
      background: "var(--color-background-tertiary)",
      borderLeft: "3px solid #4dd9a0",
      padding: "10px 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, _lblCatGasto(g.cat), g.desc ? ` · ${g.desc}` : ""), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-danger)",
      marginTop: 2
    }
  }, "−", fmt(num(g.monto)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      fontSize: 11,
      padding: "3px 10px"
    },
    onClick: () => setGasto(i, "confirmado", false)
  }, "Editar"), /*#__PURE__*/React.createElement("button", {
    style: s.btnDanger,
    onClick: () => delGasto(i)
  }, "✕")))) : /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      ...s.card,
      margin: "0 0 6px",
      padding: "10px 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      marginBottom: 6
    }
  }, g.esCredito ? /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.select,
      flex: 1,
      display: "flex",
      alignItems: "center",
      color: "var(--color-text-success)",
      fontWeight: 500
    }
  }, "💳 Crédito sodería") : /*#__PURE__*/React.createElement("select", {
    style: {
      ...s.select,
      flex: 1
    },
    value: g.cat,
    onChange: e => setGasto(i, "cat", e.target.value)
  }, GASTOS_CATEGORIAS.map(c => /*#__PURE__*/React.createElement("option", {
    key: c,
    value: c
  }, c.charAt(0).toUpperCase() + c.slice(1)))), /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.inputNum,
      flex: 1
    },
    type: "number",
    placeholder: "Monto $",
    value: g.monto || "",
    onChange: e => setGasto(i, "monto", e.target.value)
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.input,
      marginBottom: 6
    },
    placeholder: "Descripción (opcional)",
    value: g.desc || "",
    onChange: e => setGasto(i, "desc", e.target.value)
  }), /*#__PURE__*/React.createElement("label", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 6,
      marginBottom: 6,
      cursor: "pointer"
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!g.esCredito,
    onChange: e => {
      const checked = e.target.checked;
      const nuevosGastos = (datos.gastos || []).map((g2, j) => j === i ? {
        ...g2,
        esCredito: checked,
        cat: checked ? "credito_soderia" : "otro"
      } : g2);
      setDatos(d => ({ ...d, gastos: nuevosGastos }));
    },
    style: { width: 15, height: 15, cursor: "pointer" }
  }), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 12, color: "var(--color-text-secondary)" }
  }, "💳 Es un crédito a favor (se recupera después)")), g.esCredito && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement("select", {
    style: {
      ...s.select,
      flex: 1
    },
    value: g.tipoEnvase || "sifon",
    onChange: e => setGasto(i, "tipoEnvase", e.target.value)
  }, [["sifon", "Sifón"], ["bidon10", "Bidón 10L"], ["bidon20", "Bidón 20L"], ["otro", "Otro"]].map(([k, l]) => /*#__PURE__*/React.createElement("option", {
    key: k,
    value: k
  }, l))), /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.inputNum,
      flex: 1
    },
    type: "number",
    placeholder: "Cantidad",
    value: g.cantidadEnvases || "",
    onChange: e => setGasto(i, "cantidadEnvases", e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      flex: 1,
      padding: "7px",
      borderRadius: 8,
      border: "none",
      background: "#0a2e1f",
      color: "#4dd9a0",
      fontSize: 12,
      fontWeight: 500,
      cursor: "pointer",
      opacity: !g.monto ? 0.5 : 1
    },
    disabled: !g.monto,
    onClick: () => {
      const nuevosGastos = (datos.gastos || []).map((g2, j) => j === i ? {
        ...g2,
        confirmado: true
      } : g2);
      if (g.esCredito && registrarCreditoSoderia) {
        registrarCreditoSoderia({
          monto: num(g.monto),
          tipo: g.tipoEnvase || "",
          cantidad: g.cantidadEnvases,
          fecha,
          nota: g.desc || ""
        });
      }
      setDatos(d => ({
        ...d,
        gastos: nuevosGastos
      }));
      onAutoGuardar && onAutoGuardar({
        ...datos,
        gastos: nuevosGastos
      });
    }
  }, "✓ Confirmar y guardar"), /*#__PURE__*/React.createElement("button", {
    style: s.btnDanger,
    onClick: () => delGasto(i)
  }, "✕")))),
  totalGastos > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0",
      borderTop: "0.5px solid var(--color-border-tertiary)",
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, "Total gastos extras"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-danger)"
    }
  }, "−", fmt(totalGastos))),
  /*#__PURE__*/React.createElement("div", {
    style: s.divider
  }),
  /*#__PURE__*/React.createElement("div", {
    // 2026-12-22: pedido de Guillermo — recuadro propio en verde clarito
    // para diferenciarlo del resto de las secciones de la planilla.
    style: {
      ...s.card,
      margin: "0 0 8px",
      padding: "14px 16px",
      background: "rgba(110,231,183,0.10)",
      borderLeft: "3px solid #6ee7b7"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "#6ee7b7",
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: "0.05em"
    }
  }, "Efectivo en mano"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, "Efectivo cobrado (contado)"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, fmt(cobEfectivoConExtra))), extraEfectivo > 0 && /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", padding: "0 0 4px" }
  }, /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)" }
  }, "incluye ", fmt(extraEfectivo), " de otro día")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-danger)"
    }
  }, "− Llenado de envases"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-danger)"
    }
  }, fmt(totalVentaLlenar))), totalGastos > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-danger)"
    }
  }, "− Gastos extras"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-danger)"
    }
  }, fmt(totalGastos))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "8px 0 2px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "Efectivo en mano"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 500,
      color: cobEfectivoConExtra - totalVentaLlenar - totalGastos >= 0 ? "var(--color-text-success)" : "var(--color-text-danger)"
    }
  }, fmt(cobEfectivoConExtra - totalVentaLlenar - totalGastos)))),
  cobTransBrutoConExtra > 0 && /*#__PURE__*/React.createElement("div", {
    // 2026-12-22: pedido de Guillermo — recuadro propio en ámbar, con el
    // detalle de cada transferencia (pendiente/confirmada) adentro.
    style: {
      ...s.card,
      margin: "0 0 8px",
      padding: "14px 16px",
      background: "rgba(245,185,66,0.14)",
      borderLeft: "3px solid #f5b942"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "#f5b942",
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: "0.05em"
    }
  }, "Transferencias"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, "Cobro de hoy ", /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)" }
  }, `(${transHoyCount} cobro${transHoyCount === 1 ? "" : "s"})`)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, fmt(cobTransBruto))), extraTrans > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, "Cobro de otro día ", /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)" }
  }, `(${transOtroDiaCount} cobro${transOtroDiaCount === 1 ? "" : "s"})`)), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, fmt(extraTrans))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0 2px",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "Monto total"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, fmt(cobTransBrutoConExtra))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)"
    }
  }, "Retención 2.5% (informativo)"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "var(--color-text-danger)"
    }
  }, "−", fmt(cobTransDesc + extraTransDesc))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0 2px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "Neto a acreditar"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 500,
      color: "var(--color-text-info)"
    }
  }, fmt(cobTransNetoConExtra))), (() => {
    // Transferencias puras del día + parte transferencia de pagos mixtos
    // (mismo fix de raíz: solo clientes propios de este día, nunca de otro)
    const mixtoTransDia = ventas.filter(v => v._esMixtoTrans && v.fechaKey === fecha && clientesDia.has(v.clienteId));
    // Pedido del usuario (2026-10-22): un cobro por transferencia de un
    // cliente de OTRO día (ventasExtraDia) no aparecía acá — no había forma
    // de confirmarlo ni se mandaba a Emma Control. Se agrega a la lista,
    // marcado como "otro día" (ver _otroDia en DetalleTransferencias). El
    // MONTO TOTAL de arriba (cobTransBruto/cobTransNeto) sigue sin sumarlo
    // — eso sigue siendo a propósito (ver ventasExtraDia más arriba), para
    // no duplicar plata entre días. El envío a Emma Control sí lo suma
    // aparte, más abajo en "Guardar planilla".
    const transExtraDia = ventasExtraDia.filter(v => v.pago === "transferencia").map(v => ({ ...v, _otroDia: true }));
    const mixtoTransExtraDia = ventas.filter(v => v._esMixtoTrans && v.fechaKey === fecha && !clientesDia.has(v.clienteId)).map(v => ({ ...v, _otroDia: true }));
    const transDelDia = [...todasVentasDia.filter(v => v.pago === "transferencia"), ...mixtoTransDia, ...transExtraDia, ...mixtoTransExtraDia];
    if (!transDelDia.length) return null;
    return /*#__PURE__*/React.createElement(DetalleTransferencias, {
      ventas: transDelDia,
      ventasPendTrans: ventasPendTrans,
      clientes: clientes,
      onConfirmarTransfer: onConfirmarTransfer,
      onEditarMontoCobro: onEditarMontoCobro,
      onEditarMontoVenta: onEditarMontoVenta,
      onPasarAEfectivo: onPasarAEfectivo
    });
  })()),
  /*#__PURE__*/React.createElement("div", {
    // 2026-12-22: pedido de Guillermo — recuadro propio en un rojo suave.
    style: {
      ...s.card,
      margin: "0 0 8px",
      padding: "14px 16px",
      background: "rgba(240,150,150,0.10)",
      borderLeft: "3px solid #e49a9a"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "#e49a9a",
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: "0.05em"
    }
  }, "Fiado pendiente"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, "Fiado del día"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, fmt(cobFiado))), cobSaldos > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "4px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, "− Cobros de saldos anteriores"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-success)"
    }
  }, "−", fmt(cobSaldos))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0 2px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "Fiado neto pendiente"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 500,
      color: fiadoNeto > 0 ? "var(--color-text-warning)" : "var(--color-text-success)"
    }
  }, fmt(Math.abs(fiadoNeto)), fiadoNeto < 0 ? " (a favor)" : ""))),
  todasVentasDia.length > 0 ? /*#__PURE__*/React.createElement(DetalleVentasDia, {
    ventas: todasVentasDia,
    clientes: clientes,
    noVisitas: noVisitas,
    dia: dia,
    fecha: fecha,
    productos: productos,
    todasLasVentas: todasLasVentas,
    onEditarVenta: onEditarVenta,
    onEliminarVenta: onEliminarVenta,
    onEditarCliente: onEditarCliente,
    onPerdidaCliente: onPerdidaCliente,
    onConfirmarTransfer: onConfirmarTransfer,
    onEditarMontoCobro: onEditarMontoCobro,
    onEditarMontoVenta: onEditarMontoVenta,
    onRegistrarNoVisita: onRegistrarNoVisita,
    onQuitarNoVisita: onQuitarNoVisita,
    onCargarVenta: onCargarVenta
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 8px",
      padding: "12px 16px",
      background: "var(--color-background-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-tertiary)"
    }
  }, "📋 Sin ventas registradas para este día")),
  ventasExtraDia.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 8px",
      background: "rgba(167,139,250,0.10)",
      padding: "14px 16px",
      // 2026-12-22: pedido de Guillermo — mismo violeta que "Detalle de
      // venta del día", para que las dos planillas desplegables de ventas
      // compartan color (y no se confundan con verde ni con azul).
      border: "1.5px solid #a78bfa"
    }
  }, /*#__PURE__*/React.createElement("div", {
    onClick: () => setMostrarExtraDia(v => !v),
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      cursor: "pointer",
      marginBottom: mostrarExtraDia ? 8 : 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "#a78bfa",
      textTransform: "uppercase",
      letterSpacing: "0.05em"
    }
  }, "📦 Ventas de otros días (", ventasExtraDia.length, ")"), /*#__PURE__*/React.createElement("div", {
    style: { display: "flex", alignItems: "center", gap: 6 }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "#a78bfa"
    }
  }, fmt(extraTotal)), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#a78bfa",
      fontSize: 14,
      display: "inline-block",
      transform: mostrarExtraDia ? "rotate(180deg)" : "rotate(0deg)"
    }
  }, "▾"))), mostrarExtraDia && /*#__PURE__*/React.createElement("div", {
    style: { marginTop: 4 }
  }, ventasExtraDia.map(v => {
    const c = (clientes || []).find(x => x.id === v.clienteId);
    const montoFila = v.pago === "fiado" ? (v.neto || 0) : (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
    // 2026-12-22: pedido de Guillermo — acá antes solo se veía nombre, día
    // y monto, sin decir qué compró, si pagó o le quedó debiendo, ni si
    // prestó/le devolvieron envases. Se agrega una 2da línea con hora +
    // forma de pago (+ si es transferencia, el mismo botón pendiente/
    // confirmada que ya existe en "Detalle de transferencias", para no
    // tener que ir a otra pantalla a marcarla) + productos o "Cobro de
    // deuda anterior" si fue puramente un cobro; y una 3ra línea si hubo
    // préstamo/devolución de envases (mismo ícono y texto que ya se usa en
    // la ficha del cliente).
    const esTransferFila = v.pago === "transferencia";
    const pagoTxt = v.pago === "contado" ? "💵 Efectivo" : esTransferFila ? "💳 Transferencia" : v.pago === "fiado" ? "📋 Fiado" : v.pago === "mixto_ef" ? "💵 Mixto (efectivo)" : v.pago === "mixto_tr" ? "💳 Mixto (transfer.)" : v.pago;
    const pagoColorFila = v.pago === "contado" ? "var(--color-text-success)" : esTransferFila ? "var(--color-text-info)" : v.pago === "fiado" ? "var(--color-text-warning)" : "var(--color-text-secondary)";
    const detalleTxtFila = (v.detalle || []).map(d => `${d.nombre} ×${d.cantidad}`).join(" · ");
    const envTxtFila = [...(v.envPrest || []).filter(e => Number(e.cant) > 0).map(e => `Prestó ${e.cant} ${e.prod}`), ...(v.envDev || []).filter(e => Number(e.cant) > 0).map(e => `Devolvió ${e.cant} ${e.prod}`)].join(" · ");
    // 2026-12-22: pedido de Guillermo — "más prolijo": separar en 3 líneas
    // en vez de un solo renglón largo. 1) nombre · día · hora, con el monto
    // a la derecha. 2) forma de pago + el pill pendiente/confirmada solos,
    // en su propia línea. 3) lo comprado (o "Cobro de deuda anterior") a la
    // izquierda y el préstamo/devolución de envases a la derecha, en la
    // misma línea.
    const hayLinea3 = !!(detalleTxtFila || v._esCobro || envTxtFila);
    return /*#__PURE__*/React.createElement("div", {
      key: v.id,
      style: {
        padding: "6px 0",
        borderBottom: "0.5px solid var(--color-border-tertiary)"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline"
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)"
      }
    }, c?.nombre || "Cliente", " ", /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-tertiary)"
      }
    }, "· ", c?.dia), v.hora && /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-tertiary)",
        fontSize: 11
      }
    }, " · ", v.hora)), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        fontWeight: 500,
        color: "var(--color-text-info)"
      }
    }, fmt(montoFila))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        marginTop: 4,
        fontSize: 11
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: pagoColorFila,
        fontWeight: 500
      }
    }, pagoTxt), esTransferFila && /*#__PURE__*/React.createElement("button", {
      style: {
        marginLeft: 6,
        fontSize: 9.5,
        fontWeight: 600,
        padding: "1px 6px",
        borderRadius: 4,
        border: "none",
        cursor: "pointer",
        background: v.transConfirmada ? "var(--color-background-success)" : "var(--color-background-warning)",
        color: v.transConfirmada ? "var(--color-text-success)" : "#f5b942"
      },
      title: v.transConfirmada ? "Transferencia confirmada — tocá para desmarcar" : "Tocá para confirmar transferencia",
      onClick: e => {
        e.stopPropagation();
        onConfirmarTransfer && onConfirmarTransfer(v.clienteId, v.id);
      }
    }, v.transConfirmada ? "✅ Confirmada" : "🔴 Pendiente")), hayLinea3 && /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 10,
        marginTop: 4,
        fontSize: 11
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-tertiary)"
      }
    }, v._esCobro ? /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#f5b942"
      }
    }, "💰 Cobro de deuda anterior") : detalleTxtFila), envTxtFila && /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-warning)",
        whiteSpace: "nowrap"
      }
    }, "🔁 ", envTxtFila)));
  }), extraEfectivo > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "3px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, "Contado"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-primary)"
    }
  }, fmt(extraEfectivo))), extraTrans > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "3px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, "Transfer."), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-info)"
    }
  }, fmt(extraTrans))), extraFiado > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "3px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, "Fiado"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-warning)"
    }
  }, fmt(extraFiado))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "8px 0 2px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "Total otros días"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 500,
      color: "var(--color-text-info)"
    }
  }, fmt(extraTotal))))),
  /*#__PURE__*/React.createElement("div", {
    // 2026-12-22: pedido de Guillermo — recuadro propio en plateado.
    style: {
      ...s.card,
      margin: "0 0 16px",
      padding: "14px 16px",
      background: "rgba(198,204,211,0.10)",
      borderLeft: "3px solid #c6ccd3"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "Ganancia neta del día"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 2
    }
  }, "Efectivo en mano + Transferencias netas")), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 22,
      fontWeight: 500,
      color: ganancia >= 0 ? "var(--color-text-success)" : "var(--color-text-danger)"
    }
  }, fmt(ganancia))), (extraEfectivo + extraTransNeto) > 0 && /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 4, textAlign: "right" }
  }, "incluye ", fmt(extraEfectivo + extraTransNeto), " de cobros de otro día"), datosVehiculoHoy && gastoVehiculoHoy > 0 && /*#__PURE__*/React.createElement("div", {
    style: { marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--color-border-tertiary)" }
  }, /*#__PURE__*/React.createElement("div", {
    style: { display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--color-text-secondary)" }
  }, /*#__PURE__*/React.createElement("span", null, "− ", pctGastoVehiculoHoy, "% gasto vehículo"), /*#__PURE__*/React.createElement("span", { style: { fontWeight: 700, color: "#f5b942" } }, fmt(gastoVehiculoHoy))), /*#__PURE__*/React.createElement("div", {
    style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }
  }, /*#__PURE__*/React.createElement("span", { style: { fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" } }, "Ganancia real del día"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 19, fontWeight: 800, color: gananciaRealHoy >= 0 ? "var(--color-text-success)" : "var(--color-text-danger)" }
  }, fmt(gananciaRealHoy))))),
  promocionesDia.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 16px",
      padding: "14px 16px",
      background: "var(--color-background-secondary)",
      cursor: "pointer"
    },
    onClick: () => setMostrarPromociones(v => !v)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, mostrarPromociones ? "▼" : "▶", " 🎁 Promociones (", promocionesDia.length, ")"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 2
    }
  }, "No suma a la ganancia ni al efectivo en mano")), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 500,
      color: "var(--color-text-secondary)"
    }
  }, fmt(promoTotalDia))), mostrarPromociones && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      paddingTop: 10,
      borderTop: "0.5px solid var(--color-border-tertiary)",
      display: "flex",
      flexDirection: "column",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: { display: "flex", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 13, color: "var(--color-text-secondary)" }
  }, "💵 Efectivo · ", promoEfectivoDia.length, promoEfectivoDia.length === 1 ? " cliente" : " clientes"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)" }
  }, fmt(promoEfectivoTotal))), /*#__PURE__*/React.createElement("div", {
    style: { display: "flex", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 13, color: "var(--color-text-secondary)" }
  }, "🔵 Transferencia · ", promoTransfDia.length, promoTransfDia.length === 1 ? " cliente" : " clientes"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)" }
  }, fmt(promoTransfTotal))))),
  (() => {
    // Pedido del usuario: ver el movimiento de envases del día (prestado,
    // devuelto, perdido, retirado, cliente nuevo) directamente en la
    // planilla de siempre, SIN tener que entrar al flujo de "Cerrar el
    // día" — antes esta tarjeta sólo existía adentro de ese flujo
    // (gateado por mostrarCierre, con un return temprano), así que una
    // vez cerrado el día (o si autoCierre no la disparaba) no se veía
    // en ningún lado. Reusa los mismos datos ya calculados más arriba
    // (prestadosDia/devueltosDia/rotosDia/fugadosDia/retiradosDia/
    // altaClienteDia/fijoCorregidoDia/devueltosFijoDia), filtrados por "fecha" (la de
    // esta planilla), para que coincida con la tarjeta del cierre.
    // OJO: acá se muestra en UNIDADES para los 4 productos (antes el Sifón
    // se dividía por CAJON=6, como en la pantalla de Cierre) — pedido del
    // usuario: "la parte de arriba no coincide con lo de abajo". El detalle
    // por cliente, más abajo, siempre mostró unidades (así vienen
    // envPrest/envDev), así que dividir el Sifón acá arriba hacía que la
    // tabla y el detalle no coincidieran nunca para ese producto.
    const dv = (pk, n) => n;
    // Detalle por cliente — pedido del usuario: "que se vea quien fue el
    // que devolvio y a quien se le presto", no solo el total agregado.
    const porClienteEnv = {};
    const addMovCliente = (nombre, tipo, texto) => {
      const key = (nombre || "").trim() || "Sin nombre";
      if (!porClienteEnv[key]) porClienteEnv[key] = { prestado: [], devuelto: [] };
      porClienteEnv[key][tipo].push(texto);
    };
    // 1) Préstamos/devoluciones de una visita normal (ventas de hoy)
    ventas.forEach(v => {
      (v.envPrest || []).forEach(e => {
        const cant = Number(e.cant) || 0;
        if (cant > 0) addMovCliente(v.cliente, "prestado", `${cant} ${e.prod}`);
      });
      (v.envDev || []).forEach(e => {
        const cant = Number(e.cant) || 0;
        if (cant > 0) addMovCliente(v.cliente, "devuelto", `${cant} ${e.prod}`);
      });
    });
    // 2) Correcciones de Fijo (✏️ Envases → Fijos) — quedan en movStock,
    // con el nombre del cliente al final de la nota.
    (movStock || []).forEach(m => {
      if (m.tipo !== "ajuste" || (m.fecha || "").slice(0, 10) !== fecha) return;
      if (!(m.nota || "").startsWith("Envases fijos de cliente")) return;
      const nombre = (m.nota.split(" — ")[1] || "").trim();
      if (!nombre) return;
      Object.keys(skToPl).forEach(sk => {
        const d = Number(m.detalle?.[sk]) || 0;
        if (!d) return;
        const pk = skToPl[sk];
        const lbl = PROD_LBL[pk];
        if (d < 0) addMovCliente(nombre, "prestado", `${-d} ${lbl} (fijo)`);else addMovCliente(nombre, "devuelto", `${d} ${lbl} (fijo)`);
      });
    });
    // 3) Dispenser (comodato aparte — ver registrarDispMov en 14-app.js)
    (dispMovs || []).forEach(m => {
      const nombre = m.clienteNombre;
      if (!nombre || !m.delta) return;
      if (m.delta > 0) addMovCliente(nombre, "prestado", `${m.delta} Dispenser`);else addMovCliente(nombre, "devuelto", `${-m.delta} Dispenser`);
    });
    // 4) Bajas de cliente con retiro total de envases
    (movStock || []).forEach(m => {
      if (m.tipo !== "retiro" || (m.fecha || "").slice(0, 10) !== fecha) return;
      const nombre = (m.nota || "").replace("Cliente retirado:", "").trim();
      if (!nombre) return;
      const partes = Object.keys(skToPl).map(sk => {
        const d = Number(m.detalle?.[sk]) || 0;
        return d ? `${d} ${PROD_LBL[skToPl[sk]]}` : null;
      }).filter(Boolean);
      if (partes.length) addMovCliente(nombre, "devuelto", `${partes.join(", ")} (baja de cliente)`);
    });
    const nombresConMovEnv = nombresConMovDe(porClienteEnv);
    const { prestadoMostrado, devueltoMostrado } = sumarMostradoPorCliente(porClienteEnv, nombresConMovEnv);
    return /*#__PURE__*/React.createElement("div", {
      style: { ...s.card, margin: "0 0 16px", padding: "14px 16px" }
    }, /*#__PURE__*/React.createElement("div", {
      // 2026-12-22: pedido de Guillermo — la tarjeta entera, desplegable,
      // aparte del desplegable de "Detalle por cliente" que ya tenía.
      onClick: () => setMostrarMovEnv(v => !v),
      style: { display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", marginBottom: mostrarMovEnv ? 4 : 0 }
    }, /*#__PURE__*/React.createElement("span", {
      style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" }
    }, "📋 Movimiento de envases de hoy"), /*#__PURE__*/React.createElement("span", {
      style: { color: "var(--color-text-tertiary)", fontSize: 14, display: "inline-block", transform: mostrarMovEnv ? "rotate(180deg)" : "rotate(0deg)" }
    }, "▾")), mostrarMovEnv && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
      style: { fontSize: 11, color: "var(--color-text-tertiary)", margin: "0 0 8px" }
    }, "Prestado, devuelto (incluye retiros con envases), rotos, fugados, altas y correcciones de fijo del día — tocá cualquier número para corregirlo."), /*#__PURE__*/React.createElement("div", {
      style: { display: "grid", gridTemplateColumns: "1.05fr 0.85fr 0.85fr 0.7fr 0.75fr 0.85fr 0.8fr", gap: 3, fontSize: 9, color: "var(--color-text-tertiary)", marginBottom: 4 }
    }, /*#__PURE__*/React.createElement("span", null), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Prestado"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Devuelto"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Rotos"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Fugados"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Cliente nuevo"), /*#__PURE__*/React.createElement("span", { style: { textAlign: "center" } }, "Fijo nuevo")), movLabels.map(([label, pk]) => {
      return /*#__PURE__*/React.createElement("div", {
        key: pk,
        style: { display: "grid", gridTemplateColumns: "1.05fr 0.85fr 0.85fr 0.7fr 0.75fr 0.85fr 0.8fr", gap: 3, alignItems: "center", padding: "5px 0", borderTop: "0.5px solid var(--color-border-tertiary)" }
      }, /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, color: "var(--color-text-primary)" } }, label), celdaEnv(pk, "prestado", envVal(pk, "prestado", prestadoMostrado[pk])), celdaEnv(pk, "devuelto", envVal(pk, "devuelto", devueltoMostrado[pk])), celdaEnv(pk, "rotos", envVal(pk, "rotos", rotosDia[pk])), celdaEnv(pk, "fugados", envVal(pk, "fugados", fugadosDia[pk])), celdaEnv(pk, "clienteNuevo", envVal(pk, "clienteNuevo", altaClienteDia[pk])), celdaEnv(pk, "fijoNuevo", envVal(pk, "fijoNuevo", fijoCorregidoDia[pk])));
    }), nombresConMovEnv.length > 0 && /*#__PURE__*/React.createElement("div", {
      style: { margin: "10px 0 0", borderRadius: 12, overflow: "hidden", border: "1.5px solid #185FA5", background: "var(--color-background-info)" }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setMostrarDetalleClientesEnv(v => !v),
      style: { width: "100%", padding: "12px 16px", background: "none", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", textAlign: "left" }
    }, /*#__PURE__*/React.createElement("div", {
      style: { display: "flex", alignItems: "center", gap: 8 }
    }, /*#__PURE__*/React.createElement("span", {
      style: { fontSize: 16 }
    }, "👥"), /*#__PURE__*/React.createElement("span", {
      style: { fontSize: 13, fontWeight: 500, color: "var(--color-text-info)" }
    }, "Detalle por cliente"), /*#__PURE__*/React.createElement("span", {
      style: { fontSize: 11, color: "var(--color-text-tertiary)" }
    }, nombresConMovEnv.length, " cliente", nombresConMovEnv.length === 1 ? "" : "s")), /*#__PURE__*/React.createElement("span", {
      style: { color: "var(--color-text-info)", fontSize: 14, display: "inline-block", transform: mostrarDetalleClientesEnv ? "rotate(180deg)" : "rotate(0deg)" }
    }, "▾")), mostrarDetalleClientesEnv && /*#__PURE__*/React.createElement("div", {
      style: { padding: "0 16px 12px" }
    }, nombresConMovEnv.map(nombre => {
      const mov = movForCliente(porClienteEnv, nombre);
      return /*#__PURE__*/React.createElement("div", {
        key: nombre,
        style: { padding: "6px 0", borderTop: "0.5px solid var(--color-border-tertiary)" }
      }, /*#__PURE__*/React.createElement("div", {
        style: { fontSize: 12, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 2 }
      }, nombre), /*#__PURE__*/React.createElement("div", {
        style: { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }
      }, ...chipsListaEnv(nombre, "prestado", mov.prestado), ...chipsListaEnv(nombre, "devuelto", mov.devuelto)));
    }).concat([renderAgregarCliente(porClienteEnv), renderAgregarPerdida()])))));
  })(),
  /*#__PURE__*/React.createElement("button", {
    style: s.btnPrimary,
    onClick: () => {
      // Enviar a Emma Control los valores NETOS que se ven en esta pantalla:
      // efectivo en mano (ya descontado el llenado de envases — costo que
      // Emma Control no ve de otra forma) y transferencia neta (ya
      // descontada la retención 2.5%). Los gastos extras se mandan aparte
      // como registros propios (igual que antes) — por eso NO se restan acá
      // también del efectivo, para no descontarlos dos veces en Emma Control.
      // Se reenvía cada vez que se guarda la planilla: los ids son fijos por
      // día (lc_ing_ef_<fecha> y lc_ing_tr_<fecha>), así que sobrescriben el
      // registro anterior en vez de duplicar. El efectivo y la transferencia
      // van como DOS registros separados, cada uno con su método, para que Emma
      // Control impute bien cada forma de cobro.
      enviarIngresosAControl(true);
      onGuardar({...datos, efectivo: String(Math.round(cobEfectivo)), fiado: String(Math.round(cobFiado)), retenciones: String(cobTransDesc)});
    }
  }, "Guardar planilla"),
  !yaCerrado ? /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      padding: "14px",
      borderRadius: 10,
      border: "2px solid #f5b942",
      background: "#2e1f06",
      color: "#f5b942",
      fontSize: 15,
      fontWeight: 600,
      cursor: "pointer",
      marginTop: 10
    },
    onClick: () => setMostrarCierre(true)
  }, "🔒 Cerrar el día y actualizar stock") : /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "12px",
      borderRadius: 10,
      background: "rgba(29,158,117,0.15)",
      color: "#4dd9a0",
      fontSize: 13,
      fontWeight: 500,
      marginTop: 10
    }
  }, "✅ Día cerrado — stock actualizado")));
}
function InicioReparto({
  dia,
  fecha,
  planilla,
  productos,
  cargasDia,
  stock,
  onGuardar,
  onVolver
}) {
  const prodKeys = Object.fromEntries(productosDeCarga(productos).map(p => [p.nombre, claveCargaDeProducto(p)]));
  const CAJON = 6; // sifones por cajón
  const [llenos, setLlenos] = useState(() => {
    const precarga = (cargasDia || CARGA_DIA_DEFAULT)[dia] || CARGA_DIA_DEFAULT[dia] || {};
    const m = {};
    productos.forEach(p => {
      const k = prodKeys[p.nombre];
      if (k) m[k] = planilla?.productos?.[k]?.llenos || precarga[k] || "";
    });
    return m;
  });
  const yaIniciado = planilla?.iniciado;
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: `Inicio del reparto · ${dia}`,
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 16px",
      background: "var(--color-background-info)",
      border: "0.5px solid var(--color-border-info)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-info)",
      marginBottom: 4
    }
  }, "📅 ", dia, " · ", fecha ? new Date(fecha + 'T12:00:00').toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }) : ""), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)"
    }
  }, yaIniciado ? "Podés modificar las cantidades iniciales si hay un error." : "Ingresá la cantidad de envases llenos con los que salís hoy.")), /*#__PURE__*/React.createElement("span", {
    style: {
      ...s.sectionTitle,
      padding: "0 0 10px"
    }
  }, "Envases llenos al salir"), productos.map(p => {
    const k = prodKeys[p.nombre];
    if (!k) return null;
    const sk = claveStockDeProducto(p);
    const necesario = Number(llenos[k]) || 0;
    const disponibleLleno = stock?.soderia?.[sk] || 0;
    const disponibleVacio = stock?.soderia_vacios?.[sk] || 0;
    const faltanLlenar = Math.max(0, necesario - disponibleLleno);
    const unidadRef = k === "soda" ? "cajones" : "unidades";
    const divRef = n => k === "soda" ? Math.ceil(n / CAJON) : n;
    return /*#__PURE__*/React.createElement("div", {
      key: p.id,
      style: {
        ...s.card,
        margin: "0 0 10px"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between"
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 15,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, p.nombre), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)"
      }
    }, fmt(p.precio), " c/u")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 10
      }
    }, /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btn,
        padding: "6px 18px",
        fontSize: 22,
        lineHeight: 1
      },
      onClick: () => setLlenos(l => ({
        ...l,
        [k]: Math.max(0, (Number(l[k]) || 0) - (k === "soda" ? CAJON : 1))
      }))
    }, k === "soda" ? "-caj" : "-"), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "center",
        minWidth: 50
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 26,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, llenos[k] || 0), k === "soda" && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 10,
        color: "var(--color-text-tertiary)"
      }
    }, Math.floor((llenos[k] || 0) / CAJON), "caj+", (llenos[k] || 0) % CAJON, "un")), /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btn,
        padding: "6px 18px",
        fontSize: 22,
        lineHeight: 1
      },
      onClick: () => setLlenos(l => ({
        ...l,
        [k]: (Number(l[k]) || 0) + (k === "soda" ? CAJON : 1)
      }))
    }, k === "soda" ? "+caj" : "+"))), faltanLlenar > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 8,
        paddingTop: 8,
        borderTop: "0.5px solid var(--color-border-tertiary)",
        fontSize: 11,
        fontWeight: 600,
        color: "var(--color-text-warning)",
        textAlign: "center"
      }
    }, faltanLlenar <= disponibleVacio ? `⚠ Necesitás hacer llenar ${divRef(faltanLlenar)} ${unidadRef} (sodería tiene ${divRef(disponibleLleno)} llenos)` : `⚠ Faltan ${divRef(faltanLlenar - disponibleVacio)} ${unidadRef} — no hay suficientes vacíos para llenar (sodería tiene ${divRef(disponibleLleno)} llenos y ${divRef(disponibleVacio)} vacíos)`));
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "12px 0 20px",
      background: "var(--color-background-secondary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)",
      marginBottom: 6
    }
  }, "Total envases cargados"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 28,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, Object.values(llenos).reduce((a, v) => a + (Number(v) || 0), 0))), /*#__PURE__*/React.createElement("button", {
    style: s.btnPrimary,
    onClick: () => {
      const nuevaPlanilla = {
        ...(planilla || planillaDiaVacia()),
        iniciado: true,
        productos: {
          ...(planilla?.productos || {}),
          ...Object.fromEntries(Object.entries(llenos).map(([k, v]) => [k, {
            ...(planilla?.productos?.[k] || {}),
            llenos: v
          }]))
        }
      };
      onGuardar(nuevaPlanilla, true);
    }
  }, yaIniciado ? "Actualizar y continuar →" : "🚀 Iniciar y descontar de sodería")), stock?.soderia && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "10px 14px 0",
      background: "var(--color-background-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-secondary)",
      marginBottom: 8
    }
  }, "Stock actual · Sodería"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 16
    }
  }, productosDeCarga(productos).map(p => { const sk = claveStockDeProducto(p); return [p.nombre.replace(" 1.5L", ""), stock?.soderia?.[sk] || 0, stock?.soderia_vacios?.[sk] || 0]; }).map(([l, lleno, vacio]) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, l), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 500,
      color: lleno > 0 ? "var(--color-text-primary)" : "var(--color-text-danger)"
    }
  }, lleno || 0, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontWeight: 400,
      color: "var(--color-text-tertiary)"
    }
  }, " lleno")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-secondary)"
    }
  }, vacio || 0, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontWeight: 400,
      color: "var(--color-text-tertiary)"
    }
  }, " vacío")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 600,
      color: "var(--color-text-info)",
      marginTop: 2
    }
  }, "= ", lleno + vacio, " total"))))));
}

// ── Atajo: Planilla de los últimos días (lun-vie) sin pasar por Clientes ──
function AtajoPlanillaSemana({
  planillas,
  ventas,
  clientes,
  noVisitas,
  onSeleccionar,
  onMandarCobrosViejosEC,
  onMarcarCobrosYaRegistradosEC,
  onIrResumenOtroDia,
  onVolver
}) {
  // Pedido 13/12/2026: opción "Cobros fuera de su día" dentro de Planillas.
  const [verCobrosFuera, setVerCobrosFuera] = useState(false);
  if (verCobrosFuera) return /*#__PURE__*/React.createElement(CobrosFueraDelDia, {
    planillas: planillas,
    ventas: ventas,
    clientes: clientes,
    onMandarViejosEC: onMandarCobrosViejosEC,
    onMarcarYaRegistrados: onMarcarCobrosYaRegistradosEC,
    onVolver: () => setVerCobrosFuera(false)
  });
  const DIAS_NOMBRE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const dias5 = [];
  const hoy0 = new Date();
  hoy0.setHours(0, 0, 0, 0);
  const cur = new Date();
  cur.setHours(0, 0, 0, 0);
  while (dias5.length < 5) {
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6) {
      const fechaKeyNominal = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
      const diaNombre = DIAS_NOMBRE[dow];
      // BUG REPORTADO 2026-10-17: si el reparto de este día se terminó en
      // otra fecha real (ej. el viernes arrastrado y cerrado el sábado),
      // esta tarjeta seguía mirando la fecha nominal (el viernes calendario)
      // y mostraba todo vacío/"Sin iniciar" — los datos reales quedaron
      // guardados bajo la fecha en que efectivamente se hizo, otra
      // planilla, inencontrable desde acá. Se busca la fecha real más
      // nueva (desde la nominal en adelante) donde haya quedado algo
      // cargado para este día, y se usa esa en vez de la nominal.
      // BUG REPORTADO 2026-10-17: acá también se buscaba por cualquier
      // venta/marca suelta con este día (no sólo por planilla real) — una
      // venta puntual a un cliente de Miércoles hecha desde Gestión otro
      // día (ver fix en 14-app.js) terminaba mostrando "Miércoles" fechado
      // ese otro día, mezclado con lo real. Pedido del usuario: sólo
      // cuentan planillas reales (las crea "Inicio del reparto").
      let fechaKeyReal = null;
      Object.keys(planillas || {}).forEach(k => {
        if (k.indexOf(diaNombre + "_") === 0) {
          const fk = k.slice(diaNombre.length + 1);
          if (fk >= fechaKeyNominal && (!fechaKeyReal || fk > fechaKeyReal)) fechaKeyReal = fk;
        }
      });
      const fechaKey = fechaKeyReal || fechaKeyNominal;
      dias5.push({
        fecha: fechaKey === fechaKeyNominal ? new Date(cur) : new Date(fechaKey + "T12:00:00"),
        fechaKey,
        dia: diaNombre
      });
    }
    cur.setDate(cur.getDate() - 1);
  }
  // Mostrar siempre en orden Lunes -> Viernes (no por cercanía a hoy)
  const ORDEN_DIA = {
    "Lunes": 1,
    "Martes": 2,
    "Miércoles": 3,
    "Jueves": 4,
    "Viernes": 5
  };
  dias5.sort((a, b) => ORDEN_DIA[a.dia] - ORDEN_DIA[b.dia]);
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: "Planilla · Últimos días",
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "0 16px 4px",
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, "Tocá una fecha para ir directo a su planilla."), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "8px 16px",
      display: "flex",
      flexDirection: "column",
      gap: 8
    }
  }, dias5.map(({
    fecha,
    fechaKey,
    dia
  }) => {
    const pl = (planillas || {})[`${dia}_${fechaKey}`];
    // El cierre deja DOS marcas: `_diaCerrado` en la planilla (sincroniza a la
    // nube) y una en localStorage, que confirmarCierre escribe de inmediato.
    // La pantalla de la planilla mira las dos (su `yaCerrado`); esta tarjeta
    // miraba sólo `_diaCerrado`, así que un día ya cerrado acá seguía
    // apareciendo abierto si el guardado de la planilla no llegó a persistir
    // (falló, o un merge de la nube lo pisó). Ahora mira las mismas dos.
    const cerradaEnPlanilla = !!(pl && pl._diaCerrado);
    const cerradaLocal = (() => {
      try {
        return !!localStorage.getItem(`cierre_${dia}_${fechaKey}`);
      } catch {
        return false;
      }
    })();
    const cerrada = cerradaEnPlanilla || cerradaLocal;
    // Se cerró en este dispositivo pero la planilla no guardó la marca: el día
    // está cerrado de hecho, pero en otro dispositivo se va a seguir viendo abierto.
    const cierreNoRegistrado = cerradaLocal && !cerradaEnPlanilla;
    const iniciada = !!(pl && pl.iniciado);
    // Mismo arreglo del 19/11/2026 que en estadoPorDia más arriba: excluir
    // de "pendientes" a los clientes quincenales que esta fecha puntual no
    // les toca -- sino "faltan X clientes por atender" los sigue contando
    // aunque la app ya sepa que no corresponde visitarlos.
    const noLeTocaQuincenalHist = c => {
      if (c.frecuencia !== "quincenal") return false;
      const reales = (ventas || []).filter(v => v.clienteId === c.id && !v._esCobro && !v._esAjuste && !v._esAjusteEnvases && !v._esCambio && !v._esMixtoTrans && v.fechaKey);
      if (!reales.length) return false;
      const ultimaFk = reales.reduce((a, v) => v.fechaKey > a ? v.fechaKey : a, reales[0].fechaKey);
      const diasDesde = Math.floor((new Date(fechaKey + "T12:00:00") - new Date(ultimaFk + "T12:00:00")) / 86400000);
      return diasDesde < 10;
    };
    const clientesDia = (clientes || []).filter(c => c.dia === dia && !noLeTocaQuincenalHist(c));
    const totalClientes = clientesDia.length;
    const esPasado = fecha.getTime() < hoy0.getTime();
    // BUG 2026-10-17: antes filtraba sólo por fechaKey, sin exigir que la
    // venta/marca sea realmente DE ESE día (v.dia). Si dos días terminan
    // compartiendo la misma fecha real (ej. se tocó la planilla propia de
    // Miércoles el mismo jueves que se hizo la de Jueves), un cliente de
    // Miércoles visitado en otro momento contaminaba el conteo de Jueves
    // y viceversa. Ahora exige fecha Y día — cada conteo sólo ve lo suyo.
    const ventaIdsDia = new Set((ventas || []).filter(v => v.fechaKey === fechaKey && v.dia === dia).map(v => v.clienteId));
    const noVisitaIdsDia = new Set((noVisitas || []).filter(n => n.fecha === fechaKey && n.dia === dia).map(n => n.clienteId));
    // Pedido de Guillermo (29/12/2026): si este día se agregó manualmente a
    // OTRA sesión ("Hacer otro reparto", ver _origenDia/_origenFecha en
    // registrarVenta de 14-app.js), esos clientes SÍ fueron atendidos de
    // verdad -- a diferencia del bug de contaminación del 2026-10-17 (una
    // venta suelta con el día pisado por error), acá _origenDia/_origenFecha
    // son un tag explícito que solo pone esa función, nunca una venta
    // normal -- separado de ventaIdsDia para no tocar ese fix.
    // 29/12/2026, 2do pedido de Guillermo: contar por CLIENTE, no por la
    // marca _origenDia (esa marca sólo la pone "Hacer otro reparto" -- una
    // venta cargada por cualquier otro camino a un cliente de este día
    // tiene que contar igual).
    const idsClientesDiaAtajo = new Set(clientesDia.map(c => c.id));
    const entregadoOtroDiaAtajo = {};
    ventas.filter(v => idsClientesDiaAtajo.has(v.clienteId) && v.fechaKey >= fechaKey && !(v.dia === dia && v.fechaKey === fechaKey)).forEach(v => {
      const key = `${v.dia}_${v.fechaKey}`;
      if (!entregadoOtroDiaAtajo[key]) entregadoOtroDiaAtajo[key] = { dia: v.dia, fechaKey: v.fechaKey, clienteIds: new Set() };
      entregadoOtroDiaAtajo[key].clienteIds.add(v.clienteId);
    });
    const gruposOtroDiaAtajo = Object.values(entregadoOtroDiaAtajo);
    const ventaIdsOtroDiaAtajo = new Set(gruposOtroDiaAtajo.flatMap(g => [...g.clienteIds]));
    // VISITADOS: clientes ÚNICOS del día con alguna venta registrada. Se cuenta
    // por cliente y no por registro de venta a propósito: un cliente que no
    // compró pero pagó deuda vieja SÍ fue visitado (queda como venta _esCobro),
    // y un mismo cliente puede tener varios registros el mismo día (venta +
    // cobro, o la parte-transferencia de un pago mixto) sin ser dos visitas.
    const visitados = clientesDia.filter(c => ventaIdsDia.has(c.id) || ventaIdsOtroDiaAtajo.has(c.id)).length;
    const resueltoOtroDia = gruposOtroDiaAtajo.length > 0 && !iniciada;
    // Marcados: no compraron pero quedaron registrados (no estaba / no quiso / salteado).
    const marcados = clientesDia.filter(c => !ventaIdsDia.has(c.id) && noVisitaIdsDia.has(c.id)).length;
    // Pendientes: ni venta ni marca — son los que faltó atender o marcar antes de cerrar.
    const pendientes = clientesDia.filter(c => !ventaIdsDia.has(c.id) && !noVisitaIdsDia.has(c.id));
    const sinCerrar = esPasado && iniciada && !cerrada;
    // Causa concreta por la que el día quedó sin cerrar.
    const causaSinCierre = pendientes.length > 0 ? `⚠️ No se cerró porque faltan ${pendientes.length} cliente${pendientes.length === 1 ? "" : "s"} por atender o marcar` : `⚠️ No se cerró: ${visitados} visitados + ${marcados} marcados, pero nunca se confirmó el cierre`;
    const label = fecha.toLocaleDateString("es-AR", {
      weekday: "short",
      day: "numeric",
      month: "short"
    });
    return /*#__PURE__*/React.createElement("div", {
      key: fechaKey + "_" + dia,
      role: "button",
      // Pedido de Guillermo (29/12/2026): si este día ya se resolvió entero
      // dentro de otra sesión (ver resueltoOtroDia más arriba) y nunca tuvo
      // su propia planilla, ir al resumen de solo lectura en vez de abrir
      // una "Planilla" vacía para un día que nunca arrancó.
      onClick: () => resueltoOtroDia ? onIrResumenOtroDia(dia, fechaKey, gruposOtroDiaAtajo) : onSeleccionar(fechaKey, dia),
      style: {
        ...s.card,
        margin: 0,
        textAlign: "left",
        cursor: "pointer",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "13px 14px"
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 15,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, dia), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-tertiary)",
        marginTop: 2,
        textTransform: "capitalize"
      }
    }, label, totalClientes ? ` · ${visitados}/${totalClientes} visitados` : ""), resueltoOtroDia && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: "#ff8a1e",
        marginTop: 2
      }
    }, "📦 Atendido el ", gruposOtroDiaAtajo.map(g => `${g.dia.toLowerCase()} ${new Date(g.fechaKey + "T12:00:00").toLocaleDateString("es-AR", { day: "numeric", month: "short" })}`).join(" y ")), cierreNoRegistrado && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: "var(--color-text-tertiary)",
        marginTop: 2
      }
    }, "Cerrada en este dispositivo (no quedó guardada en la planilla)"), sinCerrar && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: "var(--color-text-danger)",
        marginTop: 2
      }
    }, causaSinCierre), sinCerrar && /*#__PURE__*/React.createElement("button", {
      onClick: e => {
        e.stopPropagation();
        onSeleccionar(fechaKey, dia);
      },
      style: {
        marginTop: 6,
        fontSize: 12,
        fontWeight: 600,
        padding: "5px 12px",
        borderRadius: 8,
        border: "none",
        cursor: "pointer",
        background: "var(--color-accent)",
        color: "#fff"
      }
    }, "Cerrar día")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 8
      }
    }, resueltoOtroDia ? /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        padding: "3px 8px",
        borderRadius: 20,
        background: "rgba(255,138,30,0.18)",
        color: "#ff8a1e"
      }
    }, "✅ Atendido") : cerrada ? /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        padding: "3px 8px",
        borderRadius: 20,
        background: "var(--color-background-success)",
        color: "var(--color-text-success)"
      }
    }, "Cerrada ✓") : sinCerrar ? /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        padding: "3px 8px",
        borderRadius: 20,
        background: "var(--color-background-danger)",
        color: "var(--color-text-danger)"
      }
    }, "Sin cerrar ⚠️") : iniciada ? /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        padding: "3px 8px",
        borderRadius: 20,
        background: "var(--color-background-warning)",
        color: "var(--color-text-warning)"
      }
    }, "En curso") : /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: "var(--color-text-tertiary)"
      }
    }, "Sin iniciar"), /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-tertiary)"
      }
    }, "→")));
  })), /*#__PURE__*/React.createElement(BotonCobrosFueraDelDia, {
    planillas: planillas,
    ventas: ventas,
    onAbrir: () => setVerCobrosFuera(true)
  }));
}
// ── "Cobros fuera de su día" (pedido de Guillermo, 13/12/2026) ─────────────
// Opción dentro de Planillas: los pagos de deudas que NO se cargaron durante
// el reparto (casi siempre transferencias), cargados el día que el cliente
// pagó de verdad (desde la ficha del cliente o Fiados pendientes). Se agrupan
// por la fecha en que te pagaron, haya habido reparto ese día o no. En los
// días sin reparto también se suman las ventas sueltas cobradas, porque no
// tienen otra planilla donde verse. Solo lectura, no guarda nada.
const COBROS_FUERA_DIAS = 30;
function calcCobrosFueraDelDia(planillas, ventas, clientes, repartoId) {
  const desde = new Date();
  desde.setHours(0, 0, 0, 0);
  desde.setDate(desde.getDate() - (COBROS_FUERA_DIAS - 1));
  const desdeKey = desde.toLocaleDateString("en-CA");
  // Clave de planilla: "Dia_AAAA-MM-DD" (o "Dia_AAAA-MM-DD_reparto" en Multi).
  const fechasConPlanilla = new Set();
  Object.keys(planillas || {}).forEach(k => {
    if (!planillas[k] || !planillas[k].iniciado) return;
    const m = k.match(/_(\d{4}-\d{2}-\d{2})(?:_(.+))?$/);
    if (!m) return;
    if (repartoId && m[2] && String(m[2]) !== String(repartoId)) return;
    fechasConPlanilla.add(m[1]);
  });
  const diaDeCliente = {};
  (clientes || []).forEach(c => {
    if (c && c.id != null) diaDeCliente[c.id] = c.dia;
  });
  const montoV = v => (v.pagadoNum != null ? v.pagadoNum : v.neto) || 0;
  const porFecha = {};
  // Cobro hecho el mismo día de ruta del cliente, con planilla ese día (ej.
  // cliente marcado "no quiso" que igual pagó el saldo antes del cierre,
  // pedido 13/12/2026): no es fuera de su día, entra en esa planilla. Se
  // saca de la lista; si es viejo queda aparte por si la planilla de ese día
  // se mandó a Emma Control antes del cobro.
  const NOMBRE_DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const enSuDiaViejos = [];
  let ef = 0,
    tr = 0,
    cant = 0;
  (ventas || []).forEach(v => {
    if (!v || !v.fechaKey || v.fechaKey < desdeKey) return;
    if (v._esAjuste || v._esAjusteEnvases || v._esCambio || v._esMixtoTrans || v.pago === "fiado") return;
    const conReparto = fechasConPlanilla.has(v.fechaKey);
    if (!v._esCobro && conReparto) return;
    const esMixto = v.pago === "mixto" || v.pago === "contado" && (Number(v.montoTrans) || 0) > 0;
    const e = esMixto ? Number(v.montoEfec) || 0 : v.pago === "contado" ? montoV(v) : 0;
    const t = v.pago === "transferencia" ? montoV(v) : esMixto ? Number(v.montoTrans) || 0 : 0;
    if (e + t <= 0) return;
    const diaCli = v.dia || diaDeCliente[v.clienteId] || "";
    if (v._esCobro && conReparto && diaCli && diaCli === NOMBRE_DIA[new Date(v.fechaKey + "T12:00:00").getDay()]) {
      if (!v._ecAparte && !v._ecYaRegistrado) enSuDiaViejos.push({
        id: v.id,
        cliente: v.cliente || "Cliente",
        diaCliente: diaCli,
        ef: e,
        tr: t,
        pendiente: v.pago === "transferencia" && !v.transConfirmada,
        esCobro: true,
        viejo: true,
        enSuDia: true,
        fecha: v.fechaKey,
        conReparto,
        t: Number(v.id) > 1600000000000 ? Number(v.id) : null
      });
      return;
    }
    const f = porFecha[v.fechaKey] || (porFecha[v.fechaKey] = {
      ef: 0,
      tr: 0,
      conReparto,
      items: []
    });
    f.ef += e;
    f.tr += t;
    ef += e;
    tr += t;
    cant++;
    f.items.push({
      id: v.id,
      cliente: v.cliente || "Cliente",
      diaCliente: v.dia || diaDeCliente[v.clienteId] || "",
      ef: e,
      tr: t,
      pendiente: v.pago === "transferencia" && !v.transConfirmada,
      esCobro: !!v._esCobro,
      // Cobro cargado antes del envío automático (sin `_ecAparte`): solo
      // llegó a Emma Control si quedó dentro de una planilla mandada después.
      viejo: !!v._esCobro && !v._ecAparte && !v._ecYaRegistrado,
      yaRegistrado: !!v._esCobro && !v._ecAparte && !!v._ecYaRegistrado,
      fecha: v.fechaKey,
      conReparto,
      t: Number(v.id) > 1600000000000 ? Number(v.id) : null
    });
  });
  const fechas = Object.keys(porFecha).sort((a, b) => b.localeCompare(a));
  return {
    porFecha,
    fechas,
    ef,
    tr,
    cant,
    enSuDiaViejos
  };
}

// Botón al pie de "Planilla · Últimos días" que abre la vista.
function BotonCobrosFueraDelDia({
  planillas,
  ventas,
  repartoId,
  onAbrir
}) {
  const r = calcCobrosFueraDelDia(planillas, ventas, null, repartoId);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "4px 16px 16px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: 0,
      padding: "12px 14px",
      cursor: "pointer",
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8
    },
    onClick: onAbrir
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      color: "var(--color-text-primary)"
    }
  }, "💸 Cobros fuera de su día"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, r.cant > 0 ? `${r.cant} ${r.cant === 1 ? "cobro" : "cobros"} en los últimos ${COBROS_FUERA_DIAS} días` : `Ninguno en los últimos ${COBROS_FUERA_DIAS} días`)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color: r.cant > 0 ? "var(--color-text-success)" : "var(--color-text-tertiary)",
      whiteSpace: "nowrap"
    }
  }, r.cant > 0 ? fmt(r.ef + r.tr) : "", " →")));
}

// Pantalla con los cobros agrupados por el día en que te pagaron.
function CobrosFueraDelDia({
  planillas,
  ventas,
  clientes,
  repartoId,
  onMandarViejosEC,
  onMarcarYaRegistrados,
  onVolver
}) {
  const r = calcCobrosFueraDelDia(planillas, ventas, clientes, repartoId);
  const [abierta, setAbierta] = useState(r.fechas[0] || null);
  const viejos = [];
  const yaRegistrados = [];
  r.fechas.forEach(fk => r.porFecha[fk].items.forEach(it => {
    if (it.viejo) viejos.push(it);
    if (it.yaRegistrado) yaRegistrados.push(it);
  }));
  (r.enSuDiaViejos || []).forEach(it => viejos.push(it));
  const DIAS_NOMBRE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const celda = (lbl, val, color) => /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)"
    }
  }, lbl), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 700,
      color
    }
  }, fmt(val)));
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: "💸 Cobros fuera de su día",
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "0 16px 4px",
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, "Pagos de deudas cargados fuera del reparto. Quedan anotados el día que te pagaron."), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "8px 16px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 10px",
      padding: "10px 8px",
      display: "flex",
      gap: 4
    }
  }, celda("Efectivo", r.ef, "var(--color-text-primary)"), celda("Transf.", r.tr, "var(--color-text-primary)"), celda(`Total ${COBROS_FUERA_DIAS} días`, r.ef + r.tr, "var(--color-text-success)")), onMandarViejosEC && /*#__PURE__*/React.createElement(CobrosViejosEC, {
    viejos: viejos,
    yaRegistrados: yaRegistrados,
    onMandar: onMandarViejosEC,
    onMarcarYa: onMarcarYaRegistrados
  }), r.fechas.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: 0,
      padding: "14px",
      fontSize: 13,
      color: "var(--color-text-secondary)",
      textAlign: "center"
    }
  }, "No hay cobros fuera de su día en los últimos ", COBROS_FUERA_DIAS, " días."), r.fechas.map(fk => {
    const f = r.porFecha[fk];
    const d = new Date(fk + "T12:00:00");
    const titulo = `${DIAS_NOMBRE[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
    const ab = abierta === fk;
    return /*#__PURE__*/React.createElement("div", {
      key: fk,
      style: {
        ...s.card,
        margin: "0 0 8px",
        padding: "10px 14px",
        cursor: "pointer"
      },
      onClick: () => setAbierta(ab ? null : fk)
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        fontWeight: 600,
        color: "var(--color-text-primary)"
      }
    }, titulo, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontWeight: 400,
        color: "var(--color-text-tertiary)"
      }
    }, f.conReparto ? " · con reparto" : " · sin reparto")), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)"
      }
    }, f.items.length, f.items.length === 1 ? " cobro" : " cobros", f.ef > 0 ? ` · Efectivo ${fmt(f.ef)}` : "", f.tr > 0 ? ` · Transf. ${fmt(f.tr)}` : "")), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 15,
        fontWeight: 700,
        color: "var(--color-text-success)",
        whiteSpace: "nowrap"
      }
    }, fmt(f.ef + f.tr), " ", ab ? "▴" : "▾")), ab && f.items.map(it => /*#__PURE__*/React.createElement("div", {
      key: it.id,
      style: {
        display: "flex",
        justifyContent: "space-between",
        gap: 8,
        padding: "6px 0 0",
        marginTop: 6,
        borderTop: "0.5px solid var(--color-border-tertiary)",
        fontSize: 13,
        color: "var(--color-text-primary)"
      }
    }, /*#__PURE__*/React.createElement("span", null, it.cliente, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: "var(--color-text-secondary)"
      }
    }, it.diaCliente ? ` · de ${it.diaCliente}` : "", it.esCobro ? " · deuda" : " · venta")), /*#__PURE__*/React.createElement("span", {
      style: {
        whiteSpace: "nowrap",
        color: it.pendiente ? "var(--color-text-warning)" : "var(--color-text-primary)"
      }
    }, it.ef > 0 ? `💵 ${fmt(it.ef)}` : "", it.ef > 0 && it.tr > 0 ? " + " : "", it.tr > 0 ? `📲 ${fmt(it.tr)}${it.pendiente ? " (sin confirmar)" : ""}` : ""))));
  })));
}

// ── Cobros viejos que no llegaron a Emma Control (pedido 13/12/2026) ───────
// Los cobros fuera de la ruta cargados ANTES del envío automático solo
// llegaron a Emma Control si quedaron dentro de una planilla mandada después
// de cargarlos. Para saberlo se leen los ingresos de reparto ya mandados a la
// integración (`lc_ing_*`, con su hora de envío `_ts`) y se compara con la
// hora del cobro (su id es Date.now() al cargarlo):
//   - ninguna planilla mandada ese día, o mandada antes del cobro → no entró
//     (marcado para mandar);
//   - planilla mandada después del cobro → ya entró (sin marcar: mandarlo lo
//     contaría dos veces);
//   - sin datos para saberlo → aparte, sin marcar, decide Guillermo.
// Solo se mandan los que él deja marcados.
function CobrosViejosEC({
  viejos: viejosTodos,
  yaRegistrados,
  onMandar,
  onMarcarYa
}) {
  const token = (() => {
    try {
      return localStorage.getItem("lc_ec_token") || "";
    } catch {
      return "";
    }
  })();
  const [info, setInfo] = useState(null);
  const [sel, setSel] = useState(null);
  const [mandados, setMandados] = useState(null);
  const [verYa, setVerYa] = useState(false);
  const ya = yaRegistrados || [];
  const fechasKey = [...new Set(viejosTodos.map(v => v.fecha))].sort().join(",");
  React.useEffect(() => {
    let vivo = true;
    if (!token || !fechasKey) return;
    if (!window.dbEC) {
      setInfo({
        ok: false
      });
      return;
    }
    const desde = fechasKey.split(",")[0];
    const tmo = setTimeout(() => {
      if (vivo) setInfo(i => i || {
        ok: false
      });
    }, 10000);
    window.dbEC.collection("integraciones").doc(token).collection("movs").where("fecha", ">=", desde).get().then(snap => {
      const porFecha = {};
      snap.forEach(d => {
        const x = d.data() || {};
        const id = String(d.id || x.id || "");
        if (id.indexOf("lc_ing_") !== 0 || !x.fecha) return;
        const ts = Number(x._ts) || 0;
        const prev = porFecha[x.fecha];
        // Un registro sin hora de envío deja el día como "no se sabe" (0).
        porFecha[x.fecha] = prev === undefined ? ts : prev === 0 || ts === 0 ? 0 : Math.max(prev, ts);
      });
      if (vivo) setInfo({
        ok: true,
        porFecha
      });
    }).catch(() => {
      if (vivo) setInfo({
        ok: false
      });
    }).then(() => clearTimeout(tmo));
    return () => {
      vivo = false;
      clearTimeout(tmo);
    };
  }, [token, fechasKey]);
  const hhmm = ts => new Date(ts).toLocaleString("es-AR", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
  const clasificar = it => {
    if (!info) return null;
    if (info.ok) {
      const ts = info.porFecha[it.fecha];
      if (ts === undefined) return {
        g: "no",
        nota: "ninguna planilla de ese día llegó"
      };
      if (!ts || !it.t) return {
        g: "duda",
        nota: "no se sabe la hora"
      };
      if (ts >= it.t) return {
        g: "si",
        nota: `planilla mandada el ${hhmm(ts)}`
      };
      return {
        g: "no",
        nota: "la planilla se mandó antes del cobro"
      };
    }
    if (!it.conReparto) return {
      g: "no",
      nota: "día sin reparto"
    };
    return {
      g: "duda",
      nota: "no se pudo revisar Emma Control"
    };
  };
  // Los cobros hechos en su propio día solo se ofrecen si la planilla de ese
  // día no los llevó a Emma Control (ninguna llegó, o se mandó antes).
  const filas = viejosTodos.map(it => ({
    it,
    c: clasificar(it)
  })).filter(f => !f.it.enSuDia || f.c && f.c.g === "no");
  const viejos = filas.map(f => f.it);
  React.useEffect(() => {
    if (info && sel === null) setSel(new Set(filas.filter(f => f.c && f.c.g === "no").map(f => String(f.it.id))));
  }, [info]);
  if (!token) return null;
  if (viejos.length === 0 && !mandados && ya.length === 0) return null;
  const elegidos = sel ? filas.filter(f => sel.has(String(f.it.id))) : [];
  const totalElegido = elegidos.reduce((a, f) => a + f.it.ef + f.it.tr, 0);
  const sinConfirmar = elegidos.filter(f => f.it.pendiente).length;
  const DIAS_C = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const fechaCorta = fk => {
    const d = new Date(fk + "T12:00:00");
    return `${DIAS_C[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
  };
  const toggle = id => setSel(prev => {
    const n = new Set(prev || []);
    if (n.has(id)) n.delete(id);else n.add(id);
    return n;
  });
  const mandar = () => {
    if (elegidos.length === 0) return;
    const msg = `¿Mandar a Emma Control ${elegidos.length} ${elegidos.length === 1 ? "cobro" : "cobros"} por ${fmt(totalElegido)}?\n\nVan con el día en que te pagaron, una sola vez.` + (sinConfirmar > 0 ? `\n\n${sinConfirmar} ${sinConfirmar === 1 ? "transferencia sin confirmar va" : "transferencias sin confirmar van"} cuando la confirmes.` : "");
    if (!window.confirm(msg)) return;
    onMandar(elegidos.map(f => f.it.id));
    setMandados(elegidos.length);
    setSel(new Set());
  };
  const marcarYa = () => {
    if (!onMarcarYa || elegidos.length === 0) return;
    if (!window.confirm(`¿Marcar ${elegidos.length} ${elegidos.length === 1 ? "cobro" : "cobros"} (${fmt(totalElegido)}) como ya registrados?\n\nNo se mandan a Emma Control y dejan de aparecer como pendientes. Los podés desmarcar abajo, en "Ya registrados".`)) return;
    onMarcarYa(elegidos.map(f => f.it.id), true);
    setSel(new Set());
  };
  // Tilda de una los cobros de meses anteriores (pedido: "son de otro mes").
  const mesActual = new Date().toLocaleDateString("en-CA").slice(0, 7);
  const deOtroMes = filas.filter(f => f.it.fecha && f.it.fecha.slice(0, 7) < mesActual);
  const elegirOtroMes = () => setSel(new Set(deOtroMes.map(f => String(f.it.id))));
  const grupos = [["no", "No entraron en ninguna planilla"], ["duda", "No se puede saber si entraron"], ["si", "Ya entraron en una planilla (si los mandás se cuentan dos veces)"]];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 10px",
      padding: "10px 14px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      color: "var(--color-text-primary)"
    }
  }, "📤 Cobros viejos y Emma Control"), mandados ? /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--color-text-success)",
      marginTop: 6
    }
  }, "✅ ", mandados, mandados === 1 ? " cobro mandado" : " cobros mandados", ". En Emma Control tocá \"Importar\" para verlos.") : null, viejos.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      margin: "2px 0 6px"
    }
  }, "Cargados antes del envío automático. Marcá los que querés mandar."), viejos.length > 0 && !info && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)",
      padding: "6px 0"
    }
  }, "Revisando qué entró en las planillas…"), viejos.length > 0 && info && grupos.map(([g, titulo]) => {
    const lista = filas.filter(f => f.c && f.c.g === g);
    if (lista.length === 0) return null;
    return /*#__PURE__*/React.createElement("div", {
      key: g,
      style: {
        marginTop: 8
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: g === "si" ? "var(--color-text-tertiary)" : g === "duda" ? "var(--color-text-warning)" : "var(--color-text-primary)",
        marginBottom: 2
      }
    }, titulo), lista.map(({
      it,
      c
    }) => {
      const id = String(it.id);
      return /*#__PURE__*/React.createElement("label", {
        key: id,
        style: {
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 0",
          borderTop: "0.5px solid var(--color-border-tertiary)",
          fontSize: 13,
          color: "var(--color-text-primary)",
          cursor: "pointer"
        }
      }, /*#__PURE__*/React.createElement("input", {
        type: "checkbox",
        checked: !!(sel && sel.has(id)),
        onChange: () => toggle(id),
        style: {
          width: 18,
          height: 18,
          flexShrink: 0
        }
      }), /*#__PURE__*/React.createElement("span", {
        style: {
          flex: 1,
          minWidth: 0
        }
      }, fechaCorta(it.fecha), " · ", it.cliente, /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11,
          color: "var(--color-text-secondary)"
        }
      }, it.diaCliente ? ` (de ${it.diaCliente})` : "", " · ", c.nota)), /*#__PURE__*/React.createElement("span", {
        style: {
          whiteSpace: "nowrap",
          color: it.pendiente ? "var(--color-text-warning)" : "var(--color-text-primary)"
        }
      }, it.ef > 0 ? `💵 ${fmt(it.ef)}` : "", it.tr > 0 ? `📲 ${fmt(it.tr)}${it.pendiente ? " (sin confirmar)" : ""}` : ""));
    }));
  }), viejos.length > 0 && info && deOtroMes.length > 0 && /*#__PURE__*/React.createElement("button", {
    onClick: elegirOtroMes,
    style: {
      marginTop: 8,
      background: "none",
      border: "none",
      padding: 0,
      color: "var(--color-text-info)",
      fontSize: 12,
      fontWeight: 600,
      textDecoration: "underline",
      cursor: "pointer"
    }
  }, "Tildar solo los de meses anteriores (", deOtroMes.length, ")"), viejos.length > 0 && info && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: mandar,
    disabled: elegidos.length === 0,
    style: {
      flex: 1,
      padding: "10px 6px",
      borderRadius: 10,
      border: "none",
      background: elegidos.length ? "var(--color-accent, #185FA5)" : "var(--color-background-tertiary)",
      color: elegidos.length ? "#fff" : "var(--color-text-tertiary)",
      fontSize: 13,
      fontWeight: 600,
      cursor: elegidos.length ? "pointer" : "default"
    }
  }, elegidos.length ? `📤 Mandar ${elegidos.length} (${fmt(totalElegido)})` : "📤 Mandar"), onMarcarYa && /*#__PURE__*/React.createElement("button", {
    onClick: marcarYa,
    disabled: elegidos.length === 0,
    style: {
      flex: 1,
      padding: "10px 6px",
      borderRadius: 10,
      border: "1px solid var(--color-border-secondary)",
      background: "var(--color-background-secondary)",
      color: elegidos.length ? "var(--color-text-primary)" : "var(--color-text-tertiary)",
      fontSize: 13,
      fontWeight: 600,
      cursor: elegidos.length ? "pointer" : "default"
    }
  }, "✔️ Ya registrados")), viejos.length > 0 && info && elegidos.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      marginTop: 4,
      textAlign: "center"
    }
  }, "Tildá los cobros y elegí qué hacer con ellos."), ya.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      borderTop: "0.5px solid var(--color-border-tertiary)",
      paddingTop: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    onClick: () => setVerYa(!verYa),
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: "var(--color-text-secondary)",
      cursor: "pointer"
    }
  }, "✔️ Ya registrados (", ya.length, " · ", fmt(ya.reduce((a, it) => a + it.ef + it.tr, 0)), ") ", verYa ? "▴" : "▾"), verYa && ya.map(it => /*#__PURE__*/React.createElement("div", {
    key: String(it.id),
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "5px 0",
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, fechaCorta(it.fecha), " · ", it.cliente, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)"
    }
  }, it.diaCliente ? ` (de ${it.diaCliente})` : "")), /*#__PURE__*/React.createElement("span", {
    style: {
      whiteSpace: "nowrap"
    }
  }, fmt(it.ef + it.tr)), onMarcarYa && /*#__PURE__*/React.createElement("button", {
    onClick: () => onMarcarYa([it.id], false),
    style: {
      background: "none",
      border: "1px solid var(--color-border-secondary)",
      borderRadius: 8,
      padding: "3px 8px",
      fontSize: 11,
      color: "var(--color-text-primary)",
      cursor: "pointer"
    }
  }, "Desmarcar")))));
}
