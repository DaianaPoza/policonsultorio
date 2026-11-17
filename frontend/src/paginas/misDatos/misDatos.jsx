import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { obtenerMiFicha } from '../../servicios/pacientes.js';
import { formatearFecha } from '../../utilidades/fechas.js';
import './misDatos.css';

function MisDatos() {
  const [ficha, setFicha] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    obtenerMiFicha()
      .then(setFicha)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando tus datos…</p>;
  if (error) return <p className="mensaje-error">{error}</p>;

  const filas = [
    ['Nombre', ficha.usuario.nombre],
    ['Email', ficha.usuario.email],
    ['DNI', ficha.dni],
    ['Fecha de nacimiento', formatearFecha(ficha.fechaNacimiento)],
    ['Teléfono', ficha.telefono || '—'],
  ];

  return (
    <section className="mis-datos">
      <header className="encabezado-pagina">
        <div>
          <h1>Mis datos</h1>
          <p>Si algún dato es incorrecto, comunicate con recepción.</p>
        </div>
      </header>

      <div className="tarjeta">
        <dl className="mis-datos__lista">
          {filas.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="mis-datos__fila">
              <dt>{etiqueta}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="mis-datos__cuenta">
        ¿Querés cambiar tu contraseña? Andá a <Link to="/mi-cuenta">Mi cuenta</Link>.
      </p>
    </section>
  );
}

export default MisDatos;