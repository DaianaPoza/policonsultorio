import { useState } from 'react';
import { crearPaciente } from '../../servicios/pacientes.js';
import './nuevoPaciente.css';

const valoresIniciales = {
  nombre: '',
  email: '',
  dni: '',
  fechaNacimiento: '',
  telefono: '',
  claveTemporal: '',
};

// Un campo del formulario con su etiqueta y su mensaje de error
function Campo({ etiqueta, nombre, tipo = 'text', valor, error, onChange }) {
  return (
    <label className="campo">
      {etiqueta}
      <input
        type={tipo}
        name={nombre}
        value={valor}
        onChange={onChange}
        autoComplete="off"
        aria-invalid={Boolean(error)}
      />
      {error && <span className="campo__error">{error}</span>}
    </label>
  );
}

function NuevoPaciente() {
  const [valores, setValores] = useState(valoresIniciales);
  const [erroresCampo, setErroresCampo] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [creado, setCreado] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // Un solo manejador para todos los campos, gracias al atributo "name"
  function manejarCambio(evento) {
    setValores({ ...valores, [evento.target.name]: evento.target.value });
  }

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setErroresCampo({});
    setErrorGeneral('');
    setCreado(null);
    setEnviando(true);

    const datos = { ...valores };
    if (!datos.telefono) delete datos.telefono; // es opcional

    try {
      const paciente = await crearPaciente(datos);
      setCreado(paciente);
      setValores(valoresIniciales);
    } catch (error) {
      if (error.estado === 400 && error.detalles) {
        // Convertimos la lista del servidor en { campo: mensaje }
        const porCampo = {};
        for (const detalle of error.detalles) porCampo[detalle.campo] = detalle.mensaje;
        setErroresCampo(porCampo);
      } else {
        setErrorGeneral(error.message); // 403, 409, sin conexión...
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="nuevo-paciente">
      <h2>Nuevo paciente</h2>

      {creado && (
        <p className="nuevo-paciente__exito" role="status">
          Paciente creado: <strong>{creado.usuario.nombre}</strong> (DNI {creado.dni}).
          Comunicale su email y su contraseña temporal.
        </p>
      )}
      {errorGeneral && <p className="nuevo-paciente__error" role="alert">{errorGeneral}</p>}

      {/* noValidate: desactivamos la validación del navegador para ver la del SERVIDOR */}
      <form className="nuevo-paciente__formulario" onSubmit={manejarEnvio} noValidate>
        <Campo etiqueta="Nombre y apellido" nombre="nombre" valor={valores.nombre} error={erroresCampo.nombre} onChange={manejarCambio} />
        <Campo etiqueta="Email" nombre="email" tipo="email" valor={valores.email} error={erroresCampo.email} onChange={manejarCambio} />
        <Campo etiqueta="DNI (solo números)" nombre="dni" valor={valores.dni} error={erroresCampo.dni} onChange={manejarCambio} />
        <Campo etiqueta="Fecha de nacimiento" nombre="fechaNacimiento" tipo="date" valor={valores.fechaNacimiento} error={erroresCampo.fechaNacimiento} onChange={manejarCambio} />
        <Campo etiqueta="Teléfono (opcional)" nombre="telefono" valor={valores.telefono} error={erroresCampo.telefono} onChange={manejarCambio} />
        <Campo etiqueta="Contraseña temporal (mínimo 8 caracteres)" nombre="claveTemporal" valor={valores.claveTemporal} error={erroresCampo.claveTemporal} onChange={manejarCambio} />

        <button type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Crear paciente'}
        </button>
      </form>
    </section>
  );
}

export default NuevoPaciente;