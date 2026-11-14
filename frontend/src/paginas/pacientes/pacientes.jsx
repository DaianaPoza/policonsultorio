import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listarPacientes } from '../../servicios/pacientes.js';
import { formatearFecha } from '../../utilidades/fechas.js';
import './pacientes.css';

// Quita tildes y pasa a minúsculas: "Martínez" y "martinez" coinciden
const normalizar = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function Pacientes() {
  const [pacientes, setPacientes] = useState([]);
  const [busqueda, setBusqueda] = useState('');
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

  const termino = normalizar(busqueda.trim());
  const filtrados = termino
    ? pacientes.filter((p) => normalizar(p.usuario.nombre).includes(termino) || p.dni.includes(termino))
    : pacientes;

  return (
    <section>
      <div className="pacientes__encabezado">
        <h2>Pacientes ({pacientes.length})</h2>
        <Link to="/pacientes/nuevo">+ Nuevo paciente</Link>
      </div>

      <input
        type="search"
        className="pacientes__buscador"
        placeholder="Buscar por nombre o DNI"
        aria-label="Buscar por nombre o DNI"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />

      {filtrados.length === 0 ? (
        <p>No hay pacientes que coincidan con “{busqueda}”.</p>
      ) : (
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
              {filtrados.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/pacientes/${p.id}`}>{p.usuario.nombre}</Link>
                  </td>
                  <td>{p.dni}</td>
                  <td>{formatearFecha(p.fechaNacimiento)}</td>
                  <td>{p.usuario.email}</td>
                  <td>{p.telefono || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default Pacientes;