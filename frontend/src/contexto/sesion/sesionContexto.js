import { createContext, useContext } from 'react';

// La "cartelera" compartida
export const SesionContexto = createContext(null);

// Atajo para leerla desde cualquier componente
export function useSesion() {
  const contexto = useContext(SesionContexto);
  if (!contexto) {
    throw new Error('useSesion debe usarse dentro de <ProveedorSesion>');
  }
  return contexto;
}