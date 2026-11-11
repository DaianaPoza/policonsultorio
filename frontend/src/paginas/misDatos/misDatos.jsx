import { useEffect, useState } from 'react';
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
  if (error) return <p className="mis-datos__error">{error}</p>;

  return (
    <section className="mis-datos">
      <h2>Mis datos</h2>
      <dl>
        <dt>Nombre</dt>
        <dd>{ficha.usuario.nombre}</dd>
        <dt>Email</dt>
        <dd>{ficha.usuario.email}</dd>
        <dt>DNI</dt>
        <dd>{ficha.dni}</dd>
        <dt>Fecha de nacimiento</dt>
        <dd>{formatearFecha(ficha.fechaNacimiento)}</dd>
        <dt>Teléfono</dt>
        <dd>{ficha.telefono || '—'}</dd>
      </dl>
      <p className="mis-datos__nota">
        Si algún dato es incorrecto, comunicate con recepción.
      </p>
    </section>
  );
}

export default MisDatos;