// ════════════════════════════════════════════════════════════════════
// ◆  12-config.js — Config pantalla principal
// ════════════════════════════════════════════════════════════════════

// ── Acordeón simple: título + resumen, se expande al tocar ─────────────────
function SeccionPlegable({
  icono,
  titulo,
  resumen,
  children
}) {
  const [abierto, setAbierto] = React.useState(false);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 8,
      border: "0.5px solid var(--color-border-tertiary)",
      borderRadius: 8,
      overflow: "hidden"
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "var(--color-background-tertiary)",
      border: "none",
      padding: "8px 10px",
      display: "flex",
      alignItems: "center",
      gap: 6,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => setAbierto(!abierto)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13
    }
  }, icono), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      flex: 1
    }
  }, titulo), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "var(--color-text-primary)",
      fontWeight: 600
    }
  }, resumen), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginLeft: 4
    }
  }, abierto ? "▲" : "▼")), abierto && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "10px"
    }
  }, children));
}
function NotifConfig({
  permiso,
  onPermisoChange,
  syncData
}) {
  const pedirPermiso = async () => {
    if (!('Notification' in window)) return;
    const r = await Notification.requestPermission();
    onPermisoChange(r);
  };
  const [probando, setProbando] = React.useState(false);
  const [resultado, setResultado] = React.useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lc_push_estado') || 'null');
    } catch {
      return null;
    }
  });
  const probarSuscripcion = async () => {
    setProbando(true);
    setResultado(null);
    try {
      if (typeof window._suscribirPushLC !== 'function') {
        setResultado({
          ok: false,
          msg: 'La función todavía no cargó, esperá unos segundos y probá de nuevo.'
        });
      } else {
        const r = await window._suscribirPushLC();
        setResultado(r || {
          ok: false,
          msg: 'No se pudo determinar el resultado.'
        });
      }
    } catch (e) {
      setResultado({
        ok: false,
        msg: e.message || 'Error inesperado'
      });
    }
    setProbando(false);
  };
  const estadoColor = permiso === 'granted' ? '#4dd9a0' : permiso === 'denied' ? '#f07070' : '#f5b942';
  const estadoTexto = permiso === 'granted' ? '✅ Activadas' : permiso === 'denied' ? '🚫 Bloqueadas por el sistema' : permiso === 'no-soportado' ? '⚠ No soportado' : '⏳ Sin activar';
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)",
      margin: "0 0 10px",
      lineHeight: 1.5
    }
  }, "Alertas de transferencias, cierre del día y agenda — funcionan con la app cerrada."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: estadoColor
    }
  }, estadoTexto), permiso !== 'granted' && permiso !== 'denied' && /*#__PURE__*/React.createElement("button", {
    style: {
      background: "#185FA5",
      color: "#e2eaf4",
      border: "none",
      borderRadius: 8,
      padding: "8px 16px",
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer"
    },
    onClick: pedirPermiso
  }, "Activar"), permiso === 'denied' && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)"
    }
  }, "Activalas desde el navegador")), permiso === 'granted' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-primary)",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      padding: "9px",
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer",
      marginBottom: 6
    },
    disabled: probando,
    onClick: probarSuscripcion
  }, probando ? "Probando..." : "🔄 Probar / renovar suscripción de avisos"), resultado && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: resultado.ok ? "var(--color-text-success)" : "var(--color-text-danger)",
      marginBottom: 8,
      lineHeight: 1.4
    }
  }, resultado.ok ? "✓ " : "✗ ", resultado.msg), /*#__PURE__*/React.createElement(SeccionPlegable, {
    icono: "💳",
    titulo: "Transferencias — horas de aviso",
    resumen: (() => {
      try {
        const a = JSON.parse(localStorage.getItem('lc_horas_notif_trans') || '["13:00","19:00"]');
        return a[0] + ' y ' + a[1];
      } catch {
        return '13:00 y 19:00';
      }
    })()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "time",
    style: {
      padding: "8px 10px",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      fontSize: 14,
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-primary)",
      outline: "none",
      boxSizing: "border-box",
      flex: 1
    },
    defaultValue: (() => {
      try {
        return JSON.parse(localStorage.getItem('lc_horas_notif_trans') || '["13:00","19:00"]')[0];
      } catch {
        return '13:00';
      }
    })(),
    onChange: e => {
      let arr;
      try {
        arr = JSON.parse(localStorage.getItem('lc_horas_notif_trans') || '["13:00","19:00"]');
      } catch {
        arr = ['13:00', '19:00'];
      }
      arr[0] = e.target.value;
      localStorage.setItem('lc_horas_notif_trans', JSON.stringify(arr));
      syncData({
        horasAvisoTrans: arr
      });
    }
  }), /*#__PURE__*/React.createElement("input", {
    type: "time",
    style: {
      padding: "8px 10px",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      fontSize: 14,
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-primary)",
      outline: "none",
      boxSizing: "border-box",
      flex: 1
    },
    defaultValue: (() => {
      try {
        return JSON.parse(localStorage.getItem('lc_horas_notif_trans') || '["13:00","19:00"]')[1];
      } catch {
        return '19:00';
      }
    })(),
    onChange: e => {
      let arr;
      try {
        arr = JSON.parse(localStorage.getItem('lc_horas_notif_trans') || '["13:00","19:00"]');
      } catch {
        arr = ['13:00', '19:00'];
      }
      arr[1] = e.target.value;
      localStorage.setItem('lc_horas_notif_trans', JSON.stringify(arr));
      syncData({
        horasAvisoTrans: arr
      });
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 4
    }
  }, "Si a esa hora hay transferencias sin confirmar, recibís un aviso.")), /*#__PURE__*/React.createElement(SeccionPlegable, {
    icono: "🔧",
    titulo: "Mantenimiento — días antes del vencimiento",
    resumen: localStorage.getItem('lc_dias_notif_mant') || '3,2,1,0'
  }, /*#__PURE__*/React.createElement("input", {
    type: "text",
    placeholder: "ej: 3,2,1,0",
    style: {
      padding: "8px 10px",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      fontSize: 14,
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-primary)",
      outline: "none",
      boxSizing: "border-box",
      width: "100%"
    },
    defaultValue: localStorage.getItem('lc_dias_notif_mant') || '3,2,1,0',
    onChange: e => {
      localStorage.setItem('lc_dias_notif_mant', e.target.value);
      const arr = e.target.value.split(',').map(n => parseInt(n.trim(), 10)).filter(n => !isNaN(n));
      syncData({
        diasAvisoMant: arr
      });
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 4
    }
  }, "Números separados por coma. Se avisa a las 7am si faltan esos días exactos.")), /*#__PURE__*/React.createElement(SeccionPlegable, {
    icono: "⏰",
    titulo: "Cierre del día — hora de aviso",
    resumen: localStorage.getItem('lc_hora_notif_cierre') || '18:00'
  }, /*#__PURE__*/React.createElement("input", {
    type: "time",
    style: {
      padding: "8px 10px",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      fontSize: 14,
      background: "var(--color-background-tertiary)",
      color: "var(--color-text-primary)",
      outline: "none",
      boxSizing: "border-box"
    },
    defaultValue: localStorage.getItem('lc_hora_notif_cierre') || '18:00',
    onChange: e => {
      localStorage.setItem('lc_hora_notif_cierre', e.target.value);
      syncData({
        horaAvisoCierre: e.target.value
      });
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-tertiary)",
      marginTop: 4
    }
  }, "Si a esa hora la planilla está vacía (y es día de reparto), recibís un aviso.")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)",
      lineHeight: 1.7,
      marginTop: 8
    }
  }, "📅 Recordatorios de agenda → a la hora exacta")));
}

// ── Acceso biométrico (v2) ───────────────────────────────────────────────────
// Usa las funciones de 05-portada.js. A diferencia del esquema viejo, no hay
// nada que se pueda "perder": la credencial la guarda el teléfono. Acá sólo se
// prende o apaga la marca de que el acceso está activo.
function AccesoBiometrico() {
  const [activo, setActivo] = React.useState(lcBio2Activo());
  const [disponible, setDisponible] = React.useState(null); // null = consultando
  const [msg, setMsg] = React.useState("");
  const enCursoRef = React.useRef(false);
  React.useEffect(() => {
    let vivo = true;
    lcBio2Disponible().then(d => {
      if (vivo) setDisponible(d);
    });
    return () => {
      vivo = false;
    };
  }, []);
  const activar = async () => {
    if (enCursoRef.current) return;
    enCursoRef.current = true;
    setMsg("");
    try {
      await lcBio2Registrar();
      setActivo(true);
      setMsg("Listo. La próxima vez que abras la app te va a pedir la huella.");
    } catch (e) {
      setMsg(lcBio2Motivo(e));
    } finally {
      enCursoRef.current = false;
    }
  };
  const desactivar = () => {
    lcBio2Apagar();
    setActivo(lcBio2Activo());
    setMsg("Acceso por huella desactivado. La app va a abrir directo.");
  };
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      marginBottom: 10,
      lineHeight: 1.5
    }
  }, "Pedí tu huella o rostro al abrir la app. Siempre vas a poder entrar sin huella si el lector no responde."), disponible === false ? /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)"
    }
  }, "⚠ Este dispositivo no tiene lector disponible para el navegador.") : /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: activo ? "var(--color-text-success)" : "var(--color-text-warning)"
    }
  }, activo ? "✅ Activado" : "⏳ Desactivado"), activo ? /*#__PURE__*/React.createElement("button", {
    style: {
      background: "var(--color-background-danger)",
      color: "var(--color-text-danger)",
      border: "0.5px solid var(--color-text-danger)",
      borderRadius: 8,
      padding: "8px 16px",
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer"
    },
    onClick: desactivar
  }, "Desactivar") : /*#__PURE__*/React.createElement("button", {
    style: {
      background: "#185FA5",
      color: "#e2eaf4",
      border: "none",
      borderRadius: 8,
      padding: "8px 16px",
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer"
    },
    onClick: activar
  }, "Activar")), msg && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      marginTop: 10,
      lineHeight: 1.5
    }
  }, msg), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "var(--color-text-tertiary)",
      marginTop: 8
    }
  }, "Lector del dispositivo: ", disponible === null ? "consultando…" : disponible ? "disponible ✓" : "no disponible ✗"));
}

// ── Cuenta ───────────────────────────────────────────────────────────────────
// Muestra con qué cuenta está andando la app. El MAIL sí se puede mostrar: lo
// sabe Firebase Auth (y queda copia en el equipo al entrar). La CONTRASEÑA no
// existe en ningún lado en texto: Firebase guarda sólo un "hash" (una huella
// del que no se puede volver atrás), así que ni el servidor ni la app la
// tienen. Por eso, en vez de mostrarla, acá se puede cambiar (sabiendo la
// actual) o pedir un mail para restablecerla si no te acordás.
function CuentaConfig() {
  const [email, setEmail] = React.useState(() => {
    try {
      const u = typeof firebase !== "undefined" && firebase.auth ? firebase.auth().currentUser : null;
      return u && u.email || localStorage.getItem("lc_ultimo_email") || "";
    } catch (e) {
      return "";
    }
  });
  const [verCambio, setVerCambio] = React.useState(false);
  const [actual, setActual] = React.useState("");
  const [nueva, setNueva] = React.useState("");
  const [nueva2, setNueva2] = React.useState("");
  const [verNueva, setVerNueva] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  const [cargando, setCargando] = React.useState(false);
  // La sesión puede tardar un instante en estar lista al abrir Config.
  React.useEffect(() => {
    if (typeof firebase === "undefined" || !firebase.auth) return;
    const unsub = firebase.auth().onAuthStateChanged(function (u) {
      if (u && u.email) setEmail(u.email);
    });
    return () => unsub();
  }, []);
  const copiarMail = async () => {
    setErr("");
    try {
      await navigator.clipboard.writeText(email);
      setMsg("Mail copiado.");
    } catch (e) {
      setErr("No se pudo copiar. Anotalo a mano.");
    }
  };
  const cambiarPass = async () => {
    setErr("");
    setMsg("");
    if (!actual || !nueva) {
      setErr("Completá la contraseña actual y la nueva.");
      return;
    }
    if (nueva.length < 6) {
      setErr("La nueva tiene que tener al menos 6 caracteres.");
      return;
    }
    if (nueva !== nueva2) {
      setErr("Las dos contraseñas nuevas no coinciden.");
      return;
    }
    setCargando(true);
    try {
      const u = firebase.auth().currentUser;
      // Firebase exige haber entrado hace poco para cambiar la contraseña; por
      // eso primero se vuelve a validar con la actual.
      const cred = firebase.auth.EmailAuthProvider.credential(u.email, actual);
      await u.reauthenticateWithCredential(cred);
      await u.updatePassword(nueva);
      setActual("");
      setNueva("");
      setNueva2("");
      setVerCambio(false);
      setMsg("Contraseña cambiada. Usá la nueva en los otros dispositivos.");
    } catch (e) {
      const c = e && e.code || "";
      if (c === "auth/invalid-credential" || c === "auth/wrong-password") setErr("La contraseña actual no es correcta.");else if (c === "auth/weak-password") setErr("La nueva es muy débil (mínimo 6 caracteres).");else if (c === "auth/network-request-failed") setErr("Sin conexión. Probá de nuevo con internet.");else if (c === "auth/too-many-requests") setErr("Demasiados intentos. Esperá un rato.");else setErr(e && e.message || "No se pudo cambiar.");
    }
    setCargando(false);
  };
  const mandarReset = async () => {
    setErr("");
    setMsg("");
    if (!email) {
      setErr("No hay mail de cuenta para enviarlo.");
      return;
    }
    setCargando(true);
    try {
      await firebase.auth().sendPasswordResetEmail(email);
      setMsg(`Te mandamos un mail a ${email} con el link para poner una contraseña nueva. Si no lo ves, fijate en correo no deseado.`);
    } catch (e) {
      setErr(e && e.message || "No se pudo enviar el mail.");
    }
    setCargando(false);
  };
  const inp = {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "0.5px solid var(--color-border-secondary)",
    background: "var(--color-background-primary)",
    color: "var(--color-text-primary)",
    fontSize: 14,
    marginBottom: 8,
    boxSizing: "border-box"
  };
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      marginBottom: 4
    }
  }, "Mail de la cuenta"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      alignItems: "center",
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      background: "var(--color-background-primary)",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      padding: "10px 12px",
      fontSize: 14,
      color: "var(--color-text-primary)",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    }
  }, email || "— sin sesión —"), email && /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "8px 12px",
      fontSize: 13,
      flexShrink: 0
    },
    onClick: copiarMail
  }, "Copiar")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      marginBottom: 4
    }
  }, "Contraseña"), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "var(--color-background-primary)",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: 8,
      padding: "10px 12px",
      fontSize: 13,
      color: "var(--color-text-secondary)",
      lineHeight: 1.5,
      marginBottom: 10
    }
  }, "•••••••• — No se puede mostrar: Firebase la guarda encriptada y nadie, ni la app, puede volver a leerla. Si no te acordás, cambiala o pedí el mail para restablecerla."), !verCambio && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      padding: "9px 14px",
      fontSize: 13
    },
    onClick: () => {
      setVerCambio(true);
      setMsg("");
      setErr("");
    }
  }, "Cambiar contraseña"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "9px 14px",
      fontSize: 13
    },
    disabled: cargando,
    onClick: mandarReset
  }, "Enviarme el mail para restablecerla")), verCambio && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "password",
    placeholder: "Contraseña actual",
    value: actual,
    onChange: e => setActual(e.target.value),
    autoComplete: "current-password"
  }), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: verNueva ? "text" : "password",
    placeholder: "Contraseña nueva (mínimo 6)",
    value: nueva,
    onChange: e => setNueva(e.target.value),
    autoComplete: "new-password"
  }), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: verNueva ? "text" : "password",
    placeholder: "Repetí la nueva",
    value: nueva2,
    onChange: e => setNueva2(e.target.value),
    autoComplete: "new-password"
  }), /*#__PURE__*/React.createElement("label", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 6,
      fontSize: 12,
      color: "var(--color-text-secondary)",
      marginBottom: 10,
      cursor: "pointer"
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: verNueva,
    onChange: e => setVerNueva(e.target.checked)
  }), "Ver la contraseña nueva mientras la escribo"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      padding: "9px 14px",
      fontSize: 13
    },
    disabled: cargando,
    onClick: cambiarPass
  }, cargando ? "Guardando…" : "Guardar"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "9px 14px",
      fontSize: 13
    },
    onClick: () => {
      setVerCambio(false);
      setActual("");
      setNueva("");
      setNueva2("");
      setErr("");
    }
  }, "Cancelar"))), msg && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      fontSize: 13,
      color: "var(--color-text-success)",
      lineHeight: 1.5
    }
  }, msg), err && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      fontSize: 13,
      color: "var(--color-text-danger)",
      lineHeight: 1.5
    }
  }, err));
}

// ── Vaciar backups locales viejos ────────────────────────────────────────────
// El auto-backup ahora guarda una sola copia (la del día), pero equipos que ya
// venían usando la app pueden tener 2 o 3 copias de antes ocupando lugar. Este
// botón las saca a mano: no toca ventas/clientes/planillas (los datos de
// verdad), sólo esas copias de más — el respaldo real es la nube y el .json
// que se descarga desde "Respaldo".
function LimpiarBackupsLocales() {
  const [msg, setMsg] = React.useState("");
  const contar = () => {
    try {
      const hoy = new Date().toLocaleDateString("en-CA");
      return Object.keys(localStorage).filter(k => k.startsWith("lc_backup_") && k !== "lc_backup_" + hoy).length;
    } catch (e) {
      return 0;
    }
  };
  const [cant, setCant] = React.useState(contar);
  if (!cant) return null;
  const limpiar = () => {
    try {
      const hoy = new Date().toLocaleDateString("en-CA");
      const viejos = Object.keys(localStorage).filter(k => k.startsWith("lc_backup_") && k !== "lc_backup_" + hoy);
      viejos.forEach(k => localStorage.removeItem(k));
      setMsg(`Se liberaron ${viejos.length} copia(s) vieja(s).`);
      setCant(0);
    } catch (e) {
      setMsg("No se pudo liberar espacio.");
    }
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "8px 12px",
      fontSize: 12
    },
    onClick: limpiar
  }, "🧹 Liberar ", cant, " copia(s) de respaldo vieja(s)"), msg && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)",
      marginTop: 6
    }
  }, msg));
}

// ── Auditoría global de cambios ─────────────────────────────────────────────
// Pedido del usuario: una pantalla aparte (no por cliente) donde se vea TODO
// lo que no queda a simple vista en el historial normal — ventas eliminadas,
// ventas editadas (con el antes/después) y ajustes de saldo, de TODOS los
// clientes juntos, ordenado del más nuevo al más viejo.
function AuditoriaGlobal({
  auditoria,
  ventas,
  onVolver,
  onCorregirDiasMezclados,
  onCargarFaltantes20261201
}) {
  const [filtro, setFiltro] = React.useState("todos"); // todos | eliminada | editada | ajuste
  const [busca, setBusca] = React.useState("");
  const items = React.useMemo(() => {
    const deAuditoria = (auditoria || []).map(a => ({
      ...a,
      ts: Date.parse(a.fecha) || Number((a.id || "0").split("_")[0]) || 0
    }));
    const deAjustes = (ventas || []).filter(v => v._esAjuste && !v._esAjusteEnvases).map(v => ({
      id: "ajuste_" + v.id,
      tipo: "ajuste",
      cliente: v.cliente || "",
      clienteId: v.clienteId,
      fechaVenta: v.fecha || "",
      obs: v.obs || "",
      saldoAntes: v.saldoAntes,
      saldoDespues: v.saldoDespues,
      ts: Number(v.id) || Date.parse(v.fecha) || 0
    }));
    const deVentasNormales = (ventas || []).filter(v => !v._esAjuste && !v._esCobro && !v._esMixtoTrans && !v._esCambio && !v._esDevolucion).map(v => {
      const det = (Array.isArray(v.detalle) ? v.detalle : Object.values(v.detalle || {})).map(d => `${d.cantidad}× ${d.nombre}`).join(", ");
      return {
        id: "venta_" + v.id,
        tipo: "venta",
        cliente: v.cliente || "",
        clienteId: v.clienteId,
        fechaVenta: v.fecha || "",
        detalleTxt: det || "(sin productos)",
        pago: v.pago || "",
        monto: v.neto || 0,
        ts: Number(v.id) || Date.parse(v.fecha) || 0
      };
    });
    return [...deAuditoria, ...deAjustes, ...deVentasNormales].sort((a, b) => b.ts - a.ts);
  }, [auditoria, ventas]);
  const filtrados = items.filter(it => (filtro === "todos" || it.tipo === filtro) && (!busca.trim() || (it.cliente || "").toLowerCase().includes(busca.trim().toLowerCase())));
  const TIPO_LBL = {
    venta: {
      txt: "🧾 Venta",
      color: "var(--color-text-success)"
    },
    eliminada: {
      txt: "🗑 Eliminada",
      color: "var(--color-text-danger)"
    },
    editada: {
      txt: "✏️ Editada",
      color: "var(--color-text-warning)"
    },
    ajuste: {
      txt: "⚖️ Ajuste de saldo",
      color: "var(--color-text-info)"
    }
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "var(--color-background-primary)",
      zIndex: 500,
      overflowY: "auto",
      padding: "14px 16px 30px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      padding: "8px 12px",
      fontSize: 13
    },
    onClick: onVolver
  }, "← Volver"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      color: "var(--color-text-primary)"
    }
  }, "📜 Auditoría de cambios")), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)",
      margin: "0 0 10px",
      lineHeight: 1.5
    }
  }, "Ventas eliminadas, ventas editadas (antes/después) y ajustes de saldo, de todos los clientes. Se guardan los últimos 200 cambios de cada tipo."), onCorregirDiasMezclados && /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      marginBottom: 12,
      fontSize: 13,
      background: "var(--color-background-tertiary)",
      border: "1px solid var(--color-border-secondary)"
    },
    onClick: onCorregirDiasMezclados
  }, "🔧 Revisar y corregir días mezclados"), onCargarFaltantes20261201 && /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      marginBottom: 12,
      fontSize: 13,
      background: "var(--color-background-tertiary)",
      border: "1px solid var(--color-border-secondary)"
    },
    onClick: onCargarFaltantes20261201
  }, "🗓 Cargar 6 registros faltantes del 01/12"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.input,
      marginBottom: 8,
      fontSize: 13
    },
    placeholder: "🔍 Buscar por cliente...",
    value: busca,
    onChange: e => setBusca(e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 6,
      flexWrap: "wrap",
      marginBottom: 12
    }
  }, [["todos", "Todos"], ["venta", "Ventas"], ["eliminada", "Eliminadas"], ["editada", "Editadas"], ["ajuste", "Ajustes"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => setFiltro(v),
    style: {
      fontSize: 12,
      padding: "5px 10px",
      borderRadius: 8,
      border: "none",
      cursor: "pointer",
      background: filtro === v ? "#185FA5" : "var(--color-background-tertiary)",
      color: filtro === v ? "#e2eaf4" : "var(--color-text-secondary)",
      fontWeight: filtro === v ? 600 : 400
    }
  }, l))), !filtrados.length ? /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: "var(--color-text-tertiary)",
      textAlign: "center",
      marginTop: 30
    }
  }, "No hay registros todavía.") : filtrados.map(it => {
    const tl = TIPO_LBL[it.tipo] || {
      txt: it.tipo,
      color: "var(--color-text-secondary)"
    };
    return /*#__PURE__*/React.createElement("div", {
      key: it.id,
      style: {
        ...s.card,
        margin: "0 0 8px",
        borderLeft: `3px solid ${tl.color}`
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 4
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        fontWeight: 600,
        color: tl.color
      }
    }, tl.txt), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        color: "var(--color-text-tertiary)"
      }
    }, it.ts ? new Date(it.ts).toLocaleString("es-AR") : "")), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 500,
        color: "var(--color-text-primary)",
        marginBottom: 4
      }
    }, it.cliente || "(sin cliente)"), it.tipo === "venta" && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)",
        lineHeight: 1.5
      }
    }, "Venta del ", it.fechaVenta, " · ", it.detalleTxt, " · ", it.pago, " · ", fmt(it.monto)), it.tipo === "eliminada" && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)",
        lineHeight: 1.5
      }
    }, "Venta del ", it.fechaVenta, " · ", it.detalleTxt, " · ", it.pago, " · ", fmt(it.monto)), it.tipo === "editada" && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)",
        lineHeight: 1.6
      }
    }, /*#__PURE__*/React.createElement("div", null, "Venta del ", it.fechaVenta), /*#__PURE__*/React.createElement("div", null, "Antes: ", it.detalleAntes, " · ", it.pagoAntes, " · ", fmt(it.montoAntes)), /*#__PURE__*/React.createElement("div", null, "Después: ", it.detalleDespues, " · ", it.pagoDespues, " · ", fmt(it.montoDespues))), it.tipo === "ajuste" && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-secondary)",
        lineHeight: 1.5
      }
    }, it.obs, it.saldoAntes !== undefined && /*#__PURE__*/React.createElement("div", {
      style: {
        marginTop: 2
      }
    }, "Saldo antes: ", fmt(it.saldoAntes), " → después: ", fmt(it.saldoDespues))));
  }));
}

function Config({
  productos,
  setProductos,
  onEliminarProducto,
  clientes,
  setClientes,
  ventas,
  setVentas,
  auditoria,
  planillas,
  setPlanillas,
  stock,
  setStock,
  cargasDia,
  setCargasDia,
  syncData,
  onVolver,
  ecToken,
  setEcToken,
  tabInicial,
  noVisitas,
  onDiagnostico,
  onCorregirDiasMezclados,
  onCargarFaltantes20261201
}) {
  const [tab, setTab] = useState(["datos", "vehiculo", "apariencia"].includes(tabInicial) ? tabInicial : "datos");
  const [abiertoNotif, setAbiertoNotif] = useState(false);
  const [abiertoAcceso, setAbiertoAcceso] = useState(false);
  const [abiertoCuenta, setAbiertoCuenta] = useState(false);
  const [abiertoDatos, setAbiertoDatos] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [importando, setImportando] = useState(false);
  const [mantVeh, setMantVeh] = React.useState(() => {
    try {
      return _lcDedupMantVeh(JSON.parse(localStorage.getItem("cat_mant_vehiculo_v1") || "[]"));
    } catch {
      return [];
    }
  });
  const [mostrarNuevoMant, setMostrarNuevoMant] = React.useState(false);
  // Ganancia neta (17-18/11/2026): lista configurable de costos de la
  // camioneta + ubicación de casa/depósito, para estimar km y gasto real.
  const [costosVehiculo, setCostosVehiculoState] = React.useState(() => {
    // Corrección de nombre (18/11/2026): "Cambio de olla" era un error, es
    // "Cambio de oblea" de GNC. Solo renombra el texto, no toca montos.
    let lista;
    try { lista = JSON.parse(localStorage.getItem("cat_costos_vehiculo_v1")) || COSTOS_VEHICULO_DEFAULT; } catch { lista = COSTOS_VEHICULO_DEFAULT; }
    return (lista || []).map(it => it.nombre === "Cambio de olla (GNC)" ? { ...it, nombre: "Cambio de oblea (GNC)" } : it);
  });
  const [casaUbicacion, setCasaUbicacionState] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem("cat_casa_ubicacion_v1")) || CASA_UBICACION_DEFAULT; } catch { return CASA_UBICACION_DEFAULT; }
  });
  const [casaInput, setCasaInput] = React.useState("");
  const [gpsEstadoCasa, setGpsEstadoCasa] = React.useState("");
  const saveCostosVehiculo = lista => {
    setCostosVehiculoState(lista);
    localStorage.setItem("cat_costos_vehiculo_v1", JSON.stringify(lista));
    if (syncData) syncData({ costosVehiculo: lista });
  };
  const saveCasaUbicacion = obj => {
    setCasaUbicacionState(obj);
    localStorage.setItem("cat_casa_ubicacion_v1", JSON.stringify(obj));
    if (syncData) syncData({ casaUbicacion: obj });
  };
  const editarCostoVehiculo = (id, campo, valor) => {
    saveCostosVehiculo(costosVehiculo.map(it => it.id === id ? { ...it, [campo]: valor } : it));
  };
  const eliminarCostoVehiculo = id => saveCostosVehiculo(costosVehiculo.filter(it => it.id !== id));
  const agregarCostoVehiculo = () => saveCostosVehiculo([...costosVehiculo, {
    id: Date.now(), nombre: "Nuevo costo", tipo: "monto", monto: 0, frecuencia: "mes", repiteCada: 1
  }]);
  // Pedido del usuario: cada "tipo" de mantenimiento (aceite, VTV, etc.) se
  // agrupa en una sola tarjeta con su fecha/próximo más reciente, y se abre
  // para ver el historial completo de ESE tipo — antes era una lista plana
  // con una fila por registro, y varios cambios de aceite seguidos se veían
  // "repetidos" en vez de como el historial de una sola cosa.
  const [tipoMantAbierto, setTipoMantAbierto] = React.useState({});
  const [notifPermiso, setNotifPermiso] = React.useState('Notification' in window ? Notification.permission : 'no-soportado');
  const [verAuditoria, setVerAuditoria] = React.useState(false);
  if (verAuditoria) {
    return /*#__PURE__*/React.createElement(AuditoriaGlobal, {
      auditoria: auditoria,
      ventas: ventas,
      onVolver: () => setVerAuditoria(false),
      onCorregirDiasMezclados: onCorregirDiasMezclados,
      onCargarFaltantes20261201: onCargarFaltantes20261201
    });
  }
  const saveMantVeh = lista => {
    const limpia = _lcDedupMantVeh(lista);
    setMantVeh(limpia);
    localStorage.setItem("cat_mant_vehiculo_v1", JSON.stringify(limpia));
    if (syncData) syncData({
      mantVeh: limpia
    });
  };

  // Exportar ventas a CSV — para llevarle algo armado a un contador, o
  // simplemente tener el historial en una planilla aparte de la app.
  const exportarVentasCSV = () => {
    if (!ventas || !ventas.length) {
      lcAlert("No hay ventas para exportar.");
      return;
    }
    const clientePorId = {};
    (clientes || []).forEach(c => {
      clientePorId[c.id] = c.nombre;
    });
    const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = [["Fecha", "Día", "Cliente", "Productos", "Monto", "Forma de pago", "Observaciones"].map(esc).join(",")];
    [...ventas].sort((a, b) => (a.fechaKey || "").localeCompare(b.fechaKey || "")).forEach(v => {
      if (v._esCobro || v._esAjuste || v._esAjusteEnvases) return; // solo ventas reales, no ajustes internos
      const prods = (v.detalle || []).map(d => `${d.nombre} x${d.cantidad}`).join(" · ");
      filas.push([v.fechaKey || "", v.dia || "", clientePorId[v.clienteId] || "", prods, v.neto || v.pagadoNum || 0, v.pago || "", v.obs || ""].map(esc).join(","));
    });
    const csv = "\uFEFF" + filas.join("\n"); // BOM para que Excel reconozca tildes bien
    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `la-catalina_ventas_${new Date().toLocaleDateString("en-CA")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  return /*#__PURE__*/React.createElement("div", {
    style: s.screen
  }, /*#__PURE__*/React.createElement(HeaderApp, {
    titulo: "Configuración",
    onVolver: onVolver
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "14px 14px 6px",
      background: "var(--color-background-secondary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(3,1fr)",
      gap: 10,
      marginBottom: 8
    }
  }, [["datos", "📋", "Datos"], ["vehiculo", "🚐", "Vehículo"], ["apariencia", "🎨", "Estilo"]].map(([id, ico, lbl]) => /*#__PURE__*/React.createElement("button", {
    key: id,
    onClick: () => setTab(id),
    style: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      padding: "14px 8px",
      borderRadius: 14,
      cursor: "pointer",
      border: `2px solid ${tab === id ? "var(--color-accent-solid)" : "var(--color-border-tertiary)"}`,
      background: tab === id ? "var(--color-background-info)" : "var(--color-background-tertiary)",
      boxShadow: tab === id ? "0 0 0 1px var(--color-accent-solid), 0 4px 16px rgba(24,95,165,0.25)" : "0 2px 6px rgba(0,0,0,0.25)",
      color: tab === id ? "var(--color-text-info)" : "var(--color-text-secondary)",
      transition: "all 0.18s"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 26,
      lineHeight: 1
    }
  }, ico), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 11,
      fontWeight: tab === id ? 600 : 400,
      letterSpacing: "0.03em"
    }
  }, lbl))))), tab === "stock" && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 14px",
      background: "var(--color-background-info)",
      border: "0.5px solid var(--color-border-info)",
      padding: "10px 14px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: "var(--color-text-info)"
    }
  }, "💲 Precios y costos")), productos.map(p => {
    const editing = editandoId === p.id;
    const [pr, setPr] = [p.precio, v => setProductos(productos.map(x => x.id === p.id ? {
      ...x,
      precio: Number(v) || 0
    } : x))];
    const [co, setCo] = [p.costo, v => setProductos(productos.map(x => x.id === p.id ? {
      ...x,
      costo: Number(v) || 0
    } : x))];
    const margen = p.precio > 0 ? Math.round((p.precio - p.costo) / p.precio * 100) : 0;
    return /*#__PURE__*/React.createElement("div", {
      key: p.id,
      style: {
        ...s.card,
        margin: "0 0 10px",
        borderLeft: editing ? "3px solid #185FA5" : "0.5px solid var(--color-border-tertiary)"
      }
    }, !editing ? /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start"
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
        color: "var(--color-text-secondary)",
        marginTop: 4
      }
    }, "Venta: ", /*#__PURE__*/React.createElement("b", null, fmt(p.precio)), " · Costo: ", fmt(p.costo), " ·", /*#__PURE__*/React.createElement("span", {
      style: {
        color: margen > 40 ? "var(--color-text-success)" : margen > 20 ? "var(--color-text-warning)" : "var(--color-text-danger)"
      }
    }, " ", margen, "% margen"))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btn,
        fontSize: 11,
        padding: "4px 10px"
      },
      onClick: () => setEditandoId(p.id)
    }, "Editar"), /*#__PURE__*/React.createElement("button", {
      style: s.btnDanger,
      onClick: () => {
        window.lcConfirm(`¿Eliminar "${p.nombre}"?`, {
          peligro: true
        }).then(function (ok) {
          if (ok) {
            onEliminarProducto && onEliminarProducto(p.id);
            setProductos(productos.filter(x => x.id !== p.id));
          }
        });
      }
    }, "✕"))) : /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        marginBottom: 10
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 500,
        color: "var(--color-text-primary)"
      }
    }, "Editando: ", p.nombre), /*#__PURE__*/React.createElement("button", {
      style: {
        ...s.btn,
        fontSize: 11,
        padding: "3px 10px"
      },
      onClick: () => setEditandoId(null)
    }, "Cancelar")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 8,
        marginBottom: 8
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
      style: s.label
    }, "Nombre"), /*#__PURE__*/React.createElement("input", {
      style: s.input,
      defaultValue: p.nombre,
      id: `nm-${p.id}`
    })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
      style: s.label
    }, "Precio de venta $"), /*#__PURE__*/React.createElement("input", {
      style: s.inputNum,
      type: "number",
      defaultValue: p.precio,
      id: `pr-${p.id}`
    })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
      style: s.label
    }, "Costo de llenado $"), /*#__PURE__*/React.createElement("input", {
      style: s.inputNum,
      type: "number",
      defaultValue: p.costo,
      id: `co-${p.id}`
    })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
      style: s.label
    }, "Unidad (ej: 1.5L)"), /*#__PURE__*/React.createElement("input", {
      style: s.input,
      defaultValue: p.unidad || "",
      id: `un-${p.id}`,
      placeholder: "opcional"
    }))), /*#__PURE__*/React.createElement("button", {
      style: s.btnPrimary,
      onClick: () => {
        const nm = document.getElementById(`nm-${p.id}`).value;
        const pr = Number(document.getElementById(`pr-${p.id}`).value);
        const co = Number(document.getElementById(`co-${p.id}`).value);
        const un = document.getElementById(`un-${p.id}`).value;
        setProductos(productos.map(x => x.id === p.id ? {
          ...x,
          nombre: nm,
          precio: pr,
          costo: co,
          unidad: un
        } : x));
        setEditandoId(null);
      }
    }, "Guardar")));
  }), editandoId === "nuevo" ? /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "0 0 12px",
      borderLeft: "3px solid #4dd9a0"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "#4dd9a0"
    }
  }, "Nuevo artículo"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      fontSize: 11,
      padding: "3px 10px"
    },
    onClick: () => setEditandoId(null)
  }, "Cancelar")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 8,
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Nombre"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    id: "nm-nuevo",
    placeholder: "Ej: Bidón 20L"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Precio de venta $"), /*#__PURE__*/React.createElement("input", {
    style: s.inputNum,
    type: "number",
    id: "pr-nuevo",
    placeholder: "0"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Costo de llenado $"), /*#__PURE__*/React.createElement("input", {
    style: s.inputNum,
    type: "number",
    id: "co-nuevo",
    placeholder: "0"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: s.label
  }, "Unidad"), /*#__PURE__*/React.createElement("input", {
    style: s.input,
    id: "un-nuevo",
    placeholder: "ej: 20L"
  }))), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      background: "#0F6E56"
    },
    onClick: () => {
      const nm = document.getElementById("nm-nuevo").value.trim();
      if (!nm) return;
      const pr = Number(document.getElementById("pr-nuevo").value) || 0;
      const co = Number(document.getElementById("co-nuevo").value) || 0;
      const un = document.getElementById("un-nuevo").value;
      setProductos([...productos, {
        id: Date.now(),
        nombre: nm,
        precio: pr,
        costo: co,
        unidad: un
      }]);
      setEditandoId(null);
    }
  }, "+ Agregar artículo")) : /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      padding: "10px",
      fontSize: 13,
      marginBottom: 16,
      borderStyle: "dashed"
    },
    onClick: () => setEditandoId("nuevo")
  }, "+ Agregar nuevo artículo"), /*#__PURE__*/React.createElement(CalculadoraCostoReal, {
    productos: productos,
    ventas: ventas
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "16px 0 14px",
      background: "var(--color-background-info)",
      border: "0.5px solid var(--color-border-info)",
      padding: "10px 14px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: "var(--color-text-info)"
    }
  }, "📦 Stock en depósito")), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)",
      marginBottom: 16,
      lineHeight: 1.6
    }
  }, "Control de stock. Al iniciar reparto el camión se carga desde la sodería automáticamente."), (UBICACIONES_STOCK_DEFAULT || [["soderia", "🏭 Sodería"], ["casa", "🏠 Casa"]]).map(({ id: lugar, nombre: titulo, icono }) => /*#__PURE__*/React.createElement("div", {
    key: lugar,
    style: {
      ...s.card,
      margin: "0 0 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 500,
      color: "var(--color-text-primary)",
      marginBottom: 10
    }
  }, icono, " ", titulo), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 10
    }
  }, (productos || []).filter(p => p.trackStock !== false).map(p => [claveStockDeProducto(p), p.nombre]).map(([k, l]) => /*#__PURE__*/React.createElement("div", {
    key: k,
    style: {
      minWidth: 72
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.label,
      textAlign: "center"
    }
  }, l.replace(" 1.5L", "")), /*#__PURE__*/React.createElement("input", {
    style: {
      ...s.inputNum,
      textAlign: "center"
    },
    type: "number",
    min: 0,
    value: stock?.[lugar]?.[k] ?? 0,
    onChange: e => {
      const ns = JSON.parse(JSON.stringify(stock || {}));
      if (!ns[lugar]) ns[lugar] = {};
      ns[lugar][k] = Number(e.target.value) || 0;
      setStock(ns);
    }
  })))))), /*#__PURE__*/React.createElement("button", {
    style: s.btnPrimary,
    onClick: () => {
      syncData({
        stock
      });
      lcAlert("✅ Stock guardado");
    }
  }, "Guardar stock"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: "16px 0 14px",
      background: "var(--color-background-info)",
      border: "0.5px solid var(--color-border-info)",
      padding: "10px 14px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 700,
      color: "var(--color-text-info)"
    }
  }, "🚚 Carga diaria del camión")), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: "var(--color-text-secondary)",
      marginBottom: 16,
      lineHeight: 1.6
    }
  }, "Cantidades con las que salís cada día. Los sifones se ingresan en cajones (1 cajón = 6 sifones)."), DIAS.map(function (dia) {
    var c = (cargasDia || CARGA_DIA_DEFAULT)[dia] || {
      soda: 0,
      b10: 0,
      b20: 0
    };
    var cajones = Math.floor((c.soda || 0) / 6);
    // Pedido de Guillermo (19/11/2026, "terminalo completo"): esta grilla
    // era fija a 3 columnas (soda/b10/b20) -- igual que pasó en Stock
    // (ver Arqueo por cliente), un producto nuevo no entraba. La soda
    // sigue aparte (es la única que se carga en cajones); el resto de los
    // productos que van al camión (b10/b20 y cualquiera nuevo) se arma
    // solo, en una grilla que se acomoda a la cantidad real.
    var otrosProdsCarga = productosDeCarga(productos || []).filter(function (p) {
      return claveCargaDeProducto(p) !== "soda";
    });
    return /*#__PURE__*/React.createElement("div", {
      key: dia,
      style: {
        ...s.card,
        margin: "0 0 12px"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 14,
        fontWeight: 500,
        color: "var(--color-text-primary)",
        marginBottom: 12
      }
    }, dia), /*#__PURE__*/React.createElement("div", {
      style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 10 }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
      style: {
        ...s.label,
        textAlign: "center"
      }
    }, "Cajones soda"), /*#__PURE__*/React.createElement("input", {
      style: {
        ...s.inputNum,
        textAlign: "center"
      },
      type: "number",
      min: 0,
      value: cajones || "",
      placeholder: "0",
      onChange: e => {
        var caj = Number(e.target.value) || 0;
        var nuevo = Object.assign({}, cargasDia || CARGA_DIA_DEFAULT);
        nuevo[dia] = Object.assign({}, c, {
          soda: caj * 6
        });
        setCargasDia(nuevo);
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 10,
        color: "var(--color-text-tertiary)",
        textAlign: "center",
        marginTop: 2
      }
    }, c.soda || 0, " unidades")), otrosProdsCarga.map(function (p) {
      var pk = claveCargaDeProducto(p);
      return /*#__PURE__*/React.createElement("div", { key: pk }, /*#__PURE__*/React.createElement("label", {
        style: {
          ...s.label,
          textAlign: "center"
        }
      }, p.nombre), /*#__PURE__*/React.createElement("input", {
        style: {
          ...s.inputNum,
          textAlign: "center"
        },
        type: "number",
        min: 0,
        value: c[pk] || "",
        placeholder: "0",
        onChange: e => {
          var nuevo = Object.assign({}, cargasDia || CARGA_DIA_DEFAULT);
          var cambio = {};
          cambio[pk] = Number(e.target.value) || 0;
          nuevo[dia] = Object.assign({}, c, cambio);
          setCargasDia(nuevo);
        }
      }));
    })));
  }), /*#__PURE__*/React.createElement("button", {
    style: s.btnPrimary,
    onClick: () => {
      setCargasDia(Object.assign({}, cargasDia));
      lcAlert("✅ Cargas guardadas");
    }
  }, "Guardar cargas")), tab === "datos" && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16,
      display: "flex",
      flexDirection: "column",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "var(--color-background-tertiary)",
      border: "none",
      borderRadius: 10,
      padding: "14px 16px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => setAbiertoNotif(!abiertoNotif)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "🔔"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      color: "var(--color-text-primary)",
      flex: 1
    }
  }, "Notificaciones"), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: "50%",
      background: "var(--color-background-primary)",
      color: "var(--color-text-info)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 13,
      flexShrink: 0
    }
  }, abiertoNotif ? "▲" : "▼")), abiertoNotif && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement(NotifConfig, {
    permiso: notifPermiso,
    onPermisoChange: setNotifPermiso,
    syncData: syncData
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "var(--color-background-tertiary)",
      border: "none",
      borderRadius: 10,
      padding: "14px 16px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => setAbiertoAcceso(!abiertoAcceso)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "👆"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      color: "var(--color-text-primary)",
      flex: 1
    }
  }, "Acceso con huella"), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: "50%",
      background: "var(--color-background-primary)",
      color: "var(--color-text-info)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 13,
      flexShrink: 0
    }
  }, abiertoAcceso ? "▲" : "▼")), abiertoAcceso && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement(AccesoBiometrico, null))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "var(--color-background-tertiary)",
      border: "none",
      borderRadius: 10,
      padding: "14px 16px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => setAbiertoCuenta(!abiertoCuenta)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "🔑"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      color: "var(--color-text-primary)",
      flex: 1
    }
  }, "Cuenta"), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: "50%",
      background: "var(--color-background-primary)",
      color: "var(--color-text-info)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 13,
      flexShrink: 0
    }
  }, abiertoCuenta ? "▲" : "▼")), abiertoCuenta && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement(CuentaConfig, null))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s.card,
      margin: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: {
      width: "100%",
      background: "var(--color-background-tertiary)",
      border: "none",
      borderRadius: 10,
      padding: "14px 16px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      textAlign: "left"
    },
    onClick: () => setAbiertoDatos(!abiertoDatos)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "🗄️"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 16,
      fontWeight: 600,
      color: "var(--color-text-primary)",
      flex: 1
    }
  }, "Datos y respaldo"), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 26,
      height: 26,
      borderRadius: "50%",
      background: "var(--color-background-primary)",
      color: "var(--color-text-info)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 13,
      flexShrink: 0
    }
  }, abiertoDatos ? "▲" : "▼")), abiertoDatos && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: "var(--color-text-secondary)",
      margin: "0 0 10px"
    }
  }, "💾 Respaldo"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)",
      margin: "0 0 12px",
      lineHeight: 1.5
    }
  }, "Guardá todos tus datos en un archivo. Descargalo seguido y guardalo en otro lado (mail, Drive). Si perdés el celular, lo restaurás y recuperás todo."), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      width: "100%",
      marginBottom: 8
    },
    onClick: () => {
      if (typeof window._descargarRespaldo === "function") window._descargarRespaldo();else lcAlert("No se pudo generar el respaldo. Recargá la app e intentá de nuevo.");
    }
  }, "💾 Descargar respaldo (.json)"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      marginBottom: 8
    },
    onClick: exportarVentasCSV
  }, "📊 Exportar ventas (.csv, para Excel/contador)"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      marginBottom: 8
    },
    onClick: () => setVerAuditoria(true)
  }, "📜 Auditoría de cambios (eliminadas, editadas, ajustes)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s.btn,
      flex: 1,
      padding: "10px",
      display: "block",
      textAlign: "center",
      cursor: "pointer",
      boxSizing: "border-box",
      fontSize: 12
    }
  }, "♻️ Restaurar", /*#__PURE__*/React.createElement("input", {
    type: "file",
    accept: ".json,application/json",
    style: {
      display: "none"
    },
    onChange: async e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!(await window.lcConfirm("⚠️ Restaurar va a REEMPLAZAR todos los datos actuales por los del archivo. ¿Seguro?", {
        peligro: true
      }))) {
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const data = JSON.parse(ev.target.result);
          const ok = window._restaurarRespaldo && window._restaurarRespaldo(data);
          if (ok) lcAlert("✅ Respaldo restaurado. Revisá que esté todo en orden.");
        } catch (err) {
          lcAlert("El archivo no es un respaldo válido (.json). " + err.message);
        }
        e.target.value = "";
      };
      reader.readAsText(file);
    }
  })), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      flex: 1,
      padding: "10px",
      fontSize: 12
    },
    onClick: () => exportarExcel(clientes, ventas, productos, planillas)
  }, "📊 Exportar Excel")), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: "0.5px solid var(--color-border-tertiary)",
      margin: "16px 0"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: "var(--color-text-secondary)",
      margin: "0 0 10px"
    }
  }, "🔧 Mantenimiento de datos"), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      padding: "10px",
      fontSize: 13
    },
    onClick: () => {
      window.lcConfirm("¿Subir todos los datos a la nube?").then(function (ok) {
        if (!ok) return;
        cloudSave({
          clientes,
          ventas,
          planillas,
          stock,
          productos,
          noVisitas: noVisitas || []
        }).then(() => lcAlert("✅ Datos sincronizados.")).catch(() => lcAlert("❌ Error. Verificá tu conexión."));
      });
    }
  }, "🔄 Forzar sincronización"), onDiagnostico && /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btn,
      width: "100%",
      padding: "10px",
      fontSize: 13,
      marginTop: 8
    },
    onClick: onDiagnostico
  }, "🩺 Diagnóstico / registro de errores"), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: "0.5px solid var(--color-border-tertiary)",
      margin: "16px 0"
    }
  }), (() => {
    let total = 0;
    try {
      for (let k in localStorage) {
        if (localStorage.hasOwnProperty(k)) {
          total += (localStorage[k] || '').length * 2;
        }
      }
    } catch (e) {}
    const kb = Math.round(total / 1024);
    const pct = Math.min(100, Math.round(kb / 5120 * 100));
    const color = pct > 80 ? "#e05c5c" : pct > 50 ? "#f5b942" : "#4dd9a0";
    const fotos = clientes.filter(c => c.foto && c.foto.startsWith('data:') || c.fotoComodato && c.fotoComodato.startsWith('data:')).length;
    return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 6
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 13,
        fontWeight: 500,
        color: "var(--color-text-secondary)"
      }
    }, "📦 Espacio usado"), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "var(--color-text-tertiary)"
      }
    }, kb, " KB · ", pct, "%")), /*#__PURE__*/React.createElement("div", {
      style: {
        height: 8,
        background: "var(--color-background-tertiary)",
        borderRadius: 4,
        overflow: "hidden"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        height: "100%",
        width: pct + "%",
        background: color,
        borderRadius: 4,
        transition: "width 0.3s"
      }
    })), fotos > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "var(--color-text-tertiary)",
        marginTop: 6
      }
    }, "📷 ", fotos, " fotos guardadas"),
    (() => {
      const filas = [];
      try {
        for (let k in localStorage) {
          if (!localStorage.hasOwnProperty(k)) continue;
          const bytes = (localStorage[k] || "").length * 2;
          if (bytes > 1024) filas.push({
            k,
            kb: Math.round(bytes / 1024)
          });
        }
      } catch (e) {}
      filas.sort((a, b) => b.kb - a.kb);
      if (!filas.length) return null;
      const nombres = {
        cat_ventas_v3: "Ventas",
        cat_clientes_v3: "Clientes (incluye fotos)",
        cat_novisitas_v1: "Marcas de visita",
        cat_planillas_v1: "Planillas",
        cat_recordatorios_v1: "Recordatorios",
        cat_productos_v3: "Productos",
        lc_hist_precios: "Historial de precios",
        cat_perdidas_v1: "Pérdidas",
        cat_prospectos_v1: "Prospectos",
        cat_dispmovs_v1: "Movimientos de dispenser"
      };
      return /*#__PURE__*/React.createElement("div", {
        style: {
          marginTop: 10,
          borderTop: "0.5px solid var(--color-border-tertiary)",
          paddingTop: 8
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 11,
          fontWeight: 600,
          color: "var(--color-text-secondary)",
          marginBottom: 6
        }
      }, "QUÉ OCUPA EL ESPACIO"), filas.slice(0, 8).map(f => /*#__PURE__*/React.createElement("div", {
        key: f.k,
        style: {
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11,
          color: "var(--color-text-tertiary)",
          padding: "2px 0"
        }
      }, /*#__PURE__*/React.createElement("span", null, nombres[f.k] || f.k), /*#__PURE__*/React.createElement("span", {
        style: {
          fontWeight: 600
        }
      }, f.kb, " KB"))));
    })(), pct > 70 && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        color: "#e05c5c",
        marginTop: 8
      }
    }, "⚠️ Espacio alto. Eliminá fotos si la app deja de funcionar."), /*#__PURE__*/React.createElement(LimpiarBackupsLocales, null));
  })(), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: "0.5px solid var(--color-border-tertiary)",
      margin: "16px 0"
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: "var(--color-text-secondary)",
      margin: "0 0 10px"
    }
  }, "🔗 Vincular con Emma Control"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)",
      lineHeight: 1.6,
      marginBottom: 10
    }
  }, "Los ingresos y gastos del día se envían automáticamente al cerrar el reparto."), /*#__PURE__*/React.createElement("input", {
    value: ecToken,
    onChange: e => {
      const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
      setEcToken(v);
      localStorage.setItem('lc_ec_token', v);
    },
    placeholder: "Ej: EC4A8F2D",
    style: {
      width: '100%',
      background: "var(--color-background-tertiary)",
      border: `2px solid ${ecToken ? "var(--color-accent-solid)" : "var(--color-border-secondary)"}`,
      borderRadius: 10,
      padding: '12px 14px',
      fontSize: 18,
      color: "var(--color-text-primary)",
      fontFamily: 'monospace',
      letterSpacing: '0.15em',
      fontWeight: 700,
      outline: 'none',
      boxSizing: 'border-box',
      textTransform: 'uppercase',
      marginBottom: 10
    }
  }), ecToken && ecToken.length >= 8 ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      background: "rgba(16,158,100,0.12)",
      border: "0.5px solid rgba(16,158,100,0.3)",
      borderRadius: 10,
      padding: '10px 14px',
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "✅"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: "#10d07a"
    }
  }, "Vinculado con Emma Control"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "var(--color-text-secondary)"
    }
  }, "Los datos se enviarán al cerrar el día"))) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      background: "var(--color-background-tertiary)",
      border: "0.5px solid var(--color-border-tertiary)",
      borderRadius: 10,
      padding: '10px 14px',
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, "⚪"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-secondary)"
    }
  }, "Sin vincular — ingresá el código para activar")), ecToken && /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      window.lcConfirm('¿Desvincular Emma Control?', {
        peligro: true
      }).then(function (ok) {
        if (ok) {
          setEcToken('');
          localStorage.removeItem('lc_ec_token');
        }
      });
    },
    style: {
      background: 'none',
      border: '0.5px solid rgba(240,82,82,0.4)',
      borderRadius: 8,
      padding: '8px 14px',
      color: '#f05252',
      fontSize: 12,
      cursor: 'pointer',
      width: '100%'
    }
  }, "🗑️ Desvincular"))), /*#__PURE__*/React.createElement("a", {
    href: "https://wa.me/5493813399962?text=Hola%2C+necesito+ayuda+con+La+Catalina",
    target: "_blank",
    rel: "noopener",
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      padding: "13px",
      borderRadius: 10,
      background: "#0a2e1f",
      border: "1px solid #4dd9a0",
      color: "#4dd9a0",
      fontSize: 14,
      fontWeight: 600,
      textDecoration: "none"
    }
  }, "💬 Soporte por WhatsApp")), tab === "vehiculo" && /*#__PURE__*/React.createElement("div", {
    style: { padding: 16 }
  },
    /*#__PURE__*/React.createElement("div", { style: { ...s.card, margin: "0 0 14px" } },
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--color-text-primary)", marginBottom: 2 } }, "📍 Ubicación de casa / depósito"),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 12, color: "var(--color-text-tertiary)", marginBottom: 10 } }, "Punto de partida y llegada de cada reparto — se usa para estimar los km recorridos en Ganancia neta."),
      casaUbicacion && casaUbicacion.lat != null && /*#__PURE__*/React.createElement("div", { style: { fontSize: 13, color: "#4dd9a0", marginBottom: 10 } }, "✓ Guardada: ", casaUbicacion.lat.toFixed(5), ", ", casaUbicacion.lng.toFixed(5)),
      /*#__PURE__*/React.createElement("div", { style: { display: "flex", gap: 8 } },
        /*#__PURE__*/React.createElement("input", {
          style: { ...s.input, flex: 1 },
          placeholder: "Link de Google Maps o 'lat, lng'",
          value: casaInput,
          onChange: e => setCasaInput(e.target.value)
        }),
        /*#__PURE__*/React.createElement("button", {
          style: { ...s.btn, fontSize: 12 },
          onClick: () => {
            const co = extraerCoordsDeURL(casaInput);
            if (!co) { alert("No pude leer coordenadas de ese texto. Probá con un link de Google Maps o 'lat, lng' (ej: -26.8659, -65.2178)."); return; }
            saveCasaUbicacion({ lat: co.lat, lng: co.lng, nombre: "Casa" });
            setCasaInput("");
          }
        }, "Guardar")
      ),
      /*#__PURE__*/React.createElement("button", {
        style: { ...s.btn, fontSize: 12, marginTop: 8, width: "100%" },
        onClick: () => {
          if (!navigator.geolocation) { alert("Tu navegador no soporta ubicación."); return; }
          setGpsEstadoCasa("Buscando...");
          navigator.geolocation.getCurrentPosition(
            pos => { saveCasaUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude, nombre: "Casa" }); setGpsEstadoCasa("✓ Ubicación guardada"); },
            () => setGpsEstadoCasa("No se pudo obtener la ubicación")
          );
        }
      }, "📍 Usar mi ubicación actual"),
      gpsEstadoCasa && /*#__PURE__*/React.createElement("div", { style: { fontSize: 11.5, color: "var(--color-text-tertiary)", marginTop: 4 } }, gpsEstadoCasa)
    ),
    /*#__PURE__*/React.createElement("div", { style: { ...s.card, margin: "0 0 14px" } },
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--color-text-primary)", marginBottom: 2 } }, "🚚 Costos de la camioneta"),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: 12, color: "var(--color-text-tertiary)", marginBottom: 10 } }, "Para calcular la Ganancia neta. Cada costo es un monto fijo (por km, semana, mes o año) o un % sobre el total de los demás."),
      costosVehiculo.map(item => /*#__PURE__*/React.createElement("div", {
        key: item.id,
        style: { border: "0.5px solid var(--color-border-tertiary)", borderRadius: 10, padding: 10, marginBottom: 8 }
      },
        /*#__PURE__*/React.createElement("div", { style: { display: "flex", gap: 6, marginBottom: 6 } },
          /*#__PURE__*/React.createElement("input", { style: { ...s.input, flex: 1 }, value: item.nombre, onChange: e => editarCostoVehiculo(item.id, "nombre", e.target.value) }),
          /*#__PURE__*/React.createElement("button", { style: s.btnDanger, onClick: () => eliminarCostoVehiculo(item.id) }, "✕")
        ),
        /*#__PURE__*/React.createElement("div", { style: { display: "flex", gap: 6, marginBottom: 6 } },
          /*#__PURE__*/React.createElement("select", {
            style: { ...s.select, flex: 1 }, value: item.tipo,
            onChange: e => editarCostoVehiculo(item.id, "tipo", e.target.value)
          },
            /*#__PURE__*/React.createElement("option", { value: "monto" }, "Monto fijo"),
            /*#__PURE__*/React.createElement("option", { value: "porcentaje" }, "% sobre el total")
          )
        ),
        item.tipo === "monto" ? /*#__PURE__*/React.createElement("div", { style: { display: "flex", gap: 6 } },
          /*#__PURE__*/React.createElement("input", { type: "number", style: { ...s.inputNum, flex: 1 }, placeholder: "Monto $", value: item.monto, onChange: e => editarCostoVehiculo(item.id, "monto", Number(e.target.value) || 0) }),
          /*#__PURE__*/React.createElement("select", {
            style: { ...s.select, flex: 1 }, value: item.frecuencia,
            onChange: e => editarCostoVehiculo(item.id, "frecuencia", e.target.value)
          }, FRECUENCIAS_COSTO_VEHICULO.map(f => /*#__PURE__*/React.createElement("option", { key: f, value: f }, "por ", f))),
          item.frecuencia !== "km" && /*#__PURE__*/React.createElement("input", { type: "number", style: { ...s.inputNum, width: 70 }, placeholder: "cada", value: item.repiteCada || 1, onChange: e => editarCostoVehiculo(item.id, "repiteCada", Math.max(1, Number(e.target.value) || 1)) })
        ) : /*#__PURE__*/React.createElement("input", { type: "number", style: s.inputNum, placeholder: "%", value: item.porcentaje, onChange: e => editarCostoVehiculo(item.id, "porcentaje", Number(e.target.value) || 0) })
      )),
      /*#__PURE__*/React.createElement("button", { style: { ...s.btn, width: "100%", fontSize: 12.5 }, onClick: agregarCostoVehiculo }, "+ Agregar costo")
    ),
    /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      color: "var(--color-text-primary)"
    }
  }, "🔧 Mantenimiento del vehículo"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "var(--color-text-tertiary)",
      marginTop: 2
    }
  }, "Historial de service y reparaciones")), /*#__PURE__*/React.createElement("button", {
    style: {
      ...s.btnPrimary,
      padding: "8px 14px",
      fontSize: 13
    },
    onClick: () => setMostrarNuevoMant(true)
  }, "+ Registrar")), mantVeh.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "40px 20px",
      color: "var(--color-text-tertiary)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 40,
      marginBottom: 10
    }
  }, "🚐"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14
    }
  }, "Sin registros aún"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      marginTop: 6
    }
  }, "Registrá cambios de aceite, service y reparaciones")), (() => {
    // "preventivo" y "embrague" ya no son tipos propios — se migran solos a
    // "aceite" y "reparación" en _lcDedupMantVeh (14-app.js), así que para
    // cuando esta lista llega acá ya vienen reclasificados.
    const TIPOS_INFO = {
      aceite: { label: "🛢 Aceite / Mant. preventivo", color: "#f5b942" },
      reparacion: { label: "🛠 Reparación", color: "#5daaff" },
      gnc: { label: "🟢 Oblea GNC", color: "#22c55e" },
      vtv: { label: "🔵 VTV", color: "#3b82f6" },
      carnet: { label: "🪪 Carnet de manejo", color: "#a78bfa" },
      otro: { label: "📋 Otro", color: "#a0aec0" }
    };
    // "Vence" prioriza la fecha real elegida en el formulario
    // (proximaFechaISO, la misma que usan las notificaciones) por sobre la
    // nota de texto libre — para VTV/Carnet lo que importa es la fecha de
    // vencimiento, no una descripción.
    const fmtVencimiento = m => {
      if (m.proximaFechaISO) {
        try {
          return new Date(m.proximaFechaISO + "T12:00:00").toLocaleDateString("es-AR");
        } catch {}
      }
      return m.proximo || "";
    };
    // Agrupado por tipo: cada tarjeta es UN tipo de mantenimiento (aceite,
    // VTV, etc.), con la fecha/próximo más reciente a la vista, y adentro —
    // desplegable — el historial completo de ese tipo (de más nuevo a más
    // viejo). Se guarda el índice original (_idx) para poder ordenar.
    const porTipo = {};
    mantVeh.forEach((m, idx) => {
      const t = m.tipo || "otro";
      (porTipo[t] = porTipo[t] || []).push({ ...m, _idx: idx });
    });
    const grupos = Object.keys(porTipo).map(t => ({
      tipo: t,
      registros: porTipo[t].slice().sort((a, b) => b._idx - a._idx)
    })).sort((a, b) => b.registros[0]._idx - a.registros[0]._idx);
    const borrarRegistro = regId => {
      // Borra contra la lista más fresca posible (localStorage, deduplicada)
      // en vez de confiar ciegamente en el estado de React de esta pantalla
      // — así una corrección no "resucita" algo que llegó de otro
      // dispositivo mientras esta pantalla estaba abierta.
      const base = (() => {
        try {
          return _lcDedupMantVeh(JSON.parse(localStorage.getItem("cat_mant_vehiculo_v1") || "[]"));
        } catch {
          return mantVeh;
        }
      })();
      saveMantVeh(base.filter(x => x.id !== regId));
    };
    return grupos.map(g => {
      const info = TIPOS_INFO[g.tipo] || { label: g.tipo === "otro" ? "📋 " + (g.registros[0].otroDetalle || "Otro") : "📋 " + g.tipo, color: "#a0aec0" };
      const abierto = !!tipoMantAbierto[g.tipo];
      const ultimo = g.registros[0];
      return /*#__PURE__*/React.createElement("div", {
        key: g.tipo,
        style: {
          ...s.card,
          margin: "0 0 10px",
          padding: 0,
          overflow: "hidden",
          borderLeft: `3px solid ${info.color}`
        }
      }, /*#__PURE__*/React.createElement("button", {
        style: {
          width: "100%",
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "12px 14px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          textAlign: "left"
        },
        onClick: () => setTipoMantAbierto(e => ({ ...e, [g.tipo]: !e[g.tipo] }))
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          flex: 1,
          minWidth: 0
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 14,
          fontWeight: 600,
          color: "var(--color-text-primary)"
        }
      }, info.label), /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 11,
          color: "var(--color-text-tertiary)",
          marginTop: 2
        }
      }, "Último: ", ultimo.fecha, g.registros.length > 1 ? ` · ${g.registros.length} registros` : ""), fmtVencimiento(ultimo) && /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 11,
          color: "#f5b942",
          marginTop: 2
        }
      }, "⏰ Vence: ", fmtVencimiento(ultimo))), /*#__PURE__*/React.createElement("span", {
        style: {
          color: "var(--color-text-tertiary)",
          fontSize: 14,
          display: "inline-block",
          transform: abierto ? "rotate(180deg)" : "rotate(0deg)",
          marginLeft: 8,
          flexShrink: 0
        }
      }, "▾")), abierto && /*#__PURE__*/React.createElement("div", {
        style: {
          padding: "0 14px 10px"
        }
      }, g.registros.map((m, i) => /*#__PURE__*/React.createElement("div", {
        key: m.id || i,
        style: {
          padding: "8px 0",
          borderTop: i > 0 ? "0.5px solid var(--color-border-tertiary)" : "none"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          flex: 1
        }
      }, m.descripcion && /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 12,
          color: "var(--color-text-secondary)"
        }
      }, m.descripcion), /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          gap: 12,
          marginTop: 4,
          flexWrap: "wrap"
        }
      }, m.km && /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 12,
          color: "var(--color-text-tertiary)"
        }
      }, "📊 ", Number(m.km).toLocaleString("es-AR"), " km"), m.costo && /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 12,
          color: "var(--color-text-tertiary)"
        }
      }, "💰 $", Number(m.costo).toLocaleString("es-AR"))), fmtVencimiento(m) && /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 11,
          color: "#f5b942",
          marginTop: 4
        }
      }, "⏰ Vence: ", fmtVencimiento(m))), /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 6,
          marginLeft: 10,
          flexShrink: 0
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 11,
          color: "var(--color-text-tertiary)"
        }
      }, m.fecha), /*#__PURE__*/React.createElement("button", {
        style: {
          background: "#3a2020",
          color: "#e05c5c",
          border: "none",
          borderRadius: 6,
          padding: "3px 8px",
          fontSize: 11,
          cursor: "pointer"
        },
        onClick: () => borrarRegistro(m.id)
      }, "Borrar")))))));
    });
  })(), mostrarNuevoMant && /*#__PURE__*/React.createElement(VehiculoMantModal, {
    onGuardar: reg => {
      const regConId = reg.id != null ? reg : { ...reg, id: 'mant_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) };
      // Misma defensa que al borrar: sumar lo nuevo sobre la lista más
      // fresca de localStorage, no sobre el estado de React que puede haber
      // quedado viejo si otro dispositivo sincronizó algo mientras esta
      // pantalla de Configuración seguía abierta.
      const base = (() => {
        try {
          return _lcDedupMantVeh(JSON.parse(localStorage.getItem("cat_mant_vehiculo_v1") || "[]"));
        } catch {
          return mantVeh;
        }
      })();
      saveMantVeh([...base, regConId]);
      setMostrarNuevoMant(false);
    },
    onCerrar: () => setMostrarNuevoMant(false)
  })), tab === "apariencia" && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16
    }
  }, /*#__PURE__*/React.createElement(ConfigAparienciaLC, null)));
}
