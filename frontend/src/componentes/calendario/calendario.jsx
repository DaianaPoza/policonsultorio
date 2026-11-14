import { useState } from 'react';
import './calendario.css';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_CORTOS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

// Trabajamos con fechas "AAAA-MM-DD" en UTC para que la zona horaria no corra los días
const desdeTexto = (texto) => new Date(`${texto}T00:00:00Z`);
const aTexto = (anio, mes, dia) => `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
const numeroDeMes = (anio, mes) => anio * 12 + mes; // para comparar meses fácilmente

// Calendario mensual. Solo se pueden tocar las fechas de "fechasHabilitadas"
// (los días en que atiende el profesional, dentro del límite de anticipación).
// No sabe nada de turnos: recibe las fechas y avisa cuál se eligió.
function Calendario({ fechasHabilitadas, seleccionada, onElegir }) {
  const primera = fechasHabilitadas[0];
  const ultima = fechasHabilitadas[fechasHabilitadas.length - 1];

  const [vista, setVista] = useState(() => {
    const base = desdeTexto(seleccionada || primera || new Date().toISOString().slice(0, 10));
    return { anio: base.getUTCFullYear(), mes: base.getUTCMonth() };
  });

  if (fechasHabilitadas.length === 0) {
    return <p className="calendario__vacio">No hay días disponibles para elegir.</p>;
  }

  const habilitadas = new Set(fechasHabilitadas);
  const { anio, mes } = vista;

  // Límites de navegación: del mes de la primera fecha al mes de la última
  const minimo = numeroDeMes(desdeTexto(primera).getUTCFullYear(), desdeTexto(primera).getUTCMonth());
  const maximo = numeroDeMes(desdeTexto(ultima).getUTCFullYear(), desdeTexto(ultima).getUTCMonth());
  const actual = numeroDeMes(anio, mes);

  function cambiarMes(salto) {
    const fecha = new Date(Date.UTC(anio, mes + salto, 1));
    setVista({ anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() });
  }

  // Armamos las celdas: huecos vacíos hasta el primer día (semana empieza en lunes) y luego los días
  const diasEnElMes = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const huecosIniciales = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7;
  const celdas = [
    ...Array.from({ length: huecosIniciales }, () => null),
    ...Array.from({ length: diasEnElMes }, (_, i) => i + 1),
  ];

  return (
    <div className="calendario">
      <div className="calendario__cabecera">
        <button type="button" className="calendario__flecha" aria-label="Mes anterior" disabled={actual <= minimo} onClick={() => cambiarMes(-1)}>
          ‹
        </button>
        <span className="calendario__mes" aria-live="polite">
          {MESES[mes]} {anio}
        </span>
        <button type="button" className="calendario__flecha" aria-label="Mes siguiente" disabled={actual >= maximo} onClick={() => cambiarMes(1)}>
          ›
        </button>
      </div>

      <div className="calendario__grilla">
        {DIAS_CORTOS.map((d) => (
          <span key={d} className="calendario__dia-semana" aria-hidden="true">{d}</span>
        ))}

        {celdas.map((dia, indice) => {
          if (dia === null) return <span key={`hueco-${indice}`} />;
          const texto = aTexto(anio, mes, dia);
          const habilitada = habilitadas.has(texto);
          const elegida = texto === seleccionada;
          const nombreDia = DIAS_LARGOS[(new Date(Date.UTC(anio, mes, dia)).getUTCDay() + 6) % 7];
          return (
            <button
              key={texto}
              type="button"
              className={`calendario__dia ${habilitada ? 'calendario__dia--habilitado' : ''} ${elegida ? 'calendario__dia--elegido' : ''}`}
              disabled={!habilitada}
              aria-pressed={elegida}
              aria-label={`${nombreDia} ${dia} de ${MESES[mes]}${habilitada ? '' : ', sin atención'}`}
              onClick={() => onElegir(texto)}
            >
              {dia}
            </button>
          );
        })}
      </div>

      <p className="calendario__leyenda">
        <span className="calendario__muestra calendario__muestra--habilitado" /> Atiende
        <span className="calendario__muestra" /> No atiende
      </p>
    </div>
  );
}

export default Calendario;