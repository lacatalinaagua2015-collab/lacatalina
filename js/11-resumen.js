// ════════════════════════════════════════════════════════════════════
// ◆  11-resumen.js — Resumen, exportar, importar, Calculadora
// ════════════════════════════════════════════════════════════════════

function Resumen({
  ventas,
  clientes,
  productos,
  planillas,
  noVisitas,
  onVolver,
  onSeleccionarCliente
}) {
  const [filtro, setFiltro] = React.useState("mes"); // mes | anio | todo | dia
  const [mesSel, setMesSel] = React.useState(() => new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [diaSel, setDiaSel] = React.useState("todos");
  const chartRefs = {
    bar: React.useRef(null),
    donut: React.useRef(null),
    line: React.useRef(null)
  };
  const chartInst = React.useRef({});

  // ── Filtrado ──────────────────────────────────────────────────────────────
  const filtradas = React.useMemo(() => {
    let r = ventas;
    if (filtro === "mes") r = r.filter(v => (v.fechaKey || v.fecha || "").slice(0, 7) === mesSel);
    if (filtro === "anio") r = r.filter(v => (v.fechaKey || v.fecha || "").slice(0, 4) === mesSel.slice(0, 4));
    if (filtro === "dia") r = diaSel === "todos" ? r : r.filter(v => v.dia === diaSel);
    return r;
  }, [ventas, filtro, mesSel, diaSel]);

  // ── Métricas ──────────────────────────────────────────────────────────────
  const ventasReales = filtradas.filter(v => !v._esMixtoTrans);
  const totalNeto = ventasReales.reduce((a, v) => a + (v.neto || 0), 0);
  const totalGan = ventasReales.reduce((a, v) => a + (v.ganancia || 0), 0);
  const totalCosto = ventasReales.reduce((a, v) => a + (v.costo || 0), 0);
  const cobEfectivo = ventasReales.filter(v => v.pago === "contado").reduce((a, v) => a + (v.montoEfec > 0 ? v.montoEfec : v.neto || 0), 0);
  const cobTrans = filtradas.filter(v => v.pago === "transferencia").reduce((a, v) => a + (v._esMixtoTrans ? v.neto : v.neto) || 0, 0);
  const cobFiado = ventasReales.filter(v => v.pago === "fiado").reduce((a, v) => a + (v.neto || 0), 0);
  const cobSaldos = filtradas.reduce((a, v) => {
    const e = (v.pagadoNum || 0) - (v.neto || 0);
    return a + (e > 0 ? e : 0);
  }, 0);
  const porPago = {
    contado: cobEfectivo,
    transferencia: cobTrans,
    fiado: cobFiado
  };
  const cantidades = {};
  productos.forEach(p => {
    cantidades[p.nombre] = 0;
  });
  filtradas.forEach(v => v.detalle.forEach(d => {
    cantidades[d.nombre] = (cantidades[d.nombre] || 0) + d.cantidad;
  }));
  const conDeuda = clientes.filter(c => c.saldo < 0);
  const conFavor = clientes.filter(c => c.saldo > 0);

  // ── Promedios del período filtrado (pedido 2/1/2027) ───────────────────────
  const ventasRealesFiltro = filtradas.filter(v => !v._esCobro && !v._esAjuste && !v._esCambio && !v._esMixtoTrans);
  const diasConVentaFiltro = new Set(ventasRealesFiltro.map(v => v.fechaKey || (v.fecha || "").slice(0, 10)).filter(Boolean));
  const clientesConVentaFiltro = new Set(ventasRealesFiltro.map(v => v.clienteId));
  const promedioPorVenta = ventasRealesFiltro.length > 0 ? totalNeto / ventasRealesFiltro.length : 0;
  const promedioPorDiaActivo = diasConVentaFiltro.size > 0 ? totalNeto / diasConVentaFiltro.size : 0;
  const promedioPorClienteActivo = clientesConVentaFiltro.size > 0 ? totalNeto / clientesConVentaFiltro.size : 0;

  // ── Mejor y peor mes, histórico completo (no depende del filtro activo) ───
  const mesesHistoricoOrdenados = React.useMemo(() => {
    const mapa = {};
    ventas.forEach(v => {
      if (v._esCobro || v._esAjuste || v._esCambio || v._esMixtoTrans) return;
      const fk = (v.fechaKey || v.fecha || "").slice(0, 7);
      if (!fk) return;
      mapa[fk] = (mapa[fk] || 0) + (v.neto || 0);
    });
    return Object.entries(mapa).map(([mes, total]) => ({ mes, total })).sort((a, b) => a.mes.localeCompare(b.mes));
  }, [ventas]);
  const mejorMesHistorico = mesesHistoricoOrdenados.length > 0 ? mesesHistoricoOrdenados.reduce((a, b) => b.total > a.total ? b : a) : null;
  const peorMesHistorico = mesesHistoricoOrdenados.length > 1 ? mesesHistoricoOrdenados.reduce((a, b) => b.total < a.total ? b : a) : null;

  // ── Ventas por día de reparto (acá no hay "zona" geográfica: se organiza
  // por día de la semana, así que esto cumple ese rol) ──────────────────────
  const porDiaReparto = React.useMemo(() => {
    const mapa = {};
    DIAS.forEach(d => { mapa[d] = 0; });
    ventas.forEach(v => {
      if (v._esCobro || v._esAjuste || v._esCambio || v._esMixtoTrans || !v.dia) return;
      mapa[v.dia] = (mapa[v.dia] || 0) + (v.neto || 0);
    });
    return DIAS.map(d => ({ dia: d, total: mapa[d] || 0 }));
  }, [ventas]);
  const maxPorDiaReparto = Math.max(1, ...porDiaReparto.map(d => d.total));

  // ── Detalle de un día de reparto en particular (pedido 2/1/2027) ──────────
  const [diaDetalleSel, setDiaDetalleSel] = React.useState(null);
  function calcularDetalleDia(dia) {
    const ventasDia = ventas.filter(v => v.dia === dia && !v._esCobro && !v._esAjuste && !v._esCambio && !v._esMixtoTrans);
    const mesActualKey = new Date().toISOString().slice(0, 7);
    const totalMesActual = ventasDia.filter(v => (v.fechaKey || v.fecha || "").slice(0, 7) === mesActualKey).reduce((a, v) => a + (v.neto || 0), 0);
    const clientesActivos = clientes.filter(c => c.dia === dia && !c._retirado).length;
    const promedioPorClienteDia = clientesActivos > 0 ? totalMesActual / clientesActivos : 0;
    const porMesDia = {};
    ventasDia.forEach(v => {
      const fk = (v.fechaKey || v.fecha || "").slice(0, 7);
      if (!fk) return;
      porMesDia[fk] = (porMesDia[fk] || 0) + (v.neto || 0);
    });
    const mesesDia = Object.entries(porMesDia).map(([mes, total]) => ({ mes, total }));
    const mejorMesDia = mesesDia.length > 0 ? mesesDia.reduce((a, b) => b.total > a.total ? b : a) : null;
    const peorMesDia = mesesDia.length > 1 ? mesesDia.reduce((a, b) => b.total < a.total ? b : a) : null;
    const mapaCli = {};
    ventasDia.forEach(v => {
      if (!mapaCli[v.clienteId]) mapaCli[v.clienteId] = { id: v.clienteId, nombre: v.cliente, total: 0, compras: 0, dia: dia };
      mapaCli[v.clienteId].total += v.neto || 0;
      mapaCli[v.clienteId].compras += 1;
    });
    const rankArr = Object.values(mapaCli).sort((a, b) => b.total - a.total);
    const top10Dia = rankArr.slice(0, 10);
    const menosCompraDia = rankArr.length > 10 ? rankArr[rankArr.length - 1] : null; // idem: si son 10 o menos, ya está en top10Dia
    const porFecha = {};
    ventasDia.forEach(v => {
      const fk = v.fechaKey || (v.fecha || "").slice(0, 10);
      if (!fk) return;
      porFecha[fk] = (porFecha[fk] || 0) + (v.neto || 0);
    });
    const ultimasFechas = Object.entries(porFecha).map(([fecha, total]) => ({ fecha, total })).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8);
    return { totalMesActual, clientesActivos, promedioPorClienteDia, mejorMesDia, peorMesDia, top10Dia, menosCompraDia, ultimasFechas };
  }

  // ── Ranking de clientes por volumen ──────────────────────────────────────
  const rankingClientes = React.useMemo(() => {
    const mapa = {};
    filtradas.filter(v => !v._esCobro && !v._esAjuste && !v._esCambio).forEach(v => {
      if (!mapa[v.clienteId]) mapa[v.clienteId] = {
        id: v.clienteId,
        nombre: v.cliente,
        total: 0,
        compras: 0
      };
      mapa[v.clienteId].total += v.neto || 0;
      mapa[v.clienteId].compras += 1;
    });
    return Object.values(mapa).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [filtradas]);
  const clienteMenosCompra = React.useMemo(() => {
    const mapa = {};
    filtradas.filter(v => !v._esCobro && !v._esAjuste && !v._esCambio).forEach(v => {
      if (!mapa[v.clienteId]) mapa[v.clienteId] = { id: v.clienteId, nombre: v.cliente, total: 0, compras: 0, dia: v.dia };
      mapa[v.clienteId].total += v.neto || 0;
      mapa[v.clienteId].compras += 1;
    });
    const arr = Object.values(mapa);
    // si hay 10 o menos clientes con venta, ya están todos en el Top del
    // período de arriba -- no repetir acá al que menos compra
    return arr.length > 10 ? arr.reduce((a, b) => b.total < a.total ? b : a) : null;
  }, [filtradas]);

  // ── Día por día del mes seleccionado (pedido: ventas/contado/fiado/
  // transferencia/cobros de deuda, uno por fila) ───────────────────────────
  const porDia = React.useMemo(() => {
    if (filtro !== "mes") return [];
    const delMes = ventas.filter(v => (v.fechaKey || v.fecha || "").slice(0, 7) === mesSel);
    const mapa = {};
    delMes.forEach(v => {
      const fk = v.fechaKey || (v.fecha || "").slice(0, 10);
      if (!fk) return;
      if (!mapa[fk]) mapa[fk] = { fecha: fk, total: 0, contado: 0, fiado: 0, transferencia: 0, cobros: 0 };
      const d = mapa[fk];
      if (v._esMixtoTrans) {
        d.transferencia += v.neto || 0;
        return;
      }
      if (v._esCobro) {
        d.cobros += Number(v.pagadoNum) || Number(v.neto) || 0;
        return;
      }
      if (v._esAjuste || v._esCambio) return; // movimientos internos, no son venta ni cobro
      d.total += v.neto || 0;
      if (v.pago === "contado") d.contado += (Number(v.montoTrans) || 0) > 0 ? Number(v.montoEfec) || 0 : v.neto || 0;else if (v.pago === "transferencia") d.transferencia += v.neto || 0;else if (v.pago === "fiado") d.fiado += v.neto || 0;
    });
    return Object.values(mapa).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [ventas, mesSel, filtro]);

  // ── Clientes para revisar/eliminar: sin ninguna venta real hace 45+ días
  // (o nunca compraron) — pensado para limpiar la lista, no para borrar
  // solo. Ordenados de más a menos tiempo sin comprar. ─────────────────────
  const inactivos = React.useMemo(() => {
    const hoyMs = Date.now();
    return clientes.map(c => {
      let ultima = "";
      ventas.forEach(v => {
        if (v.clienteId !== c.id || v._esCobro || v._esAjuste || v._esCambio || v._esMixtoTrans) return;
        const fk = v.fechaKey || v.fecha || "";
        if (fk > ultima) ultima = fk;
      });
      const diasSinComprar = ultima ? Math.floor((hoyMs - new Date(ultima).getTime()) / 86400000) : null;
      return {
        id: c.id,
        nombre: c.nombre,
        dia: c.dia,
        ultima,
        diasSinComprar
      };
    }).filter(c => c.diasSinComprar === null || c.diasSinComprar >= 45).sort((a, b) => (b.diasSinComprar ?? 99999) - (a.diasSinComprar ?? 99999)).slice(0, 30);
  }, [clientes, ventas]);

  // ── JSX de las 2 secciones de arriba, precalculado ANTES del return ──────
  // (evita tener que tocar/recontar los paréntesis del árbol JSX gigante de
  // más abajo — acá solo se referencia como una variable más).
  const seccionPorDia = porDia.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Día por día · ", mesSel.slice(5), "/", mesSel.slice(0, 4)), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: { ...s.card, margin: "0 14px 8px", padding: 0, overflow: "hidden" }
  }, /*#__PURE__*/React.createElement("div", {
    style: { display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 1fr 1fr 1fr", padding: "6px 8px", background: "var(--color-background-tertiary)", borderBottom: "0.5px solid var(--color-border-tertiary)" }
  }, ["Fecha", "Total", "Contado", "Fiado", "Transf.", "Cobros"].map(h => /*#__PURE__*/React.createElement("div", {
    key: h,
    style: { fontSize: 9, color: "var(--color-text-secondary)", fontWeight: 500, textAlign: h === "Fecha" ? "left" : "right" }
  }, h))), porDia.map(d => /*#__PURE__*/React.createElement("div", {
    key: d.fecha,
    style: { display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 1fr 1fr 1fr", padding: "6px 8px", borderBottom: "0.5px solid var(--color-border-tertiary)", alignItems: "center" }
  }, /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 11, color: "var(--color-text-primary)", fontWeight: 500 }
  }, d.fecha.slice(8, 10), "/", d.fecha.slice(5, 7)), /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", fontSize: 11, color: "var(--color-text-primary)" }
  }, fmt(d.total)), /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", fontSize: 11, color: "#5daaff" }
  }, fmt(d.contado)), /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", fontSize: 11, color: "#f5b942" }
  }, fmt(d.fiado)), /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", fontSize: 11, color: "#3a7fd4" }
  }, fmt(d.transferencia)), /*#__PURE__*/React.createElement("div", {
    style: { textAlign: "right", fontSize: 11, color: "#4dd9a0" }
  }, fmt(d.cobros)))), /*#__PURE__*/React.createElement("div", {
    style: { display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr 1fr 1fr 1fr", padding: "7px 8px", background: "var(--color-background-tertiary)" }
  }, /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 10, color: "var(--color-text-secondary)", fontWeight: 500 }
  }, "Total"), ["total", "contado", "fiado", "transferencia", "cobros"].map(k => /*#__PURE__*/React.createElement("div", {
    key: k,
    style: { textAlign: "right", fontSize: 11, fontWeight: 500, color: "var(--color-text-primary)" }
  }, fmt(porDia.reduce((a, d) => a + d[k], 0)))))));

  const seccionInactivos = inactivos.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "🔍 Clientes para revisar (45+ días sin comprar)"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: { ...s.card, margin: "0 14px 8px", padding: 0, overflow: "hidden" }
  }, inactivos.map((c, idx) => /*#__PURE__*/React.createElement("div", {
    key: c.id,
    style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderBottom: idx < inactivos.length - 1 ? "0.5px solid var(--color-border-tertiary)" : "none", gap: 8, cursor: onSeleccionarCliente ? "pointer" : "default" },
    onClick: () => onSeleccionarCliente && onSeleccionarCliente(c)
  }, /*#__PURE__*/React.createElement("div", {
    style: { minWidth: 0 }
  }, /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 13, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
  }, c.nombre), /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)" }
  }, c.dia)), /*#__PURE__*/React.createElement("span", {
    style: s.badge(c.diasSinComprar === null ? "danger" : "warning")
  }, c.diasSinComprar === null ? "Nunca compró" : `Hace ${c.diasSinComprar} días`)))));

  // ── Agrupación por mes (para vista anual e histórico) ─────────────────────
  const porMes = {};
  ventas.forEach(v => {
    const fk = (v.fechaKey || v.fecha || "").slice(0, 7);
    if (!fk) return;
    const anio = fk.slice(0, 4);
    if (filtro === "anio" && anio !== mesSel.slice(0, 4)) return;
    if (!porMes[fk]) porMes[fk] = {
      mes: fk,
      total: 0,
      efectivo: 0,
      trans: 0,
      fiado: 0,
      ganancia: 0,
      ventas: 0
    };
    if (v._esMixtoTrans) {
      porMes[fk].trans += v.neto || 0; // solo suma a transferencia, no al total ni ganancia
    } else {
      porMes[fk].total += v.neto || 0;
      porMes[fk].efectivo += v.pago === "contado" ? v.montoEfec > 0 ? v.montoEfec : v.neto || 0 : 0;
      porMes[fk].trans += v.pago === "transferencia" ? v.neto || 0 : 0;
      porMes[fk].fiado += v.pago === "fiado" ? v.neto || 0 : 0;
      porMes[fk].ganancia += v.ganancia || 0;
      porMes[fk].ventas += 1;
    }
  });
  const mesesOrdenados = Object.values(porMes).sort((a, b) => a.mes.localeCompare(b.mes));
  const ultimosMeses = mesesOrdenados.slice(-12);

  // ── Chart.js ──────────────────────────────────────────────────────────────
  const CC = {
    blue: "#5daaff",
    green: "#4dd9a0",
    amber: "#f5b942",
    red: "#f07070",
    gray: "#4a6a85",
    grid: "rgba(255,255,255,0.07)",
    text: "#7a9ab8"
  };
  React.useEffect(() => {
    if (typeof Chart === "undefined") return;
    Object.values(chartInst.current).forEach(c => c?.destroy());
    chartInst.current = {};

    // Bar — ventas por mes
    if (chartRefs.bar.current && ultimosMeses.length > 0) {
      chartInst.current.bar = new Chart(chartRefs.bar.current, {
        type: "bar",
        data: {
          labels: ultimosMeses.map(m => {
            const [y, mo] = m.mes.split("-");
            return `${mo}/${y.slice(2)}`;
          }),
          datasets: [{
            label: "Efectivo",
            data: ultimosMeses.map(m => m.efectivo),
            backgroundColor: "#185FA5",
            borderRadius: 4,
            borderSkipped: false
          }, {
            label: "Transfer.",
            data: ultimosMeses.map(m => m.trans),
            backgroundColor: "#5daaff",
            borderRadius: 4,
            borderSkipped: false
          }, {
            label: "Fiado",
            data: ultimosMeses.map(m => m.fiado),
            backgroundColor: "#f5b942",
            borderRadius: 4,
            borderSkipped: false
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                color: CC.text,
                padding: 8,
                font: {
                  size: 10
                }
              }
            },
            tooltip: {
              callbacks: {
                label: c => `${c.dataset.label}: $${Math.round(c.raw).toLocaleString("es-AR")}`
              }
            }
          },
          scales: {
            x: {
              stacked: true,
              grid: {
                color: CC.grid
              },
              ticks: {
                color: CC.text,
                font: {
                  size: 10
                }
              }
            },
            y: {
              stacked: true,
              grid: {
                color: CC.grid
              },
              ticks: {
                color: CC.text,
                callback: v => `$${(v / 1000).toFixed(0)}k`
              }
            }
          }
        }
      });
    }

    // Donut — forma de pago
    if (chartRefs.donut.current && totalNeto > 0) {
      const labels = ["Efectivo", "Transferencia", "Fiado"];
      const vals = [cobEfectivo, cobTrans, cobFiado];
      chartInst.current.donut = new Chart(chartRefs.donut.current, {
        type: "doughnut",
        data: {
          labels,
          datasets: [{
            data: vals,
            backgroundColor: [CC.blue, "#3a7fd4", CC.amber],
            borderWidth: 0,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                color: CC.text,
                padding: 10,
                font: {
                  size: 10
                }
              }
            },
            tooltip: {
              callbacks: {
                label: c => `${c.label}: $${Math.round(c.raw).toLocaleString("es-AR")}`
              }
            }
          }
        }
      });
    }

    // Line — evolución ganancia por mes
    if (chartRefs.line.current && ultimosMeses.length > 1) {
      chartInst.current.line = new Chart(chartRefs.line.current, {
        type: "line",
        data: {
          labels: ultimosMeses.map(m => {
            const [y, mo] = m.mes.split("-");
            return `${mo}/${y.slice(2)}`;
          }),
          datasets: [{
            label: "Ganancia",
            data: ultimosMeses.map(m => m.ganancia),
            borderColor: CC.green,
            backgroundColor: "rgba(77,217,160,0.08)",
            pointBackgroundColor: CC.green,
            pointRadius: 4,
            borderWidth: 2,
            tension: 0.3,
            fill: true
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: false
            },
            tooltip: {
              callbacks: {
                label: c => `$${Math.round(c.raw).toLocaleString("es-AR")}`
              }
            }
          },
          scales: {
            x: {
              grid: {
                color: CC.grid
              },
              ticks: {
                color: CC.text,
                font: {
                  size: 10
                }
              }
            },
            y: {
              grid: {
                color: CC.grid
              },
              ticks: {
                color: CC.text,
                callback: v => `$${(v / 1000).toFixed(0)}k`
              }
            }
          }
        }
      });
    }
    return () => {
      Object.values(chartInst.current).forEach(c => c?.destroy());
    };
  }, [filtro, mesSel, diaSel, ventas]);

  // ── Secciones precomputadas: promedios + mejor/peor mes, y por día de
  // reparto (pedido 2/1/2027) ────────────────────────────────────────────────
  const seccionPromedios = /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Promedios y mejor/peor mes"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), (mejorMesHistorico || peorMesHistorico) && /*#__PURE__*/React.createElement("div", {
    style: { display: "flex", gap: 8, padding: "0 14px", marginBottom: 8 }
  }, mejorMesHistorico && /*#__PURE__*/React.createElement("div", {
    style: { flex: 1, borderRadius: 10, padding: 9, background: "var(--color-background-success)", border: "1px solid var(--color-border-success)" }
  }, /*#__PURE__*/React.createElement("div", { style: { fontSize: 10, fontWeight: 600, color: "var(--color-text-success)" } }, "🏆 MEJOR MES"), /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 12, fontWeight: 600, color: "var(--color-text-primary)", marginTop: 2, textTransform: "capitalize" }
  }, nombreMesLegible(mejorMesHistorico.mes)), /*#__PURE__*/React.createElement("div", { style: { fontSize: 11, color: "var(--color-text-secondary)" } }, fmt(mejorMesHistorico.total))), peorMesHistorico && /*#__PURE__*/React.createElement("div", {
    style: { flex: 1, borderRadius: 10, padding: 9, background: "var(--color-background-danger)", border: "1px solid var(--color-border-danger)" }
  }, /*#__PURE__*/React.createElement("div", { style: { fontSize: 10, fontWeight: 600, color: "var(--color-text-danger)" } }, "📉 PEOR MES"), /*#__PURE__*/React.createElement("div", {
    style: { fontSize: 12, fontWeight: 600, color: "var(--color-text-primary)", marginTop: 2, textTransform: "capitalize" }
  }, nombreMesLegible(peorMesHistorico.mes)), /*#__PURE__*/React.createElement("div", { style: { fontSize: 11, color: "var(--color-text-secondary)" } }, fmt(peorMesHistorico.total)))), /*#__PURE__*/React.createElement("div", {
    style: { ...s.grid3, padding: "0 14px", gap: 6, marginBottom: 10 }
  }, /*#__PURE__*/React.createElement("div", { style: { ...s.metricCard, border: "1px solid #5daaff" } }, /*#__PURE__*/React.createElement("div", { style: s.metricLabel }, "Prom. por venta"), /*#__PURE__*/React.createElement("div", { style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" } }, fmt(promedioPorVenta))), /*#__PURE__*/React.createElement("div", { style: { ...s.metricCard, border: "1px solid #5daaff" } }, /*#__PURE__*/React.createElement("div", { style: s.metricLabel }, "Prom. por día"), /*#__PURE__*/React.createElement("div", { style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" } }, fmt(promedioPorDiaActivo))), /*#__PURE__*/React.createElement("div", { style: { ...s.metricCard, border: "1px solid #5daaff" } }, /*#__PURE__*/React.createElement("div", { style: s.metricLabel }, "Prom. por cliente"), /*#__PURE__*/React.createElement("div", { style: { fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)" } }, fmt(promedioPorClienteActivo)))));

  const seccionPorDiaReparto = /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Por día de reparto"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: { ...s.card, margin: "0 14px 8px" }
  }, porDiaReparto.map(pd => /*#__PURE__*/React.createElement("div", {
    key: pd.dia,
    style: { display: "flex", alignItems: "center", gap: 8, padding: "5px 0", cursor: "pointer" },
    onClick: () => setDiaDetalleSel(pd.dia)
  }, /*#__PURE__*/React.createElement("div", { style: { width: 62, fontSize: 11, color: "var(--color-text-secondary)" } }, pd.dia), /*#__PURE__*/React.createElement("div", {
    style: { flex: 1, background: "var(--color-background-tertiary)", borderRadius: 6, height: 14, overflow: "hidden" }
  }, /*#__PURE__*/React.createElement("div", {
    style: { background: "#5daaff", height: "100%", borderRadius: 6, width: `${maxPorDiaReparto > 0 ? pd.total / maxPorDiaReparto * 100 : 0}%` }
  })), /*#__PURE__*/React.createElement("div", { style: { width: 70, textAlign: "right", fontSize: 11, color: "var(--color-text-primary)" } }, fmt(pd.total))))), clienteMenosCompra && /*#__PURE__*/React.createElement("div", {
    style: { ...s.card, margin: "0 14px 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }
  }, /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, color: "var(--color-text-secondary)" } }, "Menos compra del período: ", clienteMenosCompra.nombre), /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, fontWeight: 500, color: "var(--color-text-danger)" } }, fmt(clienteMenosCompra.total))));

  // ── Vista de detalle de un día de reparto (pedido 2/1/2027) ────────────────
  if (diaDetalleSel) {
    const d = calcularDetalleDia(diaDetalleSel);
    const hijosDetalle = [];
    hijosDetalle.push(/*#__PURE__*/React.createElement("details", { key: "statsDet" }, /*#__PURE__*/React.createElement("summary", {
      style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
    }, /*#__PURE__*/React.createElement("span", { style: s.sectionTitle }, "Totales · ", diaDetalleSel), /*#__PURE__*/React.createElement("span", {
      style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
    }, "▾")), /*#__PURE__*/React.createElement("div", {
      style: { ...s.grid3, gap: 6, marginBottom: 10 }
    }, /*#__PURE__*/React.createElement("div", {
      style: s.metricCard
    }, /*#__PURE__*/React.createElement("div", { style: s.metricLabel }, "Total este mes"), /*#__PURE__*/React.createElement("div", {
      style: { fontSize: 15, fontWeight: 500, color: "var(--color-text-primary)" }
    }, fmt(d.totalMesActual))), /*#__PURE__*/React.createElement("div", {
      style: s.metricCard
    }, /*#__PURE__*/React.createElement("div", { style: s.metricLabel }, "Clientes activos"), /*#__PURE__*/React.createElement("div", {
      style: { fontSize: 15, fontWeight: 500, color: "var(--color-text-primary)" }
    }, d.clientesActivos)), /*#__PURE__*/React.createElement("div", {
      style: s.metricCard
    }, /*#__PURE__*/React.createElement("div", { style: s.metricLabel }, "Prom. por cliente"), /*#__PURE__*/React.createElement("div", {
      style: { fontSize: 15, fontWeight: 500, color: "var(--color-text-primary)" }
    }, fmt(d.promedioPorClienteDia))))));
    if (d.mejorMesDia || d.peorMesDia) {
      hijosDetalle.push(/*#__PURE__*/React.createElement("details", { key: "mmDet" }, /*#__PURE__*/React.createElement("summary", {
        style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
      }, /*#__PURE__*/React.createElement("span", { key: "mmTit", style: s.sectionTitle }, "Mejor y peor mes · ", diaDetalleSel), /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
      }, "▾")), /*#__PURE__*/React.createElement("div", {
        key: "mmRow",
        style: { display: "flex", gap: 8, marginBottom: 10 }
      }, d.mejorMesDia && /*#__PURE__*/React.createElement("div", {
        style: { flex: 1, borderRadius: 10, padding: 9, background: "var(--color-background-success)", border: "1px solid var(--color-border-success)" }
      }, /*#__PURE__*/React.createElement("div", { style: { fontSize: 10, fontWeight: 600, color: "var(--color-text-success)" } }, "🏆 MEJOR"), /*#__PURE__*/React.createElement("div", {
        style: { fontSize: 12, fontWeight: 600, color: "var(--color-text-primary)", marginTop: 2, textTransform: "capitalize" }
      }, nombreMesLegible(d.mejorMesDia.mes)), /*#__PURE__*/React.createElement("div", { style: { fontSize: 11, color: "var(--color-text-secondary)" } }, fmt(d.mejorMesDia.total))), d.peorMesDia && /*#__PURE__*/React.createElement("div", {
        style: { flex: 1, borderRadius: 10, padding: 9, background: "var(--color-background-danger)", border: "1px solid var(--color-border-danger)" }
      }, /*#__PURE__*/React.createElement("div", { style: { fontSize: 10, fontWeight: 600, color: "var(--color-text-danger)" } }, "📉 PEOR"), /*#__PURE__*/React.createElement("div", {
        style: { fontSize: 12, fontWeight: 600, color: "var(--color-text-primary)", marginTop: 2, textTransform: "capitalize" }
      }, nombreMesLegible(d.peorMesDia.mes)), /*#__PURE__*/React.createElement("div", { style: { fontSize: 11, color: "var(--color-text-secondary)" } }, fmt(d.peorMesDia.total))))));
    }
    if (d.top10Dia.length > 0) {
      const filasRanking = d.top10Dia.map((c, idx) => /*#__PURE__*/React.createElement("div", {
        key: c.id,
        style: { display: "flex", alignItems: "center", padding: "8px 14px", borderBottom: "0.5px solid var(--color-border-tertiary)", gap: 10, cursor: onSeleccionarCliente ? "pointer" : "default" },
        onClick: () => onSeleccionarCliente && onSeleccionarCliente(c)
      }, /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 11, fontWeight: 700, color: "var(--color-text-tertiary)", minWidth: 18, textAlign: "center" }
      }, idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`), /*#__PURE__*/React.createElement("span", {
        style: { flex: 1, fontSize: 13, color: "var(--color-text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
      }, c.nombre), /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 13, fontWeight: 500, color: "var(--color-text-success)" }
      }, fmt(c.total))));
      if (d.menosCompraDia) {
        filasRanking.push(/*#__PURE__*/React.createElement("div", {
          key: "menos",
          style: { display: "flex", alignItems: "center", padding: "8px 14px", gap: 10, borderTop: "1px dashed var(--color-border-tertiary)" }
        }, /*#__PURE__*/React.createElement("span", { style: { flex: 1, fontSize: 12, color: "var(--color-text-secondary)" } }, "Menos compra: ", d.menosCompraDia.nombre), /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, color: "var(--color-text-danger)" } }, fmt(d.menosCompraDia.total))));
      }
      hijosDetalle.push(/*#__PURE__*/React.createElement("details", { key: "rkDet" }, /*#__PURE__*/React.createElement("summary", {
        style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
      }, /*#__PURE__*/React.createElement("span", { style: s.sectionTitle }, "Ranking de clientes · ", diaDetalleSel), /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
      }, "▾")), /*#__PURE__*/React.createElement("div", {
        style: { ...s.card, margin: "0 0 8px", padding: 0, overflow: "hidden" }
      }, filasRanking)));
    }
    if (d.ultimasFechas.length > 0) {
      hijosDetalle.push(/*#__PURE__*/React.createElement("details", { key: "ufDet" }, /*#__PURE__*/React.createElement("summary", {
        style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
      }, /*#__PURE__*/React.createElement("span", { style: s.sectionTitle }, "Últimas fechas · ", diaDetalleSel), /*#__PURE__*/React.createElement("span", {
        style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
      }, "▾")), /*#__PURE__*/React.createElement("div", {
        style: { ...s.card, margin: "0 0 8px", padding: 0, overflow: "hidden" }
      }, d.ultimasFechas.map((f, idx) => /*#__PURE__*/React.createElement("div", {
        key: f.fecha,
        style: { display: "flex", justifyContent: "space-between", padding: "7px 14px", borderBottom: idx < d.ultimasFechas.length - 1 ? "0.5px solid var(--color-border-tertiary)" : "none" }
      }, /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, color: "var(--color-text-secondary)" } }, f.fecha.slice(8, 10), "/", f.fecha.slice(5, 7), "/", f.fecha.slice(0, 4)), /*#__PURE__*/React.createElement("span", { style: { fontSize: 12, color: "var(--color-text-primary)" } }, fmt(f.total)))))));
    }
    return /*#__PURE__*/React.createElement("div", {
      style: s.screen
    }, /*#__PURE__*/React.createElement(HeaderApp, {
      titulo: diaDetalleSel,
      onVolver: () => setDiaDetalleSel(null)
    }), /*#__PURE__*/React.createElement("div", {
      style: { padding: "10px 14px 6px" }
    }, hijosDetalle));
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const tituloFiltro = filtro === "mes" ? `${mesSel.slice(5)}/${mesSel.slice(0, 4)}` : filtro === "anio" ? mesSel.slice(0, 4) : "Histórico completo";
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: "Resumen",
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "10px 14px 6px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      marginBottom: 8,
      flexWrap: "wrap"
    }
  }, [["mes", "Este mes"], ["anio", "Este año"], ["todo", "Histórico"], ["dia", "Por día"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "5px 12px",
      background: filtro === v ? "#185FA5" : "var(--color-background-tertiary)",
      color: filtro === v ? "#e2eaf4" : "var(--color-text-secondary)",
      border: filtro === v ? "none" : "0.5px solid var(--color-border-secondary)"
    },
    onClick: () => setFiltro(v)
  }, l)), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      fontSize: 12,
      padding: "5px 12px"
    },
    onClick: () => {
      const total = filtradas.reduce((a, v) => a + (v.neto || 0), 0);
      const texto = `*Resumen Reparto App · ${tituloFiltro}*\n\n💰 Efectivo: ${fmt(cobEfectivo)}\n📲 Transfer: ${fmt(cobTrans)}\n📝 Fiado: ${fmt(cobFiado)}\n📦 Total: ${fmt(total)}\n✅ Ganancia: ${fmt(totalGan)}\n\nEntregas: ${filtradas.length} clientes`;
      window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
    }
  }, "💬 WA")), (filtro === "mes" || filtro === "anio") && /*#__PURE__*/React.createElement("input", {
    type: "month",
    style: {
      ...s.input,
      marginBottom: 6
    },
    value: mesSel,
    onChange: e => setMesSel(e.target.value)
  }), filtro === "dia" && /*#__PURE__*/React.createElement("select", {
    style: {
      ...s.select,
      marginBottom: 6
    },
    value: diaSel,
    onChange: e => setDiaSel(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todos"
  }, "Todos los días"), DIAS.map(d => /*#__PURE__*/React.createElement("option", {
    key: d,
    value: d
  }, d)))), /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Totales del período"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.grid2,
      padding: "0 14px",
      gap: 8,
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricCard
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricLabel
  }, "Total vendido"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.metricVal,
      color: "#5daaff"
    }
  }, fmt(totalNeto)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)"
    }
  }, ventasReales.filter(v => !v._esCobro && !v._esAjuste && !v._esCambio).length, " entregas")), /*#__PURE__*/React.createElement("div", {
    style: s.metricCard
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricLabel
  }, "Ganancia neta"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.metricVal,
      color: "#4dd9a0"
    }
  }, fmt(totalGan)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)"
    }
  }, "−", fmt(totalCosto), " llenado"))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.grid3,
      padding: "0 14px",
      gap: 6,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricCard
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricLabel
  }, "Efectivo"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, fmt(cobEfectivo))), /*#__PURE__*/React.createElement("div", {
    style: s.metricCard
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricLabel
  }, "Transfer."), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: "#5daaff"
    }
  }, fmt(cobTrans))), /*#__PURE__*/React.createElement("div", {
    style: s.metricCard
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricLabel
  }, "Fiado"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: "#f5b942"
    }
  }, fmt(cobFiado))))), seccionPromedios, (filtro === "todo" || filtro === "anio") && ultimosMeses.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Ventas por mes (efectivo / transfer. / fiado)"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px",
      padding: "12px 10px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 180
    }
  }, /*#__PURE__*/React.createElement("canvas", {
    ref: chartRefs.bar
  })))), totalNeto > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Distribución por forma de pago"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px",
      padding: "12px 10px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 180
    }
  }, /*#__PURE__*/React.createElement("canvas", {
    ref: chartRefs.donut
  })))), ultimosMeses.length > 1 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Evolución de ganancia por mes"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px",
      padding: "12px 10px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: 150
    }
  }, /*#__PURE__*/React.createElement("canvas", {
    ref: chartRefs.line
  })))), (filtro === "todo" || filtro === "anio") && mesesOrdenados.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Detalle por mes"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px",
      overflow: "hidden",
      padding: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr 1fr",
      padding: "6px 10px",
      background: "var(--color-background-tertiary)",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, ["Mes", "Total", "Efectivo+Trans", "Ganancia"].map(h => /*#__PURE__*/React.createElement("div", {
    key: h,
    style: {
      fontSize: 10,
      color: "var(--color-text-secondary)",
      fontWeight: 500,
      textAlign: h === "Mes" ? "left" : "right"
    }
  }, h))), [...mesesOrdenados].reverse().map(m => /*#__PURE__*/React.createElement("div", {
    key: m.mes,
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr 1fr",
      padding: "7px 10px",
      borderBottom: "0.5px solid var(--color-border-tertiary)",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-primary)",
      fontWeight: 500
    }
  }, m.mes.slice(5), "/", m.mes.slice(0, 4)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      color: "var(--color-text-primary)"
    }
  }, fmt(m.total)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      color: "#5daaff"
    }
  }, fmt(m.efectivo + m.trans)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      color: "#4dd9a0"
    }
  }, fmt(m.ganancia)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr 1fr",
      padding: "8px 10px",
      background: "var(--color-background-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      fontWeight: 500
    }
  }, "Total"), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, fmt(mesesOrdenados.reduce((a, m) => a + m.total, 0))), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      fontWeight: 500,
      color: "#5daaff"
    }
  }, fmt(mesesOrdenados.reduce((a, m) => a + m.efectivo + m.trans, 0))), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      fontWeight: 500,
      color: "#4dd9a0"
    }
  }, fmt(mesesOrdenados.reduce((a, m) => a + m.ganancia, 0)))))), filtro === "mes" && seccionPorDia, /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Unidades entregadas · ", tituloFiltro), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      padding: "0 14px",
      marginBottom: 10,
      flexWrap: "wrap"
    }
  }, productos.map(p => /*#__PURE__*/React.createElement("div", {
    key: p.id,
    style: {
      ...s.metricCard,
      flex: 1,
      minWidth: 70,
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: s.metricLabel
  }, p.nombre.replace(" 1.5L", "").replace("Bidón ", "")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      fontWeight: 500,
      color: "var(--color-text-primary)"
    }
  }, cantidades[p.nombre] || 0))))), rankingClientes.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "🏆 Top clientes del período"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px",
      padding: 0,
      overflow: "hidden"
    }
  }, rankingClientes.map((c, idx) => /*#__PURE__*/React.createElement("div", {
    key: c.id,
    style: {
      display: "flex",
      alignItems: "center",
      padding: "8px 14px",
      borderBottom: idx < rankingClientes.length - 1 ? "0.5px solid var(--color-border-tertiary)" : "none",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontWeight: 700,
      color: "var(--color-text-tertiary)",
      minWidth: 18,
      textAlign: "center"
    }
  }, idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      fontSize: 13,
      color: "var(--color-text-primary)",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    }
  }, c.nombre), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, c.compras, " compras"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text-success)"
    }
  }, fmt(c.total)))))), seccionPorDiaReparto, conDeuda.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Clientes con deuda · ", fmt(conDeuda.reduce((a, c) => a + Math.abs(c.saldo), 0))), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px"
    }
  }, conDeuda.map(c => /*#__PURE__*/React.createElement("div", {
    key: c.id,
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, c.nombre), /*#__PURE__*/React.createElement("span", {
    style: s.badge("danger")
  }, "Debe ", fmt(Math.abs(c.saldo))))))), conFavor.length > 0 && /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", {
    style: { cursor: "pointer", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between" }
  }, /*#__PURE__*/React.createElement("span", {
    style: s.sectionTitle
  }, "Saldos a favor"), /*#__PURE__*/React.createElement("span", {
    style: { fontSize: 11, color: "var(--color-text-tertiary)", paddingRight: 14 }
  }, "▾")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 14px 8px"
    }
  }, conFavor.map(c => /*#__PURE__*/React.createElement("div", {
    key: c.id,
    style: {
      display: "flex",
      justifyContent: "space-between",
      padding: "6px 0",
      borderBottom: "0.5px solid var(--color-border-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: "var(--color-text-primary)"
    }
  }, c.nombre), /*#__PURE__*/React.createElement("span", {
    style: s.badge("success")
  }, fmt(c.saldo), " a favor"))))), seccionInactivos);
}
function exportarExcel(clientes, ventas, productos, planillas) {
  const wb = XLSX.utils.book_new();
  // Pedido de Guillermo (19/11/2026): antes solo exportaba 3 productos
  // fijos. Ahora sale una columna por cada producto real.
  const PRODS_XLS = (productos || []).filter(p => p.trackStock !== false).map(p => [claveStockDeProducto(p), p.nombre]);
  const wsC = XLSX.utils.json_to_sheet(clientes.map(c => ({
    ID: c.id,
    Nombre: c.nombre,
    "Día": c.dia,
    Barrio: c.barrio,
    Manzana: c.manzana,
    Lote: c.lote,
    "Teléfono": c.telefono,
    Maps: c.maps,
    ...Object.fromEntries(PRODS_XLS.map(([k, nombre]) => [nombre, c[k]])),
    Saldo: c.saldo
  })));
  XLSX.utils.book_append_sheet(wb, wsC, "Clientes");
  const fv = [];
  ventas.forEach(v => v.detalle.forEach(d => fv.push({
    ID: v.id,
    Fecha: v.fecha,
    "Día": v.dia,
    Cliente: v.cliente,
    Producto: d.nombre,
    Cantidad: d.cantidad,
    "Precio Unit": d.precio,
    "Total Prod": d.total,
    "Forma Pago": v.pago,
    Bruto: v.bruto,
    Descuento: v.desc,
    Neto: v.neto,
    Costo: v.costo,
    Ganancia: v.ganancia,
    Pagado: v.pagadoNum,
    "Saldo Aplic": v.saldoAplicado || 0,
    Obs: v.obs || ""
  })));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fv.length ? fv : [{}]), "Ventas");
  const fp = [];
  Object.entries(planillas).forEach(([dia, p]) => fp.push({
    "Día": dia,
    Fecha: p.fecha || "",
    Peso: p.peso || "",
    Bultos: p.bultos || "",
    "10L Llenos": p.productos?.b10?.llenos || 0,
    "10L Vacíos": p.productos?.b10?.vacios || 0,
    "10L Plata": p.productos?.b10?.plata || 0,
    "10L Llenar": p.productos?.b10?.llenar || 0,
    "20L Llenos": p.productos?.b20?.llenos || 0,
    "20L Vacíos": p.productos?.b20?.vacios || 0,
    "20L Plata": p.productos?.b20?.plata || 0,
    "20L Llenar": p.productos?.b20?.llenar || 0,
    "Soda Llenos": p.productos?.soda?.llenos || 0,
    "Soda Vacíos": p.productos?.soda?.vacios || 0,
    "Soda Plata": p.productos?.soda?.plata || 0,
    "Soda Llenar": p.productos?.soda?.llenar || 0,
    Efectivo: p.efectivo || 0,
    Fiado: p.fiado || 0,
    Retenciones: p.retenciones || 0,
    Gastos: (p.gastos || []).map(g => `${g.cat}: $${g.monto}`).join(" | "),
    "Total Gastos": (p.gastos || []).reduce((a, g) => a + (Number(g.monto) || 0), 0),
    Obs: p.obs || ""
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fp.length ? fp : [{}]), "Planillas");
  const fs = clientes.filter(c => c.saldo !== 0).map(c => ({
    Nombre: c.nombre,
    "Día": c.dia,
    Saldo: c.saldo,
    Estado: c.saldo < 0 ? "Debe" : "A favor"
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fs.length ? fs : [{}]), "Saldos");
  const fecha = new Date().toLocaleDateString("es-AR").replace(/\//g, "-");
  XLSX.writeFile(wb, `backup_reparto-app_${fecha}.xlsx`);
}
function CalculadoraCostoReal({
  productos,
  ventas
}) {
  const [gastoTraslado, setGastoTraslado] = React.useState("");
  const [envsXDia, setEnvsXDia] = React.useState("");
  const gastoNum = Number(gastoTraslado) || 0;
  const envsNum = Number(envsXDia) || 0;
  const costoXEnvase = envsNum > 0 && gastoNum > 0 ? Math.round(gastoNum / envsNum) : 0;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 10px",
      background: "var(--color-background-tertiary)",
      borderLeft: "3px solid #5daaff"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: "var(--color-text-info)",
      marginBottom: 8
    }
  }, "🧮 Calculadora de costo real puesto en cliente"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      marginBottom: 10,
      lineHeight: 1.5
    }
  }, "Calculá la ganancia real por artículo sumando el gasto de traslado."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 8,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Gasto de traslado por día $"), /*#__PURE__*/React.createElement("input", {
    style: s.inputNum,
    type: "number",
    placeholder: "Ej: 5000",
    value: gastoTraslado,
    onChange: e => setGastoTraslado(e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)",
      marginTop: 2
    }
  }, "GNC, nafta, propina, etc.")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Envases entregados ese día"), /*#__PURE__*/React.createElement("input", {
    style: s.inputNum,
    type: "number",
    placeholder: "Ej: 80",
    value: envsXDia,
    onChange: e => setEnvsXDia(e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)",
      marginTop: 2
    }
  }, "Promedio de entregas por día"))), costoXEnvase > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "var(--color-background-secondary)",
      borderRadius: 8,
      padding: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      marginBottom: 8
    }
  }, "Traslado por unidad: ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "var(--color-text-info)"
    }
  }, fmt(costoXEnvase))), productos.map(p => {
    const costoReal = (p.costo || 0) + costoXEnvase;
    const gananciaReal = (p.precio || 0) - costoReal;
    const margenReal = p.precio > 0 ? Math.round(gananciaReal / p.precio * 100) : 0;
    return /*#__PURE__*/React.createElement("div", {
      key: p.id,
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "6px 0",
        borderBottom: "0.5px solid var(--color-border-tertiary)"
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        color: "var(--color-text-primary)"
      }
    }, p.nombre), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "right"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: "var(--color-text-secondary)"
      }
    }, "Costo real: ", fmt(costoReal)), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 600,
        color: gananciaReal > 0 ? "var(--color-text-success)" : "var(--color-text-danger)"
      }
    }, fmt(gananciaReal), " (", margenReal, "%)")));
  })));
}