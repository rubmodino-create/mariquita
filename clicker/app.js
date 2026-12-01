(() => {
  "use strict";

  const FOTOS = (window.FOTOS || []).map((f) => (typeof f === "string" ? { texto: f } : f));
  const TOTAL = FOTOS.length;
  const CLAVE = "macaron-fotos-tontas-v1";

  const $ = (id) => document.getElementById(id);
  const polaroid = $("polaroid");
  const foto = $("foto");
  const frase = $("frase");
  const tontometro = $("tontometro");
  const macaron = $("macaron");
  const bocadillo = $("bocadillo");
  const barra = $("barra");
  const contador = $("contador");
  const clics = $("clics");
  const aviso = $("aviso");
  const botonSonido = $("sonido");
  const coleccion = $("coleccion");
  const rejilla = $("rejilla");
  const resumen = $("coleccion-resumen");

  const ruta = (carpeta, i) => `${carpeta}/${String(i + 1).padStart(2, "0")}.jpg`;

  // ---------- Estado guardado en el móvil ----------

  function barajar(lista, evitarPrimero) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    // Que la primera del mazo nuevo no sea la última que se vio
    if (evitarPrimero !== undefined && a.length > 1 && a[0] === evitarPrimero) {
      [a[0], a[1]] = [a[1], a[0]];
    }
    return a;
  }

  const indices = FOTOS.map((_, i) => i);

  function cargar() {
    try {
      const e = JSON.parse(localStorage.getItem(CLAVE));
      if (e && Array.isArray(e.mazo) && e.mazo.length === TOTAL) {
        return { mazo: e.mazo, pos: e.pos | 0, vistas: e.vistas || [], clics: e.clics | 0, ultima: e.ultima, sonido: e.sonido !== false };
      }
    } catch (_) { /* estado roto: empezamos de cero */ }
    return { mazo: barajar(indices), pos: 0, vistas: [], clics: 0, ultima: undefined, sonido: true };
  }

  const estado = cargar();
  const vistas = new Set(estado.vistas.filter((i) => i >= 0 && i < TOTAL));

  function guardar() {
    estado.vistas = [...vistas];
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (_) { /* modo privado */ }
  }

  // ---------- Sonido de interruptor azul (clic-clac) ----------

  let audio;
  function sonar(tono) {
    if (!estado.sonido) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const t = audio.currentTime;
      const largo = Math.floor(audio.sampleRate * 0.025);
      const buffer = audio.createBuffer(1, largo, audio.sampleRate);
      const datos = buffer.getChannelData(0);
      for (let i = 0; i < largo; i++) datos[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 6);
      const ruido = audio.createBufferSource();
      ruido.buffer = buffer;
      const filtro = audio.createBiquadFilter();
      filtro.type = "bandpass";
      filtro.frequency.value = tono;
      filtro.Q.value = 1.4;
      const volumen = audio.createGain();
      volumen.gain.value = 0.9;
      ruido.connect(filtro).connect(volumen).connect(audio.destination);
      ruido.start(t);
    } catch (_) { /* sin sonido, no pasa nada */ }
  }

  function pintarSonido() {
    botonSonido.textContent = estado.sonido ? "🔊" : "🔇";
    botonSonido.setAttribute("aria-pressed", String(estado.sonido));
  }

  botonSonido.addEventListener("click", () => {
    estado.sonido = !estado.sonido;
    pintarSonido();
    guardar();
    if (estado.sonido) sonar(3200);
  });

  // ---------- Pintar ----------

  function porcentaje(i) {
    if (typeof FOTOS[i].tontometro === "number") return FOTOS[i].tontometro;
    // Siempre el mismo % para la misma foto, entre 62 y 100
    let h = 7;
    for (const c of FOTOS[i].texto) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return 62 + (h % 39);
  }

  function mostrar(i) {
    estado.ultima = i;
    polaroid.classList.remove("vacia", "entra");
    polaroid.style.setProperty("--giro", `${(Math.random() * 6 - 3).toFixed(1)}deg`);
    void polaroid.offsetWidth; // reinicia la animación
    polaroid.classList.add("entra");

    foto.classList.remove("cargada");
    foto.alt = FOTOS[i].texto;
    foto.src = ruta("fotos", i);
    if (foto.complete && foto.naturalWidth) foto.classList.add("cargada");

    frase.textContent = FOTOS[i].texto;
    tontometro.textContent = `Tontómetro: ${porcentaje(i)} %`;
  }

  foto.addEventListener("load", () => foto.classList.add("cargada"));

  function pintarProgreso() {
    const n = vistas.size;
    contador.textContent = `${n} de ${TOTAL}`;
    barra.style.width = `${(n / TOTAL) * 100}%`;
    clics.textContent = estado.clics ? `Llevas ${estado.clics} ${estado.clics === 1 ? "clic" : "clics"}` : "";
  }

  let temporizadorAviso;
  function avisar(texto, ms = 2600) {
    aviso.textContent = texto;
    aviso.classList.add("visible");
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => aviso.classList.remove("visible"), ms);
  }

  function precargarSiguiente() {
    if (estado.pos < TOTAL) new Image().src = ruta("fotos", estado.mazo[estado.pos]);
  }

  // ---------- El clic ----------

  function siguiente() {
    if (!TOTAL) return;
    if (estado.pos >= TOTAL) {
      estado.mazo = barajar(indices, estado.ultima);
      estado.pos = 0;
    }
    const i = estado.mazo[estado.pos++];
    const nueva = !vistas.has(i);
    vistas.add(i);
    estado.clics++;
    mostrar(i);
    pintarProgreso();
    guardar();
    precargarSiguiente();

    bocadillo.classList.remove("salta");
    void bocadillo.offsetWidth;
    bocadillo.classList.add("salta");

    if (nueva && vistas.size === TOTAL) {
      avisar("¡Colección completa! Las 40 fotos tontas son tuyas 🐞", 4000);
    } else if (estado.pos >= TOTAL) {
      avisar("¡Las has visto todas! Vuelvo a barajar 🔀");
    } else if (estado.clics === 100) {
      avisar("¡100 clics! Eres más tonta que tus fotos 💕");
    }
  }

  // Pulsar baja la tapa (clic) y soltar la sube (clac), como el interruptor de verdad
  let porPuntero = false;

  function soltar() {
    if (!macaron.classList.contains("pulsado")) return;
    macaron.classList.remove("pulsado");
    sonar(2300);
  }

  macaron.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    porPuntero = true;
    macaron.classList.add("pulsado");
    sonar(3400);
    if (navigator.vibrate) navigator.vibrate(12);
  });
  macaron.addEventListener("pointerup", soltar);
  macaron.addEventListener("pointerleave", soltar);
  macaron.addEventListener("pointercancel", soltar);

  macaron.addEventListener("click", () => {
    if (!porPuntero) {
      // Teclado: hacemos la animación entera
      macaron.classList.add("pulsado");
      sonar(3400);
      setTimeout(soltar, 90);
    }
    porPuntero = false;
    siguiente();
  });

  // ---------- Colección ----------

  function pintarColeccion() {
    resumen.textContent = vistas.size === TOTAL
      ? "¡Completa! Toca una para verla en grande"
      : `${vistas.size} de ${TOTAL}. Sigue pulsando el macaron para desbloquear el resto`;
    rejilla.replaceChildren(...FOTOS.map((f, i) => {
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = i + 1;
      if (!vistas.has(i)) {
        const c = document.createElement("div");
        c.className = "casilla bloqueada";
        c.textContent = "?";
        c.append(num);
        return c;
      }
      const c = document.createElement("button");
      c.type = "button";
      c.className = "casilla";
      c.setAttribute("aria-label", f.texto);
      const img = document.createElement("img");
      img.src = ruta("mini", i);
      img.alt = "";
      img.loading = "lazy";
      c.append(img, num);
      c.addEventListener("click", () => {
        coleccion.close();
        mostrar(i);
        guardar();
      });
      return c;
    }));
  }

  $("abrir-coleccion").addEventListener("click", () => {
    pintarColeccion();
    coleccion.showModal();
  });
  coleccion.querySelector(".cerrar").addEventListener("click", () => coleccion.close());
  coleccion.addEventListener("click", (e) => { if (e.target === coleccion) coleccion.close(); });

  // ---------- Arranque ----------

  pintarSonido();
  pintarProgreso();
  if (estado.ultima !== undefined && vistas.has(estado.ultima)) {
    mostrar(estado.ultima);
    polaroid.classList.remove("entra");
  }
  precargarSiguiente();

  // Si viene del NFC del llavero (enlace con ?nfc), saluda y saca una foto nueva
  const params = new URLSearchParams(location.search);
  if (params.has("nfc")) {
    history.replaceState(null, "", location.pathname);
    avisar(vistas.size ? "¡Macaron detectado! Otra foto tonta 🐞" : "¡Hola, tontita! Pulsa el macaron 🐞");
    if (vistas.size) setTimeout(siguiente, 500);
  }
})();
