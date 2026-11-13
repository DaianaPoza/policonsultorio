import { useEffect, useState } from 'react';

// Hook propio: ejecuta una función que trae datos y devuelve { datos, cargando, error }.
// Evita repetir el mismo useState + useEffect en cada página.
// IMPORTANTE: la función tiene que ser estable (definida fuera del componente).
export function useDatos(funcionCarga) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: '' });

  useEffect(() => {
    let vigente = true;
    funcionCarga()
      .then((datos) => vigente && setEstado({ datos, cargando: false, error: '' }))
      .catch((err) => vigente && setEstado({ datos: null, cargando: false, error: err.message }));
    return () => {
      vigente = false;
    };
  }, [funcionCarga]);

  return estado;
}