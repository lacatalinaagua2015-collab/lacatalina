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
