import { useEffect, useState } from 'react';
import { listarPacientes } from '../../servicios/pacientes.js';
import { formatearFecha } from '../../utilidades/fechas.js';
import './pacientes.css';

function Pacientes() {
  const [pacientes, setPacientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    listarPacientes()
      .then(setPacientes)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando pacientes…</p>;
  if (error) return <p className="pacientes__error">{error}</p>;

  return (
    <section>
      <h2>Pacientes ({pacientes.length})</h2>
      <div className="pacientes__tabla-contenedor">
        <table className="pacientes__tabla">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>DNI</th>
              <th>Nacimiento</th>
              <th>Email</th>
              <th>Teléfono</th>
            </tr>
          </thead>
          <tbody>
            {pacientes.map((p) => (
              <tr key={p.id}>
                <td>{p.usuario.nombre}</td>
                <td>{p.dni}</td>
                <td>{formatearFecha(p.fechaNacimiento)}</td>
                <td>{p.usuario.email}</td>
                <td>{p.telefono || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default Pacientes;