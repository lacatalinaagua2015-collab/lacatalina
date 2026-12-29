// ════════════════════════════════════════════════════════════════════
// ◆  04-portada.js — Portada, fechas, SelectorFecha, Setup, SyncBar
// ════════════════════════════════════════════════════════════════════

function Portada({
  onIngresar
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 20,
      padding: 32,
      minHeight: "100vh"
    }
  }, /*#__PURE__*/React.createElement("img", {
    // Logo LC con relieve (pedido 2026-12-15: reemplaza a la gota 💧).
    src: "img/lc-logo.png",
    alt: "La Catalina",
    style: {
      width: 190,
      maxWidth: "70vw",
      height: "auto",
      display: "block",
      filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.35))"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      fontSize: 24,
      fontWeight: 500,
      color: "var(--color-text-primary)",
      marginBottom: 6
    }
  }, "Reparto App"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 15,
      color: "var(--color-text-secondary)"
    }
  }, "Soda y Agua Tratada · La Catalina")), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      width: 200,
      marginTop: 8
    },
    onClick: onIngresar
  }, "Ingresar"), typeof window !== "undefined" && window.matchMedia && !window.matchMedia("(display-mode: standalone)").matches && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      textAlign: "center",
      lineHeight: 1.6,
      marginTop: 4,
      maxWidth: 240
    }
  }, "💡 Instalá la app: menú del navegador → \"Agregar a pantalla de inicio\""), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      bottom: 10,
      left: 0,
      right: 0,
      textAlign: "center",
      fontSize: 11,
      color: "var(--color-text-secondary)",
      opacity: 0.6
    }
  }, "Versión ", typeof APP_VERSION !== "undefined" ? APP_VERSION : "?"));
}

// ── Generador de fechas por día de semana ────────────────────────────────────
function getFechasDelAnio(diaNombre) {
  const diasSemana = {
    "Lunes": 1,
    "Martes": 2,
    "Miércoles": 3,
    "Jueves": 4,
    "Viernes": 5,
    "Sábado": 6,
    "Domingo": 0
  };
  const target = diasSemana[diaNombre];
  if (target === undefined) return [];
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const fechas = [];
  const d = new Date(anio, 0, 1);
  while (d.getDay() !== target) d.setDate(d.getDate() + 1);
  while (d.getFullYear() === anio) {
    fechas.push(new Date(d));
    d.setDate(d.getDate() + 7);
  }
  return fechas;
}
function formatFecha(d) {
  return d.toLocaleDateString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}
function fechaKey(d) {
  return d.toLocaleDateString("en-CA");
}
function hoyKey() {
  return new Date().toLocaleDateString("en-CA");
}
function SelectorFecha({
  dia,
  clientes,
  planillas,
  ventas,
  noVisitas,
  onIrPlanilla,
  onIrClientes,
  onIrGeneral,
  onIrResumenOtroDia,
  onVolver
}) {
  // getFechasDelAnio solo da las fechas reales que coinciden con el día de
  // semana (ej. todos los viernes del año) — pero desde que el Menú puede
  // registrar un reparto con la fecha real en la que se hizo (ej. el
  // reparto del viernes, terminado el sábado, queda con fecha de sábado),
  // puede haber una planilla/venta/marca con una fecha que no coincide con
  // ningún viernes. Si no se agrega acá, esa sesión queda inencontrable
  // desde "Fechas de visita". Se juntan esas fechas extra y se intercalan
  // en orden cronológico junto con las normales.
  const fechasAuto = getFechasDelAnio(dia);
  const fechasVistas = new Set(fechasAuto.map(f => fechaKey(f)));
  const fechasExtra = [];
  const agregarExtra = fk => {
    if (fk && !fechasVistas.has(fk)) {
      fechasVistas.add(fk);
      fechasExtra.push(fk);
    }
  };
  // BUG REPORTADO 2026-10-17: antes también se agregaba una fecha extra por
  // cualquier venta o marca "no visita" de este día, aunque no hubiera una
  // planilla real detrás — eso mezclaba acá ventas sueltas (ej. una venta
  // puntual a un cliente de Miércoles hecha desde Gestión otro día, ver
  // fix en jarvisAbrirVenta/onRegistrarVenta/onVenta en 14-app.js) con
  // sesiones reales de reparto. Pedido del usuario: "solo deben aparecer
  // las planillas de los miércoles, no mezcladas" — ahora una fecha extra
  // sólo se agrega si hay una planilla real para ese día_fecha (la crea
  // "Inicio del reparto" al arrancar la jornada de verdad, no una venta
  // puntual aislada).
  Object.keys(planillas || {}).forEach(k => {
    if (k.indexOf(dia + "_") === 0) agregarExtra(k.slice(dia.length + 1));
  });
  const fechas = [...fechasAuto, ...fechasExtra.map(fk => new Date(fk + "T12:00:00"))].sort((a, b) => a - b);
  const hoy = hoyKey();
  const [mostrarTodas, setMostrarTodas] = useState(false);
  // Antes esta pantalla tenía 2 versiones (una para ir a Planilla, otra
  // para ir a Clientes), casi idénticas salvo el destino. Ahora es una
  // sola: tocar la fecha la expande acá mismo con los 2 botones, igual que
  // tocar un día en el Menú.
  const [fechaExpandida, setFechaExpandida] = useState(null);

  // Agrupar por mes
  const porMes = {};
  fechas.forEach(f => {
    const mes = f.toLocaleDateString("es-AR", {
      month: "long",
      year: "numeric"
    });
    if (!porMes[mes]) porMes[mes] = [];
    porMes[mes].push(f);
  });
  const meses = Object.keys(porMes);
  const mesActual = new Date().toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric"
  });
  const [mesAbierto, setMesAbierto] = useState(mesActual);
  const ventasPorFecha = {};
  ventas.filter(v => v.dia === dia).forEach(v => {
    const fk = v.fechaKey || v.fecha?.slice(0, 10) || "";
    ventasPorFecha[fk] = (ventasPorFecha[fk] || 0) + 1;
  });
  // Pedido de Guillermo (29/12/2026): cuando un reparto atrasado de este día
  // se agrega a OTRA sesión (ver agregarOtroReparto/_origenDia/_origenFecha
  // en 14-app.js), esa fecha puntual (ej. Viernes 25/12) queda sin ventas
  // propias -- antes mostraba "sin datos" como si nunca se hubiera
  // atendido, siendo que sí se atendió, solo que otro día. Agrupamos esas
  // ventas por en qué sesión (día+fecha real) quedaron, para avisar acá.
  // 29/12/2026, 2do pedido de Guillermo: contar por CLIENTE, no por la
  // marca _origenDia (esa marca sólo la pone "Hacer otro reparto" -- una
  // venta cargada por cualquier otro camino a un cliente de este día tiene
  // que contar igual). Por cada fecha propia de este día (fkOrig) sin
  // planilla propia iniciada, se agrupan las ventas de sus clientes que
  // caigan en una sesión DISTINTA a la propia.
  const idsClientesDiaPortada = new Set(clientes.filter(c => c.dia === dia).map(c => c.id));
  const entregadoOtroDiaPorFecha = {};
  fechas.forEach(f => {
    const fkOrig = fechaKey(f);
    if (planillas[`${dia}_${fkOrig}`]) return; // ya tiene su propia planilla, no es "otro día"
    ventas.filter(v => idsClientesDiaPortada.has(v.clienteId) && v.fechaKey >= fkOrig && !(v.dia === dia && v.fechaKey === fkOrig)).forEach(v => {
      const key = `${v.dia}_${v.fechaKey}`;
      if (!entregadoOtroDiaPorFecha[fkOrig]) entregadoOtroDiaPorFecha[fkOrig] = {};
      if (!entregadoOtroDiaPorFecha[fkOrig][key]) entregadoOtroDiaPorFecha[fkOrig][key] = { dia: v.dia, fechaKey: v.fechaKey, cantidad: 0 };
      entregadoOtroDiaPorFecha[fkOrig][key].cantidad++;
    });
  });
  const visitasPorFecha = {};
  (noVisitas || []).filter(v => v.dia === dia).forEach(v => {
    visitasPorFecha[v.fecha] = (visitasPorFecha[v.fecha] || 0) + 1;
  });
  // Pedido de Guillermo (2026-12-07): cuando dos días distintos tienen cada
  // uno su propia planilla para la MISMA fecha real (ej. Martes hecho a la
  // mañana del Miércoles + el propio Miércoles al mediodía), mostrar acá un
  // tercer botón para ver el resumen combinado de los dos.
  const esMultiDia = fk => Object.keys(planillas || {}).filter(k => k.endsWith(`_${fk}`)).length > 1;
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: `Fechas de visita · ${dia}`,
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "8px 16px"
    }
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)",
      marginBottom: 8
    }
  }, "Seleccioná la fecha de reparto para comenzar o continuar la jornada."), meses.map(mes => {
    const abierto = mes === mesAbierto;
    return /*#__PURE__*/React.createElement("div", {
      key: mes,
      style: {
        marginBottom: 8
      }
    }, /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.card,
        margin: 0,
        width: "100%",
        textAlign: "left",
        cursor: "pointer",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "10px 14px",
        background: abierto ? "var(--color-background-info)" : "var(--color-background-secondary)"
      },
      onClick: () => setMesAbierto(abierto ? null : mes)
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 500,
        color: abierto ? "var(--color-text-info)" : "var(--color-text-primary)",
        textTransform: "capitalize"
      }
    }, mes), /*#__PURE__*/React.createElement("span", {
      style: {
        color: "var(--color-text-tertiary)"
      }
    }, abierto ? "▲" : "▼")), abierto && /*#__PURE__*/React.createElement("div", {
      style: {
        border: "0.5px solid var(--color-border-tertiary)",
        borderTop: "none",
        borderRadius: "0 0 12px 12px",
        overflow: "hidden"
      }
    }, porMes[mes].map(f => {
      const fk = fechaKey(f);
      const planKey = `${dia}_${fk}`;
      const tienePlanilla = !!planillas[planKey];
      const nVentas = ventasPorFecha[fk] || 0;
      const nVisitas = visitasPorFecha[fk] || 0;
      const esHoy = fk === hoy;
      const gruposOtroDia = entregadoOtroDiaPorFecha[fk] ? Object.values(entregadoOtroDiaPorFecha[fk]) : [];
      return /*#__PURE__*/React.createElement(React.Fragment, {
        key: fk
      }, /*#__PURE__*/React.createElement("button", {
        style: {
          width: "100%",
          textAlign: "left",
          padding: "12px 16px",
          cursor: "pointer",
          border: "none",
          borderBottom: fechaExpandida === fk ? "none" : "0.5px solid var(--color-border-tertiary)",
          background: esHoy ? "var(--color-background-success)" : "var(--color-background-primary)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        },
        onClick: () => setFechaExpandida(fechaExpandida === fk ? null : fk)
      }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 14,
          fontWeight: esHoy ? 500 : 400,
          color: esHoy ? "var(--color-text-success)" : "var(--color-text-primary)",
          textTransform: "capitalize"
        }
      }, formatFecha(f), esHoy ? " · Hoy" : ""), /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          gap: 6,
          marginTop: 4
        }
      }, nVentas > 0 && /*#__PURE__*/React.createElement("span", {
        style: s.badge("success")
      }, nVentas, " entregas"), nVisitas > 0 && /*#__PURE__*/React.createElement("span", {
        style: s.badge("warning")
      }, nVisitas, " visitas s/venta"), tienePlanilla && /*#__PURE__*/React.createElement("span", {
        style: s.badge("info")
      }, "planilla ✓"), gruposOtroDia.length > 0 && /*#__PURE__*/React.createElement("span", {
        style: { ...s.badge("warning"), background: "rgba(255,138,30,0.18)", color: "#ff8a1e" }
      }, "📦 atendido otro día"))), /*#__PURE__*/React.createElement("span", {
        style: {
          color: "var(--color-text-tertiary)",
          transform: fechaExpandida === fk ? "rotate(90deg)" : "none"
        }
      }, "→")), fechaExpandida === fk && /*#__PURE__*/React.createElement(React.Fragment, null, gruposOtroDia.map(g => {
        const ventasDeEsteGrupo = ventas.filter(v => idsClientesDiaPortada.has(v.clienteId) && v.dia === g.dia && v.fechaKey === g.fechaKey);
        const totalGrupo = ventasDeEsteGrupo.reduce((a, v) => a + (v.pagadoNum != null ? v.pagadoNum : v.neto || 0), 0);
        const fObj = new Date(g.fechaKey + "T12:00:00");
        return /*#__PURE__*/React.createElement("div", {
          key: g.dia + "_" + g.fechaKey,
          style: {
            margin: "0 16px",
            padding: "10px 12px",
            background: "rgba(255,138,30,0.08)",
            border: "1px solid rgba(255,138,30,0.3)",
            borderRadius: 10,
            marginTop: 6
          }
        }, /*#__PURE__*/React.createElement("div", {
          style: { fontSize: 12, fontWeight: 700, color: "#ff8a1e", marginBottom: 6 }
        }, "📦 No se atendió este día — se atendió el ", formatFecha(fObj), " (", g.dia, ")"), ventasDeEsteGrupo.map(v => /*#__PURE__*/React.createElement("div", {
          key: v.id,
          style: {
            display: "flex", justifyContent: "space-between",
            fontSize: 12.5, color: "var(--color-text-primary)", padding: "3px 0"
          }
        }, React.createElement("span", null, v.cliente), React.createElement("span", { style: { color: "var(--color-text-success)", fontWeight: 600 } }, "$", (v.pagadoNum != null ? v.pagadoNum : v.neto || 0).toLocaleString("es-AR")))), /*#__PURE__*/React.createElement("div", {
          style: {
            display: "flex", justifyContent: "space-between",
            fontSize: 12.5, fontWeight: 700, color: "var(--color-text-primary)",
            marginTop: 6, paddingTop: 6, borderTop: "0.5px solid rgba(255,138,30,0.3)"
          }
        }, React.createElement("span", null, "Total"), React.createElement("span", null, "$", totalGrupo.toLocaleString("es-AR"))));
      }),
      // Pedido de Guillermo (29/12/2026): si este día ya quedó resuelto
      // entero en otra sesión (hay grupos de "atendido otro día" y nunca se
      // inició una planilla propia acá), no mostrar "📋 Planilla"/"👥
      // Clientes" -- llevaban a "Inicio del reparto" pidiendo cargar
      // envases para un día que ya no hace falta repartir de nuevo.
      (gruposOtroDia.length > 0 && !tienePlanilla) ? /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          gap: 6,
          padding: "8px 16px",
          borderBottom: "0.5px solid var(--color-border-tertiary)"
        }
      }, /*#__PURE__*/React.createElement("button", {
        style: {
          ...s.card,
          margin: 0,
          flex: 1,
          cursor: "pointer",
          textAlign: "center",
          padding: "10px 8px",
          background: "var(--color-background-tertiary)"
        },
        // Pedido de Guillermo (29/12/2026): en vez de esconder el botón
        // (que antes llevaba a "Inicio del reparto" pidiendo cargar envases
        // para un día que ya no hace falta repartir), ir directo al resumen
        // de solo lectura con el detalle de lo que se atendió en otra sesión.
        // Nota: se pasa solo dia/fechaKey de cada grupo (no las ventas ya
        // filtradas) -- 14-app.js arma el detalle de ventas de nuevo en cada
        // render, a partir del array de ventas siempre actualizado. Si se
        // pasara un array ya filtrado acá, quedaría una foto fija: confirmar
        // una transferencia o editar una venta en esa pantalla no se vería
        // reflejado (bug real, encontrado al probar el flujo completo).
        onClick: () => onIrResumenOtroDia(dia, fk, gruposOtroDia)
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-text-primary)"
        }
      }, "📋 Planilla"))) : /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          gap: 6,
          padding: "8px 16px",
          borderBottom: "0.5px solid var(--color-border-tertiary)"
        }
      }, /*#__PURE__*/React.createElement("button", {
        style: {
          ...s.card,
          margin: 0,
          flex: 1,
          cursor: "pointer",
          textAlign: "center",
          padding: "10px 8px",
          background: "var(--color-background-tertiary)"
        },
        onClick: () => onIrPlanilla(fk, f)
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-text-primary)"
        }
      }, "📋 Planilla")), /*#__PURE__*/React.createElement("button", {
        style: {
          ...s.card,
          margin: 0,
          flex: 1,
          cursor: "pointer",
          textAlign: "center",
          padding: "10px 8px",
          background: "var(--color-background-tertiary)"
        },
        onClick: () => onIrClientes(fk, f)
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-text-primary)"
        }
      }, "👥 Clientes")), esMultiDia(fk) && /*#__PURE__*/React.createElement("button", {
        style: {
          ...s.card,
          margin: 0,
          flex: 1,
          cursor: "pointer",
          textAlign: "center",
          padding: "10px 8px",
          background: "var(--color-background-tertiary)"
        },
        onClick: () => onIrGeneral(fk)
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 13,
          fontWeight: 500,
          color: "var(--color-text-primary)"
        }
      }, "📊 General")))));
    })));
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "12px 0 0",
      background: "var(--color-background-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "📅 Fecha especial (feriado o reparto extra)"), /*#__PURE__*/React.createElement("input", {
    type: "date",
    style: {
      ...s.input,
      fontSize: 14,
      marginTop: 4
    },
    onChange: e => {
      if (e.target.value) setFechaExpandida(e.target.value);
    }
  }), fechaExpandida && !planillas[`${dia}_${fechaExpandida}`] && !porMes[mesAbierto]?.some(f => fechaKey(f) === fechaExpandida) && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.card,
      margin: 0,
      flex: 1,
      cursor: "pointer",
      textAlign: "center",
      padding: "10px 8px",
      background: "var(--color-background-tertiary)"
    },
    onClick: () => onIrPlanilla(fechaExpandida, new Date(fechaExpandida + "T12:00:00"))
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "📋 Planilla")), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.card,
      margin: 0,
      flex: 1,
      cursor: "pointer",
      textAlign: "center",
      padding: "10px 8px",
      background: "var(--color-background-tertiary)"
    },
    onClick: () => onIrClientes(fechaExpandida, new Date(fechaExpandida + "T12:00:00"))
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "👥 Clientes")), esMultiDia(fechaExpandida) && /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.card,
      margin: 0,
      flex: 1,
      cursor: "pointer",
      textAlign: "center",
      padding: "10px 8px",
      background: "var(--color-background-tertiary)"
    },
    onClick: () => onIrGeneral(fechaExpandida)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, "📊 General"))))));
}
function SyncBar({
  status,
  isOnline
}) {
  if (status === "idle") {
    if (!isOnline) return /*#__PURE__*/React.createElement("div", {
      style: {
        background: "#3d2e1e",
        color: "#f59e0b",
        textAlign: "center",
        fontSize: 11,
        padding: "4px",
        fontWeight: 500
      }
    }, "📵 Sin conexión · Los cambios se sincronizan al reconectar");
    return null;
  }
  if (status === "saved") return /*#__PURE__*/React.createElement("div", {
    style: {
      background: "var(--color-background-success)",
      color: "var(--color-text-success)",
      textAlign: "center",
      fontSize: 12,
      padding: "5px",
      fontWeight: 500
    }
  }, "✓ Guardado");
  const cfg = {
    loading: {
      bg: "#1e3a5f",
      color: "#5daaff",
      txt: "⏳ Cargando datos de la nube..."
    },
    saving: {
      bg: "var(--color-background-warning)",
      color: "var(--color-text-warning)",
      txt: "☁ Guardando..."
    },
    error: {
      bg: "var(--color-background-danger)",
      color: "var(--color-text-danger)",
      txt: "⚠ Error al guardar en la nube"
    },
    offline: {
      bg: "#3d2e1e",
      color: "#f59e0b",
      txt: "📵 Sin conexión — los cambios se guardan localmente"
    },
    offline_pending: {
      bg: "#3d2e1e",
      color: "#f59e0b",
      txt: "📵 Sin conexión — cambios pendientes de sincronizar"
    }
  };
  const c = cfg[status] || cfg.saving;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      background: c.bg,
      color: c.color,
      textAlign: "center",
      fontSize: 12,
      padding: "6px",
      fontWeight: 500
    }
  }, c.txt);
}

// ════════════════════════════════════════════════════════════════════════════
// ◆  ACCESO BIOMÉTRICO (v2) — huella / rostro, con passkey DESCUBRIBLE
// ════════════════════════════════════════════════════════════════════════════
// Reemplaza al esquema anterior (PIN + huella), que se eliminó entero.
//
// POR QUÉ ES DISTINTO. El anterior guardaba el identificador de la credencial
// en localStorage y se lo pasaba al teléfono para verificar. Eso falló: cuando
// el almacenamiento del navegador se llenaba, el identificador no quedaba
// guardado, y al reabrir la app no había con qué verificar — pedía PIN y volvía
// a ofrecer activar la huella, en círculo.
//
// Acá NO se guarda ningún identificador. Se crea una passkey "descubrible"
// (residentKey), que queda en el gestor de credenciales del propio teléfono, y
// al verificar se pide sin lista: el teléfono ofrece lo que tenga para este
// sitio. Así el acceso no depende del almacenamiento del navegador.
//
// Lo único que se guarda acá es una marca de "está activado", y si esa marca se
// pierde la app simplemente abre sin pedir nada: nunca deja a nadie afuera.
const LC_BIO2_ON = "lc_bio2_on";
function lcBio2Soportado() {
  return !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
}
// ¿Hay de verdad un lector del dispositivo disponible para el navegador?
// (que exista la API no alcanza: da true en cualquier Chrome).
async function lcBio2Disponible() {
  try {
    if (!lcBio2Soportado()) return false;
    if (!window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) return false;
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}
function lcBio2Activo() {
  try {
    return localStorage.getItem(LC_BIO2_ON) === "1";
  } catch {
    return false;
  }
}
function lcBio2Apagar() {
  try {
    localStorage.removeItem(LC_BIO2_ON);
  } catch {}
}
// Traduce el error técnico a algo que se entienda y diga qué hacer.
function lcBio2Motivo(e) {
  const n = e && e.name || "";
  if (n === "NotAllowedError") return "Se canceló o se agotó el tiempo. Tocá de nuevo y apoyá el dedo cuando aparezca el cartel.";
  if (n === "InvalidStateError") return "Este dispositivo ya tenía el acceso creado. Probá entrar con la huella.";
  if (n === "NotSupportedError") return "Este teléfono o navegador no soporta el acceso por huella.";
  if (n === "SecurityError") return "El navegador lo bloqueó por el origen del sitio.";
  if (n === "OperationError") return "Ya había un pedido abierto. Esperá un segundo y tocá de nuevo.";
  if (n === "AbortError") return "Se interrumpió. Probá de nuevo.";
  return (n ? n + ": " : "") + (e && e.message || "No se pudo completar");
}
// Crea la passkey. `residentKey: required` es lo que la hace descubrible —
// sin eso volveríamos a depender de guardar un identificador.
async function lcBio2Registrar() {
  if (!lcBio2Soportado()) throw new Error("no_soportado");
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: {
        name: "La Catalina",
        id: location.hostname
      },
      // id fijo a propósito: si cambiara en cada alta, el teléfono acumularía
      // una passkey nueva por cada activación.
      user: {
        id: new TextEncoder().encode("lacatalina-app"),
        name: "La Catalina",
        displayName: "La Catalina"
      },
      pubKeyCredParams: [{
        type: "public-key",
        alg: -7
      }, {
        type: "public-key",
        alg: -257
      }],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "required",
        requireResidentKey: true,
        userVerification: "required"
      },
      timeout: 60000,
      attestation: "none"
    }
  });
  if (!cred) throw new Error("cancelado");
  try {
    localStorage.setItem(LC_BIO2_ON, "1");
  } catch (e) {
    // Si ni esta marca mínima entra, avisamos en vez de fingir que quedó activo.
    const err = new Error("sin_espacio");
    err.name = "AlmacenamientoLleno";
    throw err;
  }
  return true;
}
// Verifica SIN lista de credenciales: el teléfono ofrece las que tenga para
// este sitio. Por eso no hace falta haber guardado nada.
async function lcBio2Verificar() {
  const r = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: location.hostname,
      userVerification: "required",
      timeout: 60000
    }
  });
  return !!r;
}

// ── Pantalla de acceso ───────────────────────────────────────────────────────
// Solo aparece si el acceso está activado. Siempre ofrece "Entrar sin huella":
// la app es la herramienta de trabajo del día, no puede dejarte afuera en medio
// del reparto porque el lector no quiso andar.
function PantallaAccesoLC({
  onOk
}) {
  const [msg, setMsg] = React.useState("");
  const [verificando, setVerificando] = React.useState(false);
  // Arranca en true: al abrir se intenta la huella sola, así que hasta que ese
  // intento termine no se muestra el botón (si el cartel del sistema sale solo,
  // no hace falta tocar nada).
  const [mostrarBoton, setMostrarBoton] = React.useState(false);
  const [fallos, setFallos] = React.useState(0);
  const [rescate, setRescate] = React.useState(false);
  // Guard sincrónico: con estado de React no alcanza (no se aplica en el acto)
  // y dos toques seguidos disparaban dos pedidos, lo que el teléfono rechaza
  // con "A request is already pending".
  const enCursoRef = React.useRef(false);
  const entrarConHuella = async manual => {
    if (enCursoRef.current) return;
    enCursoRef.current = true;
    setMsg("");
    setVerificando(true);
    try {
      if (await lcBio2Verificar()) onOk();else {
        setMostrarBoton(true);
      }
    } catch (e) {
      // Si el intento AUTOMÁTICO falla, casi siempre es porque el navegador
      // exige un gesto del usuario para abrir el cartel del sistema. En ese
      // caso no es un error que valga la pena mostrar: simplemente aparece el
      // botón para que lo toques. El mensaje sólo se muestra si falló algo que
      // vos disparaste a mano.
      setMostrarBoton(true);
      if (manual) {
        setMsg(lcBio2Motivo(e));
        setFallos(f => f + 1);
      }
    } finally {
      enCursoRef.current = false;
      setVerificando(false);
    }
  };
  // Intento automático al abrir: si el teléfono lo permite, el cartel de la
  // huella sale solo y entrás sin tocar nada.
  React.useEffect(() => {
    entrarConHuella(false);
  }, []);
  // Salida de emergencia, a propósito escondida: mantener apretado el logo 5
  // segundos. No es un botón "entrar sin huella" —eso volvería decorativo el
  // candado— pero evita quedarte afuera de tu propia app si el lector se rompe.
  const presionRef = React.useRef(null);
  const iniciarPresion = () => {
    presionRef.current = setTimeout(() => setRescate(true), 5000);
  };
  const soltarPresion = () => {
    if (presionRef.current) clearTimeout(presionRef.current);
    presionRef.current = null;
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      background: "var(--color-background-primary,#0f1923)",
      padding: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 44,
      marginBottom: 8,
      cursor: "default",
      userSelect: "none"
    },
    // Salida de emergencia: 5 segundos apretado.
    onMouseDown: iniciarPresion,
    onMouseUp: soltarPresion,
    onMouseLeave: soltarPresion,
    onTouchStart: iniciarPresion,
    onTouchEnd: soltarPresion,
    onTouchCancel: soltarPresion
  }, "💧"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 600,
      color: "var(--color-text-primary,#e2eaf4)",
      marginBottom: 28
    }
  }, "La Catalina"), /*#__PURE__*/React.createElement("button", {
    onClick: () => entrarConHuella(true),
    "aria-label": "Entrar con huella",
    style: {
      fontSize: 52,
      lineHeight: 1,
      width: 116,
      height: 116,
      borderRadius: "50%",
      background: "var(--color-background-secondary,#1a2b3c)",
      border: "2px solid #185FA5",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: "pointer",
      padding: 0,
      boxShadow: "0 4px 16px rgba(0,0,0,0.35)"
    }
  }, "👆"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 15,
      color: "var(--color-text-secondary,#7a9ab8)",
      marginTop: 16,
      textAlign: "center"
    }
  }, verificando ? "Verificando tu huella..." : mostrarBoton ? "Tocá para entrar con tu huella" : "Apoyá el dedo en el sensor"), msg && /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: "#f5b942",
      marginTop: 10,
      textAlign: "center",
      maxWidth: 300,
      lineHeight: 1.5
    }
  }, msg),
  // La salida de emergencia sólo aparece si mantuviste apretado el logo, o
  // tras varios fallos seguidos — nunca como una opción a la vista, porque eso
  // dejaría entrar sin huella a cualquiera.
  (rescate || fallos >= 3) && /*#__PURE__*/React.createElement("button", {
    onClick: onOk,
    style: {
      marginTop: 22,
      background: "none",
      border: "0.5px solid var(--color-border-secondary,#2e4055)",
      color: "var(--color-text-tertiary,#7797b5)",
      fontSize: 12,
      borderRadius: 8,
      padding: "8px 18px",
      cursor: "pointer"
    }
  }, "Entrar sin huella (emergencia)"));
}
