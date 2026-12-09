import axios from 'axios';

/**
 * Extrae el mensaje de error que envía el backend (`{ message }`).
 * Si no hay respuesta del servidor o no trae mensaje, devuelve `fallback`.
 */
export function getApiErrorMessage(error: unknown, fallback = 'Por favor, inténtelo de nuevo.'): string {
  if (axios.isAxiosError<{ message?: unknown }>(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}
