import { useEffect, useState } from 'react';
import { pedirApi } from '../../servicios/api.js';
import './estadoApi.css';

function EstadoApi() {
  const [estado, setEstado] = useState('cargando'); // cargando | ok | error
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    pedirApi('/salud')
      .then((datos) => {
        setEstado('ok');
        setMensaje(datos.mensaje);
      })
      .catch((error) => {
        setEstado('error');
        setMensaje(error.message);
      });
  }, []);

  return (
    <div className={`estado-api estado-api--${estado}`}>
      {estado === 'cargando' ? 'Consultando la API…' : mensaje}
    </div>
  );
}

export default EstadoApi;