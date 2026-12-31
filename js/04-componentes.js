// ════════════════════════════════════════════════════════════════════
// ◆  04-componentes.js — componentes de UI COMPARTIDOS entre pantallas:
//    CambioEnvasePanel, FotoClienteModal, TipoRecordatorioSelector,
//    FechaHoraRow, PieEnvases, FormCliente, HeaderBotones, HeaderApp.
//    Usan funciones/estilos definidos en 03-utils.js (carga antes que este).
// ════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// ◆  CambioEnvasePanel — panel "🔄 Cambio de envase" UNIFICADO (venta,
//    detalle de cliente, gestión). Solo maneja la UI y el estado local
//    (producto que se retira, que se entrega, motivo) — quien lo usa decide
//    cómo registrar el cambio (onConfirmar) y qué hacer al cancelar (onCancelar).
//    Uso: {mostrar && <CambioEnvasePanel productos={productos}
//            onConfirmar={(viejo,nuevo,motivo)=>{...registrar...; cerrar();}}
//            onCancelar={cerrar} />}
// ════════════════════════════════════════════════════════════════════
const CambioEnvasePanel = React.forwardRef(function CambioEnvasePanel({
  productos,
  onConfirmar,
  onCancelar
}, ref) {
  const [productoViejo, setProductoViejo] = React.useState("Bidón 20L");
  const [productoNuevo, setProductoNuevo] = React.useState("Bidón 20L");
  const [motivo, setMotivo] = React.useState("Agua en mal estado");
  // Permite que quien use este panel "espíe" los valores cargados sin tocar
  // su propio botón — pedido de Guillermo (01/12/2026): que el botón único
  // "Registrar venta" de afuera pueda juntar lo que ya está escrito acá.
  React.useImperativeHandle(ref, () => ({
    getValores: () => ({
      productoViejo,
      productoNuevo: productoNuevo === "__NINGUNO__" ? null : productoNuevo,
      motivo
    })
  }));
  // "Ninguno" (sentinel __NINGUNO__) = devolución pura: se retira el envase
  // y no se entrega nada a cambio. Antes esto no tenía ningún lugar donde
  // registrarse como corresponde (quedaba solo la opción de editar el
  // número a mano en "✏️ Envases", que no deja constancia de CUÁNDO ni
  // DÓNDE fue a parar el envase) — pedido del usuario. Reusa todo el mismo
  // circuito de "Cambio de envase" (queda en el historial, mueve c.prestado
  // al toque y entra al cierre del día como cualquier devolución), solo que
  // no genera el envPrest del producto nuevo.
  const esSoloDevolucion = productoNuevo === "__NINGUNO__";
  return /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 10px",
      border: "1px solid #818cf8"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      marginBottom: 8,
      fontWeight: 500
    }
  }, esSoloDevolucion ? "↩️ Devolución de envase (no se cobra, no se entrega nada)" : "🔄 Cambio de envase (no se cobra)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.label,
      marginBottom: 4
    }
  }, "Se retira"), /*#__PURE__*/React.createElement("select", {
    style: s.select,
    value: productoViejo,
    onChange: e => setProductoViejo(e.target.value)
  }, (productos || []).map(p => /*#__PURE__*/React.createElement("option", {
    key: p.id,
    value: p.nombre
  }, p.nombre)))), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.label,
      marginBottom: 4
    }
  }, "Se entrega"), /*#__PURE__*/React.createElement("select", {
    style: s.select,
    value: productoNuevo,
    onChange: e => setProductoNuevo(e.target.value)
  }, [/*#__PURE__*/React.createElement("option", {
    key: "__NINGUNO__",
    value: "__NINGUNO__"
  }, "↩️ Ninguno (solo devolución)")].concat((productos || []).map(p => /*#__PURE__*/React.createElement("option", {
    key: p.id,
    value: p.nombre
  }, p.nombre)))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.label,
      marginBottom: 4
    }
  }, "Motivo"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Ej: Agua en mal estado",
    value: motivo,
    onChange: e => setMotivo(e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      flex: 1,
      fontSize: 12
    },
    onClick: onCancelar
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      flex: 2,
      fontSize: 12,
      padding: "8px"
    },
    onClick: () => {
      onConfirmar(productoViejo, esSoloDevolucion ? null : productoNuevo, motivo);
      setMotivo("Agua en mal estado");
    }
  }, esSoloDevolucion ? "✓ Registrar devolución" : "✓ Registrar cambio")));
});
// ════════════════════════════════════════════════════════════════════
// ◆  FotoClienteModal — visor/editor de foto de cliente a pantalla
//    completa UNIFICADO (📷 Cámara / 🖼 Galería / 🗑 Eliminar).
//    Uso: {abierto && <FotoClienteModal cliente={c} onCerrar={()=>setX(false)}
//            onGuardarFoto={b64 => ...guardar b64 en el cliente...} />}
// ════════════════════════════════════════════════════════════════════
function FotoClienteModal({
  cliente,
  onCerrar,
  onGuardarFoto,
  campo,
  titulo
}) {
  if (!cliente) return null;
  // campo/titulo: permiten reusar este mismo modal para más de un tipo de
  // foto por cliente (domicilio, comodato firmado, etc.) sin duplicar UI.
  const campoFoto = campo || "foto";
  const tituloFoto = titulo || "Domicilio";
  const fotoActual = cliente[campoFoto];
  const subir = async e => {
    const f = e.target.files[0];
    if (!f) return;
    const b64 = await comprimirFoto(f);
    onGuardarFoto(b64);
    onCerrar();
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: "rgba(0,0,0,0.92)",
      zIndex: 2000,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: 20
    },
    onClick: e => {
      e.stopPropagation();
      onCerrar();
    }
  }, fotoActual ? /*#__PURE__*/React.createElement("img", {
    src: fotoActual,
    alt: tituloFoto,
    style: {
      maxWidth: "100%",
      maxHeight: "60vh",
      borderRadius: 10,
      objectFit: "contain",
      marginBottom: 16
    }
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      color: "#aaa",
      fontSize: 14,
      marginBottom: 20
    }
  }, `Sin foto de ${tituloFoto.toLowerCase()} · `, cliente.nombre), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 12
    },
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      background: "#185FA5",
      color: "#e2eaf4",
      padding: "12px 20px",
      borderRadius: 10,
      fontSize: 14,
      fontWeight: 600,
      cursor: "pointer",
      textAlign: "center"
    }
  }, "📷 Cámara", /*#__PURE__*/React.createElement("input", {
    type: "file",
    accept: "image/*",
    capture: "environment",
    style: {
      display: "none"
    },
    onChange: subir
  })), /*#__PURE__*/React.createElement("label", {
    style: {
      background: "#2a3a4a",
      color: "#e2eaf4",
      padding: "12px 20px",
      borderRadius: 10,
      fontSize: 14,
      fontWeight: 600,
      cursor: "pointer",
      textAlign: "center"
    }
  }, "🖼 Galería", /*#__PURE__*/React.createElement("input", {
    type: "file",
    accept: "image/*",
    style: {
      display: "none"
    },
    onChange: subir
  })), fotoActual && /*#__PURE__*/React.createElement("button", {
    style: {
      background: "#3a2020",
      color: "#e05c5c",
      padding: "10px 14px",
      borderRadius: 10,
      fontSize: 13,
      fontWeight: 600,
      cursor: "pointer",
      border: "none"
    },
    onClick: () => {
      onGuardarFoto("");
      onCerrar();
    }
  }, "🗑")), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#aaa",
      fontSize: 11,
      marginTop: 14
    }
  }, "Tocá fuera para cerrar"));
}
const TIPO_RECORDATORIO_CONFIG = {
  visita: {
    ico: "🏠",
    label: "Visita",
    color: "#5daaff",
    bg: "#1e3a5f"
  },
  cobro: {
    ico: "💰",
    label: "Cobro",
    color: "#f5b942",
    bg: "#2e1f06"
  }
};
// ── Selector "Visita/Cobro" para recordatorios, UNIFICADO entre el modal de
//    venta (RecordatorioModal) y el formulario de la Agenda (NuevoRecordatorioForm).
function TipoRecordatorioSelector({
  tipo,
  onCambiarTipo
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 12
    }
  }, Object.entries(TIPO_RECORDATORIO_CONFIG).map(([k, tc]) => /*#__PURE__*/React.createElement("button", {
    key: k,
    style: {
      flex: 1,
      padding: "10px 8px",
      borderRadius: 10,
      border: `2px solid ${tipo === k ? tc.color : "var(--color-border-secondary)"}`,
      background: tipo === k ? tc.bg : "transparent",
      color: tipo === k ? tc.color : "var(--color-text-secondary)",
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 3
    },
    onClick: () => onCambiarTipo(k)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 20
    }
  }, tc.ico), tc.label)));
}
// ── Fila Fecha/Hora para recordatorios, misma unificación.
function FechaHoraRow({
  fecha,
  hora,
  onCambiarFecha,
  onCambiarHora
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 2
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Fecha"), /*#__PURE__*/React.createElement("input", {
    type: "date",
    style: s.input,
    value: fecha,
    onChange: e => onCambiarFecha(e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Hora"), /*#__PURE__*/React.createElement("input", {
    type: "time",
    style: s.input,
    value: hora,
    onChange: e => onCambiarHora(e.target.value)
  })));
}
// ════════════════════════════════════════════════════════════════════
// ◆  PieEnvases — pie de tarjeta de cliente UNIFICADO (todas las listas)
//    Botón ♻️ Envases + botones propios de cada pantalla + panel con Confirmar.
//    Guarda en c.prestado (sifón/bidón10/bidón20) y c.envAjuste (dispenser, sin campo directo).
//    Uso: <PieEnvases c={c} ventas={ventas} onEditar={(id,cambios)=>...}
//           izquierda={<botón opcional/>}> {botones derecha opcionales} </PieEnvases>
// ════════════════════════════════════════════════════════════════════
function PieEnvases({
  c,
  ventas,
  productos,
  onEditar,
  onPerdida,
  onPerdidaCliente,
  izquierda,
  children,
  relevamientoPendiente
}) {
  // Pedido de Guillermo (19/11/2026): antes esto era 4 claves fijas. Ahora
  // sale de la lista real de productos. Se recibe como prop (preferido,
  // todas las pantallas que usan PieEnvases ya tienen "productos" a mano) y
  // si alguna no lo pasara, cae a window._lcProductos (ver 14-app.js) como
  // respaldo — antes dependía SOLO del global, y si por cualquier motivo
  // (ej. desfasaje de caché entre archivos) no estaba poblado a tiempo, el
  // panel de Fijos/Prestados quedaba sin productos, es decir en blanco.
  const PRODS = ((productos && productos.length ? productos : (typeof window !== "undefined" && window._lcProductos)) || []).filter(p => p.trackStock !== false).map(p => [claveStockDeProducto(p), p.nombre.replace(" 1.5L", "")]);
  const KEYS = PRODS.map(([k]) => k);
  const NOMBRES = Object.fromEntries(PRODS.map(([k, lbl]) => [k, lbl]));
  const [draft, setDraft] = React.useState(null); // null = panel cerrado
  // Guard anti doble-tap (mismo patrón que registrarVenta/eliminarVenta/
  // editarVenta en 14-app.js): sin esto, tocar "Confirmar" dos veces
  // seguidas -- común mientras se espera el diálogo de confirmación --
  // corregía los envases una vez pero movía el stock y dejaba el
  // registro de "Envases fijos de cliente" DOS veces (se veía duplicado
  // en "Movimiento de envases de hoy" de la Planilla).
  const [confirmando, setConfirmando] = React.useState(false);
  const [mostrarPerdida, setMostrarPerdida] = React.useState(false);
  const [prodPerdida, setProdPerdida] = React.useState("sifon");
  const [cantPerdida, setCantPerdida] = React.useState("");
  const confirmarPerdidaCliente = () => {
    const cant = Math.round(Number(cantPerdida) || 0);
    if (cant <= 0) return;
    // OJO: acá NO se usa onEditar (ese asume que lo que baja del fijo del
    // cliente volvió al depósito, ver ajustarStockFijoCliente en 14-app.js).
    // Un envase roto/perdido nunca volvió a ningún lado — se da de baja
    // directo con onPerdidaCliente, que reduce el fijo del cliente sin
    // acreditarle nada a Casa.
    if (onPerdidaCliente) {
      onPerdidaCliente(c.id, prodPerdida, cant);
    } else {
      // Fallback por si algún lugar todavía no pasa el prop nuevo.
      const nuevoValor = Math.max(0, (Number(c[prodPerdida]) || 0) - cant);
      onEditar(c.id, {
        [prodPerdida]: nuevoValor
      });
      onPerdida && onPerdida({
        [prodPerdida]: cant
      }, "Roto/perdido en lo del cliente", c.nombre);
    }
    setMostrarPerdida(false);
    setCantPerdida("");
  };
  const abrir = () => {
    setDraft({
      fijos: Object.fromEntries(KEYS.map(k => [k, Number(c[k]) || 0])),
      prest: Object.fromEntries(KEYS.map(k => [k, prestadoClienteDe(c, k, ventas)]))
    });
  };
  // Corregir envases a mano ahora pide confirmación (con el detalle de qué
  // cambia) y deja registro — antes se guardaba directo al tocar "Confirmar"
  // sin dejar rastro, así que si algo quedaba mal cargado no había forma de
  // saber qué se había tocado ni cuándo (pedido del usuario, a raíz de
  // encontrar clientes con envases "de más" sin explicación).
  const confirmar = async () => {
    if (confirmando) return;
    setConfirmando(true);
    // Relevamiento de envases (pedido 31/12/2026): tocar "Confirmar" acá
    // --haya cambiado algo o no-- cuenta como "ya revisé a este cliente"
    // mientras el relevamiento está activo (ver marcarRevisadoRelevamiento
    // en 14-app.js). Sin paso extra para no agregarle fricción.
    window._lcMarcarRevisadoRelevamiento && window._lcMarcarRevisadoRelevamiento(c.id);
    const cambios = [];
    KEYS.forEach(k => {
      const antesFijo = Number(c[k]) || 0;
      const despuesFijo = Math.max(0, draft.fijos[k]);
      if (despuesFijo !== antesFijo) cambios.push({
        producto: NOMBRES[k],
        campo: "Fijos",
        antes: antesFijo,
        despues: despuesFijo
      });
      const antesPrest = prestadoClienteDe(c, k, ventas);
      const despuesPrest = Math.max(0, draft.prest[k]);
      if (despuesPrest !== antesPrest) cambios.push({
        producto: NOMBRES[k],
        campo: "Prestados",
        antes: antesPrest,
        despues: despuesPrest
      });
    });
    if (!cambios.length) {
      setDraft(null);
      setConfirmando(false);
      return;
    }
    const detalle = cambios.map(x => `· ${x.producto} (${x.campo}): ${x.antes} → ${x.despues}`).join("\n");
    const ok = await window.lcConfirm(`Vas a corregir envases de "${c.nombre}":\n\n${detalle}\n\n¿Confirmar?`, {
      okText: "Sí, corregir",
      cancelText: "Cancelar"
    });
    if (!ok) {
      setConfirmando(false);
      return;
    }
    // Los 4 productos (incluido dispenser) se guardan directo en c.prestado
    // — es un campo estable que se mantiene solo, sumando/restando en cada
    // venta (ver aplicarMovimientoEnvases en 14-app.js). Antes dispenser
    // quedaba afuera de este modelo y la edición manual acá se guardaba en
    // envAjuste, un campo que prestadoClienteDe ya no lee una vez que
    // c.prestado.dispenser existe — la edición manual quedaba "perdida".
    onEditar(c.id, {
      ...Object.fromEntries(KEYS.map(k => [k, Math.max(0, draft.fijos[k])])),
      prestado: {
        ...(c.prestado || {}),
        ...Object.fromEntries(KEYS.map(k => [k, Math.max(0, draft.prest[k])]))
      }
    });
    // Deja constancia de la corrección manual (quién... bueno, no hay login
    // individual, pero sí cliente/producto/antes/después/cuándo). Lo expone
    // App como window._lcRegistrarAjusteEnvases (ver 14-app.js) — mismo
    // patrón que window._lcIrA, para no tener que pasar un prop nuevo por
    // las 6 pantallas que usan PieEnvases.
    window._lcRegistrarAjusteEnvases && window._lcRegistrarAjusteEnvases(c.id, c.nombre, cambios);
    setDraft(null);
    setConfirmando(false);
  };
  const abierto = !!draft;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
      marginTop: 10,
      borderTop: "0.5px solid var(--color-border-tertiary)",
      paddingTop: 8
    }
  }, izquierda || null, /*#__PURE__*/React.createElement("button", {
    // Pedido de Guillermo (31/12/2026): mientras NO hay relevamiento
    // pendiente para este cliente (ya lo revisó esta ronda, o no está
    // activa la ventana de enero/junio) el botón queda chiquito y discreto
    // -- casi un ícono -- para no competir visualmente con el resto de la
    // pantalla. Sigue siendo el mismo botón (se puede tocar para corregir
    // envases cualquier día del año), solo cambia el tamaño/color. Cuando
    // SÍ hay relevamiento pendiente para este cliente, vuelve a su tamaño
    // normal en rojo (ver "📦 Relevamiento ⚠️" más abajo).
    style: {
      fontSize: relevamientoPendiente || abierto ? 11 : 10,
      fontWeight: 600,
      padding: relevamientoPendiente || abierto ? "5px 12px" : "3px 6px",
      borderRadius: 20,
      cursor: "pointer",
      opacity: relevamientoPendiente || abierto ? 1 : 0.55,
      background: relevamientoPendiente ? "var(--color-background-danger)" : abierto ? "var(--color-background-warning)" : "var(--color-background-tertiary)",
      color: relevamientoPendiente ? "var(--color-text-danger)" : abierto ? "var(--color-text-warning)" : "var(--color-text-secondary)",
      border: relevamientoPendiente ? "1px solid var(--color-border-danger)" : abierto ? "1px solid var(--color-border-warning)" : "0.5px solid var(--color-border-secondary)"
    },
    onClick: e => {
      e.stopPropagation();
      abierto ? setDraft(null) : abrir();
    }
  }, relevamientoPendiente ? "📦 Relevamiento ⚠️" : abierto ? "♻️ Envases" : "♻️"), children), abierto && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8,
      background: "var(--color-background-tertiary)",
      borderRadius: 8,
      padding: "8px 10px"
    },
    onClick: e => e.stopPropagation()
  }, null, [["fijos", "🏠 Fijos"], ["prest", "📦 Prestados"]].map(([t, l]) => /*#__PURE__*/React.createElement("div", {
    key: t,
    style: {
      marginBottom: 7
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: t === "prest" ? "var(--color-text-warning)" : "var(--color-text-secondary)",
      marginBottom: 4
    }
  }, l), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 5
    }
  }, KEYS.map(k => /*#__PURE__*/React.createElement("label", {
    key: k,
    style: {
      display: "flex",
      alignItems: "center",
      gap: 4,
      background: "var(--color-background-secondary)",
      borderRadius: 6,
      padding: "3px 5px 3px 7px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10.5,
      color: "var(--color-text-tertiary)"
    }
  }, NOMBRES[k]), /*#__PURE__*/React.createElement("input", {
    type: "number",
    value: draft[t][k],
    onChange: e => {
      const n = Math.round(Number(e.target.value) || 0);
      setDraft(d => ({
        ...d,
        [t]: {
          ...d[t],
          [k]: n
        }
      }));
    },
    style: {
      ...s.inputNum,
      width: 38,
      padding: "4px 2px",
      fontSize: 13,
      textAlign: "center",
      fontWeight: t === "prest" && draft[t][k] !== 0 ? 600 : 400,
      color: t === "prest" ? draft[t][k] > 0 ? "var(--color-text-warning)" : draft[t][k] < 0 ? "var(--color-text-success)" : "var(--color-text-primary)" : "var(--color-text-primary)"
    }
  })))))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)",
      margin: "2px 0 6px"
    }
  }, "Prestados = total extra que tiene hoy · 0 = devolvió todo"), !mostrarPerdida ? /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "none",
      border: "none",
      color: "var(--color-text-danger)",
      fontSize: 11,
      fontWeight: 500,
      cursor: "pointer",
      padding: "4px 0",
      textAlign: "left",
      marginBottom: 6
    },
    onClick: e => {
      e.stopPropagation();
      setMostrarPerdida(true);
    }
  }, "💔 Se le rompió/perdió un envase") : /*#__PURE__*/React.createElement("div", {
    style: {
      background: "var(--color-background-secondary)",
      borderRadius: 7,
      padding: 8,
      marginBottom: 8
    },
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-danger)",
      fontWeight: 500,
      marginBottom: 6
    }
  }, "💔 Registrar roto/perdido de ", c.nombre), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 60px",
      gap: 6,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement("select", {
    value: prodPerdida,
    onChange: e => setProdPerdida(e.target.value),
    style: {
      ...s.inputNum,
      padding: "6px 4px",
      fontSize: 12,
      textAlign: "left"
    }
  }, PRODS.map(([k, lbl]) => /*#__PURE__*/React.createElement("option", {
    key: k,
    value: k
  }, lbl))), /*#__PURE__*/React.createElement("input", {
    type: "number",
    min: 1,
    placeholder: "Cant.",
    value: cantPerdida,
    onChange: e => setCantPerdida(e.target.value),
    style: {
      ...s.inputNum,
      padding: "6px 4px",
      fontSize: 12,
      textAlign: "center"
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      flex: 1,
      fontSize: 11,
      padding: "6px"
    },
    onClick: () => {
      setMostrarPerdida(false);
      setCantPerdida("");
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    style: {
      flex: 2,
      background: "var(--color-background-danger)",
      color: "var(--color-text-danger)",
      border: "1px solid var(--color-border-danger)",
      borderRadius: 7,
      padding: "7px",
      fontSize: 12,
      fontWeight: 600,
      cursor: "pointer"
    },
    onClick: confirmarPerdidaCliente
  }, "Confirmar pérdida")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)",
      marginTop: 5
    }
  }, "Se descuenta directo de lo que este cliente tiene asignado, y queda anotado en Stock → Pérdidas.")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      flex: 1,
      fontSize: 12
    },
    onClick: e => {
      e.stopPropagation();
      setDraft(null);
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    style: {
      flex: 2,
      background: "#1d9e75",
      color: "#fff",
      border: "none",
      borderRadius: 8,
      padding: "9px",
      fontSize: 13,
      fontWeight: 600,
      cursor: "pointer"
    },
    disabled: confirmando,
    onClick: e => {
      e.stopPropagation();
      confirmar();
    }
  }, confirmando ? "..." : "✓ Confirmar"))));
}

// ════════════════════════════════════════════════════════════════════
// ◆  FormCliente — formulario de cliente UNIFICADO (crear y editar)
//    Usado en: Nuevo cliente, Editar desde el perfil, Editar en Gestión.
//    Los envases prestados NO van acá: se editan con ♻️ Envases (PieEnvases).
// ════════════════════════════════════════════════════════════════════
// ── MapaUbicacion — mapa chico (Leaflet + OpenStreetMap, sin API key) con
//    pin arrastrable, para cargar/corregir la ubicación de un cliente A
//    MANO — pensado para cuando el comodato se llena en papel en la casa y
//    el cliente se carga en la app más tarde (no siempre se puede usar
//    "mi ubicación actual" porque ya no se está ahí physicalmente).
//    Uso: <MapaUbicacion lat={..} lng={..} onCambiar={(lat,lng)=>...} />
// ════════════════════════════════════════════════════════════════════
function MapaUbicacion({
  lat,
  lng,
  onCambiar
}) {
  const contRef = React.useRef(null);
  const mapRef = React.useRef(null);
  const markerRef = React.useRef(null);
  const [busq, setBusq] = React.useState("");
  const [buscando, setBuscando] = React.useState(false);
  const armarMarker = (map, la, ln) => {
    const m = window.L.marker([la, ln], {
      draggable: true
    }).addTo(map);
    m.on("dragend", () => {
      const p = m.getLatLng();
      onCambiar(p.lat, p.lng);
    });
    return m;
  };
  React.useEffect(() => {
    if (!window.L || !contRef.current || mapRef.current) return;
    // Sin ubicación previa: arranca centrado en San Miguel de Tucumán (zona
    // de trabajo) — con ubicación previa, centrado ahí con el pin puesto.
    const hay = lat != null && lng != null;
    const centro = hay ? [lat, lng] : [-26.8083, -65.2176];
    const map = window.L.map(contRef.current, {
      attributionControl: false
    }).setView(centro, hay ? 17 : 13);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19
    }).addTo(map);
    if (hay) markerRef.current = armarMarker(map, lat, lng);
    map.on("click", e => {
      const {
        lat: la,
        lng: ln
      } = e.latlng;
      if (markerRef.current) markerRef.current.setLatLng([la, ln]);else markerRef.current = armarMarker(map, la, ln);
      onCambiar(la, ln);
    });
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 200);
  }, []);
  // Si lat/lng cambian desde afuera (ej: botón "Usar mi ubicación actual"),
  // mover/crear el pin y recentrar sin reinicializar todo el mapa.
  React.useEffect(() => {
    if (!mapRef.current || !window.L || lat == null || lng == null) return;
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);else markerRef.current = armarMarker(mapRef.current, lat, lng);
    mapRef.current.setView([lat, lng], Math.max(mapRef.current.getZoom(), 16));
  }, [lat, lng]);
  const buscar = async () => {
    if (!busq.trim() || !mapRef.current) return;
    setBuscando(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(busq + ", Tucumán, Argentina")}`);
      const data = await res.json();
      if (data && data[0]) {
        mapRef.current.setView([Number(data[0].lat), Number(data[0].lon)], 17);
      } else {
        alert("No encontré esa dirección — probá con el barrio, o movete en el mapa a mano hasta la zona y tocá para poner el pin.");
      }
    } catch (e) {
      alert("No se pudo buscar (revisá la conexión) — movete en el mapa a mano hasta encontrar la zona.");
    }
    setBuscando(false);
  };
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.input,
      flex: 1
    },
    placeholder: "Buscar calle/barrio para ubicar el mapa...",
    value: busq,
    onChange: e => setBusq(e.target.value),
    onKeyDown: e => {
      if (e.key === "Enter") {
        e.preventDefault();
        buscar();
      }
    }
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "6px 10px"
    },
    onClick: buscar,
    disabled: buscando
  }, buscando ? "..." : "🔍")), /*#__PURE__*/React.createElement("div", {
    ref: contRef,
    style: {
      height: 180,
      borderRadius: 10,
      overflow: "hidden",
      border: "0.5px solid var(--color-border-secondary)"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 4
    }
  }, "Tocá el mapa o arrastrá el pin para marcar la ubicación exacta."));
}
function FormCliente({
  inicial,
  onGuardar,
  onEliminarCliente,
  textoGuardar
}) {
  const [datos, setDatos] = React.useState({
    ...(inicial || {})
  });
  const [gpsEstado, setGpsEstado] = React.useState("");
  const [mostrarFotoComodato, setMostrarFotoComodato] = React.useState(false);
  const [mostrarFotoCasa, setMostrarFotoCasa] = React.useState(false);
  const set = (k, v) => setDatos(d => ({
    ...d,
    [k]: v
  }));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "8px 10px",
      borderRadius: 8,
      border: "1px dashed #b794f6",
      background: "rgba(183,148,246,0.06)",
      cursor: "pointer"
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: !!datos.esProspecto,
    onChange: e => set("esProspecto", e.target.checked)
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, "🔸 Es prospecto (todavía no es cliente fijo — se confirma solo tras 5 compras en su día)")), /*#__PURE__*/React.createElement("div", {
    style: s.grid2
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Día de reparto"), /*#__PURE__*/React.createElement("select", {
    style: s.select,
    value: datos.dia || "Martes",
    onChange: e => set("dia", e.target.value)
  }, DIAS.map(d => /*#__PURE__*/React.createElement("option", {
    key: d,
    value: d
  }, d)))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Número de orden"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    type: "number",
    min: 1,
    placeholder: "ej: 5",
    value: datos.orden || "",
    onChange: e => set("orden", Number(e.target.value) || "")
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Nombre y apellido *"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Nombre completo",
    value: datos.nombre || "",
    onChange: e => set("nombre", e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    style: s.grid2
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Barrio"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Barrio",
    value: datos.barrio || "",
    onChange: e => set("barrio", e.target.value)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Sector"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Sector",
    value: datos.sector || "",
    onChange: e => set("sector", e.target.value)
  }))), /*#__PURE__*/React.createElement("div", {
    style: s.grid3
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Manzana"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Mz",
    value: datos.manzana || "",
    onChange: e => set("manzana", e.target.value)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Lote"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Lote",
    value: datos.lote || "",
    onChange: e => set("lote", e.target.value)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Casa/Dpto"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Casa",
    value: datos.aclaracion || "",
    onChange: e => set("aclaracion", e.target.value)
  }))), /*#__PURE__*/React.createElement("div", {
    style: s.grid2
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Calle"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Calle",
    value: datos.calle || "",
    onChange: e => set("calle", e.target.value)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Número"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "Nro",
    value: datos.nro || "",
    onChange: e => set("nro", e.target.value)
  }))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Teléfono (sin 0 ni 15)"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "3816559000",
    value: datos.telefono || "",
    onChange: e => set("telefono", e.target.value)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Link Google Maps"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "https://maps.app.goo.gl/...",
    value: datos.maps || "",
    onChange: e => set("maps", e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "6px 10px"
    },
    onClick: () => {
      if (!navigator.geolocation) {
        setGpsEstado("⚠ Este teléfono/navegador no permite ubicación GPS.");
        return;
      }
      setGpsEstado("📡 Buscando ubicación...");
      navigator.geolocation.getCurrentPosition(pos => {
        const {
          latitude,
          longitude
        } = pos.coords;
        setDatos(d => ({
          ...d,
          lat: latitude,
          lng: longitude,
          maps: `https://www.google.com/maps?q=${latitude},${longitude}`
        }));
        setGpsEstado("✓ Ubicación guardada");
      }, () => {
        setGpsEstado("⚠ No se pudo obtener la ubicación (revisá que el GPS esté prendido y dale permiso al navegador).");
      }, {
        enableHighAccuracy: true,
        timeout: 10000
      });
    }
  }, "📍 Usar mi ubicación actual"), (gpsEstado || datos.lat && datos.lng) && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: gpsEstado.startsWith("⚠") ? "var(--color-text-warning)" : "var(--color-text-success)"
    }
  }, gpsEstado || "✓ Ya tiene ubicación guardada"))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Ubicación en el mapa (buscá, tocá o arrastrá el pin)"), /*#__PURE__*/React.createElement(MapaUbicacion, {
    lat: datos.lat,
    lng: datos.lng,
    onCambiar: (la, ln) => setDatos(d => ({
      ...d,
      lat: la,
      lng: ln,
      maps: `https://www.google.com/maps?q=${la},${ln}`
    }))
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Foto de la casa (útil cuando el mapa no tiene imagen de la zona)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10
    }
  }, datos.foto && /*#__PURE__*/React.createElement("img", {
    src: datos.foto,
    alt: "Domicilio",
    onClick: () => setMostrarFotoCasa(true),
    style: {
      width: 44,
      height: 44,
      objectFit: "cover",
      borderRadius: 8,
      border: "0.5px solid var(--color-border-secondary)",
      cursor: "pointer"
    }
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "6px 10px"
    },
    onClick: () => setMostrarFotoCasa(true)
  }, datos.foto ? "🏠 Cambiar foto" : "📷 Cargar foto de la casa")), mostrarFotoCasa && /*#__PURE__*/React.createElement(FotoClienteModal, {
    cliente: datos,
    campo: "foto",
    titulo: "Domicilio",
    onCerrar: () => setMostrarFotoCasa(false),
    onGuardarFoto: b64 => set("foto", b64)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Foto del comodato (la ficha en papel que firma el cliente)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10
    }
  }, datos.fotoComodato && /*#__PURE__*/React.createElement("img", {
    src: datos.fotoComodato,
    alt: "Comodato",
    onClick: () => setMostrarFotoComodato(true),
    style: {
      width: 44,
      height: 44,
      objectFit: "cover",
      borderRadius: 8,
      border: "0.5px solid var(--color-border-secondary)",
      cursor: "pointer"
    }
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "6px 10px"
    },
    onClick: () => setMostrarFotoComodato(true)
  }, datos.fotoComodato ? "📄 Cambiar foto" : "📷 Cargar foto del comodato")), mostrarFotoComodato && /*#__PURE__*/React.createElement(FotoClienteModal, {
    cliente: datos,
    campo: "fotoComodato",
    titulo: "Comodato",
    onCerrar: () => setMostrarFotoComodato(false),
    onGuardarFoto: b64 => set("fotoComodato", b64)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Notas rápidas (timbre roto, perro, cobrar deuda, etc.)"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    placeholder: "ej: timbre roto, cobrar $2000...",
    value: datos.notas || "",
    onChange: e => set("notas", e.target.value)
  })), /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.label,
      marginTop: 4
    }
  }, "Envases habituales asignados"), /*#__PURE__*/React.createElement("div", {
    style: s.grid3
  }, [["sifon", "Sifón"], ["bidon10", "Bidón 10L"], ["bidon20", "Bidón 20L"]].map(([k, l]) => /*#__PURE__*/React.createElement("div", {
    key: k
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.label,
      textAlign: "center"
    }
  }, l), /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.input,
      textAlign: "center"
    },
    type: "number",
    min: 0,
    value: datos[k] || 0,
    onChange: e => set(k, Number(e.target.value))
  })))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Dispenser en comodato"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "5px 14px",
      fontSize: 18,
      lineHeight: 1
    },
    onClick: () => set("dispenser", Math.max(0, (datos.dispenser || 0) - 1))
  }, "−"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 500,
      minWidth: 28,
      textAlign: "center",
      color: "var(--color-text-primary)"
    }
  }, datos.dispenser || 0), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "5px 14px",
      fontSize: 18,
      lineHeight: 1
    },
    onClick: () => set("dispenser", (datos.dispenser || 0) + 1)
  }, "+"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, "unidades"))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, "💡 Los envases prestados (extra) se ajustan con el botón ♻️ Envases."), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "4px 0",
      background: "var(--color-background-tertiary)",
      padding: "10px 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-secondary)",
      marginBottom: 8
    }
  }, "Saldo del cliente"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 6
    }
  }, [["favor", "A favor"], ["deuda", "Debe"], ["cero", "Sin saldo"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    style: {
      flex: 1,
      fontSize: 11,
      padding: "6px 4px",
      borderRadius: 8,
      border: "0.5px solid var(--color-border-secondary)",
      cursor: "pointer",
      background: datos._tipoSaldo === v ? "#185FA5" : "var(--color-background-secondary)",
      color: datos._tipoSaldo === v ? "#e2eaf4" : "var(--color-text-secondary)"
    },
    onClick: () => set("_tipoSaldo", v)
  }, l))), datos._tipoSaldo && datos._tipoSaldo !== "cero" && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, datos._tipoSaldo === "favor" ? "Monto a favor ($)" : "Monto que debe ($)"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    type: "number",
    min: 0,
    placeholder: "0",
    value: datos._montoSaldo || "",
    onChange: e => set("_montoSaldo", e.target.value)
  })), (datos.saldo || 0) !== 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: datos.saldo < 0 ? "var(--color-text-danger)" : "var(--color-text-success)",
      marginTop: 4
    }
  }, "Saldo actual: ", fmt(datos.saldo), " · ", datos.saldo < 0 ? "Debe" : "A favor"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "O ingresá el saldo directamente (−negativo = debe · +positivo = a favor)"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    type: "number",
    placeholder: "ej: -2500 o 1800",
    value: datos._saldoDirecto ?? "",
    onChange: e => set("_saldoDirecto", e.target.value)
  }))), !datos.id && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "4px 0",
      background: "rgba(245,185,66,0.08)",
      border: "1px dashed #f5b942",
      padding: "10px 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 600,
      color: "#f5b942",
      marginBottom: 8
    }
  }, "🎁 Cobro de promoción (opcional)"), /*#__PURE__*/React.createElement("div", {
    style: s.grid2
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Monto cobrado"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    type: "number",
    min: 0,
    placeholder: "ej: 2000",
    value: datos.promoMonto ?? "",
    onChange: e => set("promoMonto", e.target.value)
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Forma de pago"), /*#__PURE__*/React.createElement("select", {
    style: s.select,
    value: datos.promoFormaPago || "efectivo",
    onChange: e => set("promoFormaPago", e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "efectivo"
  }, "Efectivo"), /*#__PURE__*/React.createElement("option", {
    value: "transferencia"
  }, "Transferencia")))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 6
    }
  }, "No se cuenta como venta — queda aparte, en \"Promociones\" dentro del Resumen del día.")), datos.foto && /*#__PURE__*/React.createElement("img", {
    src: datos.foto,
    alt: "Domicilio",
    style: {
      width: "100%",
      borderRadius: 8,
      maxHeight: 160,
      objectFit: "cover"
    }
  }), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      marginTop: 4,
      opacity: !datos.nombre ? 0.45 : 1
    },
    disabled: !datos.nombre,
    onClick: () => {
      let saldo = datos.saldo || 0;
      if (datos._tipoSaldo === "favor") saldo = Math.abs(Number(datos._montoSaldo) || 0);
      if (datos._tipoSaldo === "deuda") saldo = -Math.abs(Number(datos._montoSaldo) || 0);
      if (datos._tipoSaldo === "cero") saldo = 0;
      if (datos._saldoDirecto !== undefined && datos._saldoDirecto !== "") saldo = Number(datos._saldoDirecto);
      onGuardar({
        ...datos,
        saldo
      });
    }
  }, textoGuardar || "Guardar cliente"), onEliminarCliente && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16,
      paddingTop: 12,
      borderTop: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnDanger,
      width: "100%",
      padding: "10px",
      fontSize: 13
    },
    onClick: () => {
      if (window.confirm(`¿Eliminar a ${datos.nombre}? Se borrarán también todas sus ventas.`)) onEliminarCliente();
    }
  }, "Eliminar cliente permanentemente")));
}

// ════════════════════════════════════════════════════════════════════
// ◆  HeaderBotones / HeaderApp — encabezado estándar: "Empresa · Pantalla"
//    + sol/M adentro del recuadro, conectado al selector de temas real
//    (antes usaba un interruptor aparte que no tenía nada que ver)
// ════════════════════════════════════════════════════════════════════
const SCALE_LABELS_LC = ["S", "M", "L", "XL"];
function _flipModoTemaLC(id) {
  if (id.startsWith("oscuro-")) return "claro-" + id.slice(7);
  if (id.startsWith("claro-")) return "oscuro-" + id.slice(6);
  return id;
}
function HeaderBotones() {
  const [temaId, setTemaIdLocal] = React.useState(getTemaLC);
  const [scaleIdx, setScaleIdxLocal] = React.useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cat_scale_v1") || "1");
    } catch {
      return 1;
    }
  });
  const modoActual = TEMAS_LC[temaId]?.modo || "oscuro";
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const nuevoId = _flipModoTemaLC(temaId);
      if (!TEMAS_LC[nuevoId]) return; // no debería pasar, pero por las dudas no rompe nada
      localStorage.setItem("lc_tema", JSON.stringify(nuevoId)); // guardar primero, siempre
      setTemaIdLocal(nuevoId);
      try {
        aplicarTemaLC(nuevoId);
      } catch (e) {
        console.warn("Error al cambiar de modo:", e);
      }
    },
    style: {
      padding: "6px 10px",
      borderRadius: 8,
      border: "none",
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-secondary)",
      fontSize: 14,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0
    },
    title: "Cambiar modo claro/oscuro"
  }, modoActual === "oscuro" ? "☀️" : "🌙"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      const nv = (scaleIdx + 1) % 4;
      setScaleIdxLocal(nv);
      if (window._setScaleIdxLC) window._setScaleIdxLC(nv);
    },
    style: {
      padding: "6px 10px",
      borderRadius: 8,
      border: "none",
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-secondary)",
      fontSize: 13,
      fontWeight: 600,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0
    },
    title: "Tamaño de texto"
  }, SCALE_LABELS_LC[scaleIdx]));
}
// ── Reloj del encabezado ─────────────────────────────────────────────────────
// Franja fina debajo del título: fecha completa a la izquierda, hora a la
// derecha. Va SIN línea divisoria y con el mismo fondo que el encabezado, así
// se lee como una sola pieza y no como dos barras apiladas.
// Se actualiza al empezar cada minuto (no cada 60s desde que cargó, así el
// cambio de minuto coincide con el reloj del teléfono), y también al volver a
// la app: si el celular estuvo dormido, el intervalo puede haber quedado
// parado y la hora vieja en pantalla.
const _LC_DIAS_LARGO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const _LC_MESES_LARGO = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function RelojHeaderLC() {
  const [ahora, setAhora] = React.useState(() => new Date());
  React.useEffect(() => {
    let tid = null;
    const programar = () => {
      const d = new Date();
      setAhora(d);
      // Milisegundos que faltan para el próximo minuto en punto.
      const falta = 60000 - (d.getSeconds() * 1000 + d.getMilliseconds());
      tid = setTimeout(programar, falta + 50);
    };
    programar();
    const alVolver = () => {
      if (document.visibilityState === "visible") {
        if (tid) clearTimeout(tid);
        programar();
      }
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      if (tid) clearTimeout(tid);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);
  const hh = String(ahora.getHours()).padStart(2, "0");
  const mm = String(ahora.getMinutes()).padStart(2, "0");
  const fecha = `${_LC_DIAS_LARGO[ahora.getDay()]} ${ahora.getDate()} de ${_LC_MESES_LARGO[ahora.getMonth()]}`;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: 10,
      padding: "0 14px 7px",
      fontSize: 11.5,
      color: "var(--color-text-tertiary)"
    },
    title: "Fecha y hora del dispositivo"
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    }
  }, fecha), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "var(--color-text-secondary)",
      fontWeight: 500,
      flexShrink: 0,
      fontVariantNumeric: "tabular-nums"
    }
  }, hh, ":", mm));
}
function HeaderApp({
  titulo,
  onVolver,
  logo
}) {
  const negocio = (() => {
    try {
      return JSON.parse(localStorage.getItem("lc_negocio_nombre") || '"La Catalina"');
    } catch {
      return "La Catalina";
    }
  })();
  // El encabezado y la franja de fecha/hora van adentro de un mismo bloque
  // pegajoso: el bloque lleva el fondo y la única línea (la de abajo), y la
  // fila de arriba las pierde. Si la fila conservara su propio borde, entre el
  // título y la fecha quedaría una línea de más.
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "sticky",
      top: 0,
      zIndex: 10,
      background: "var(--color-background-secondary)",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.header,
      position: "static",
      background: "none",
      borderBottom: "none",
      paddingBottom: 4
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: s.backBtn,
    onClick: onVolver
  }, "← Volver"), logo
  // Logo 2027 (pedido 2026-12-14): en el menú de días va la imagen del
  // logo centrada en lugar del texto. La sombra suave lo separa del fondo
  // en los temas oscuros y no molesta en los claros.
  ? /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      cursor: "pointer"
    },
    onClick: () => window._lcIrInicio && window._lcIrInicio(),
    title: "Ir al inicio"
  }, /*#__PURE__*/React.createElement("img", {
    src: "img/logo-2027.png",
    alt: negocio,
    style: {
      height: 52,
      width: "auto",
      maxWidth: "100%",
      objectFit: "contain",
      display: "block",
      filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.45))"
    }
  }))
  : /*#__PURE__*/React.createElement("span", {
    style: {
      ...s.headerTitle,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
      cursor: "pointer"
    },
    onClick: () => window._lcIrInicio && window._lcIrInicio(),
    title: "Ir al inicio"
  }, titulo ? `${negocio} · ${titulo}` : negocio), /*#__PURE__*/React.createElement(HeaderBotones, null)), /*#__PURE__*/React.createElement(RelojHeaderLC, null));
}
// Marca de agua del logo LC (pedido 2026-12-14): tenue, fija en el centro,
// detrás de todo el contenido y sin bloquear toques. Va como primer hijo de
// una pantalla con isolation:"isolate", así el zIndex -1 la deja detrás de
// las tarjetas pero arriba del fondo del tema.
function MarcaAguaLC() {
  return /*#__PURE__*/React.createElement("div", {
    "aria-hidden": true,
    style: {
      position: "fixed",
      left: "50%",
      top: "56%",
      transform: "translate(-50%, -50%)",
      width: "min(84vw, 400px)",
      height: "42vh",
      background: "url(img/lc-marca.png) center / contain no-repeat",
      opacity: 0.10,
      zIndex: -1,
      pointerEvents: "none"
    }
  });
}


// ── Cartel flotante (window.lcToast) — 15/12/2026 ─────────────────────────
// Se usaba en varios lugares (avisos de Emma Control, migración) pero nunca
// estaba definido, así que esos avisos no se veían. Cartel abajo de la
// pantalla, texto blanco sobre fondo sólido (verde / ámbar oscuro / azul),
// se va solo o con un toque.
if (typeof window !== "undefined" && !window.lcToast) {
  window.lcToast = function (msg, tipo, ms) {
    try {
      const fondos = { ok: "#0f6b3a", warn: "#8a4b00", error: "#9b1c1c", info: "#1e4f8a" };
      const prev = document.getElementById("lc-toast");
      if (prev) prev.remove();
      const el = document.createElement("div");
      el.id = "lc-toast";
      el.setAttribute("role", "status");
      el.textContent = String(msg || "");
      el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;" +
        "max-width:min(92vw,460px);width:max-content;padding:14px 18px;border-radius:12px;" +
        "background:" + (fondos[tipo] || fondos.info) + ";color:#ffffff;font-size:15px;font-weight:600;" +
        "line-height:1.4;box-shadow:0 6px 24px rgba(0,0,0,.45);text-align:center;cursor:pointer;";
      el.onclick = function () { el.remove(); };
      document.body.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.remove(); }, Number(ms) || 4000);
    } catch (e) {}
  };
}
