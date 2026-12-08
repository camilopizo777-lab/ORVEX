import { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';
import type { NotificacionCentro } from '../components/common/NotificationCenter';

interface NotificationsResponse {
  notifications?: NotificacionCentro[];
  unread_count?: number;
  read_count?: number;
}

/** Carga y estado centralizado de notificaciones para cualquier rol autenticado. */
export function useNotificationsCenter(isAuthenticated: boolean) {
  const [notificaciones, setNotificaciones] = useState<NotificacionCentro[]>([]);
  const [unreadNotificaciones, setUnreadNotificaciones] = useState(0);
  const [readNotificaciones, setReadNotificaciones] = useState(0);
  const [notificacionesAbiertas, setNotificacionesAbiertas] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotificaciones([]);
      setUnreadNotificaciones(0);
      setReadNotificaciones(0);
      setNotificacionesAbiertas(false);
      return;
    }
    let cancelado = false;
    apiFetch('/api/notifications', { headers: { Accept: 'application/json' } })
      .then(async (response) => (response.ok ? ((await response.json()) as NotificationsResponse) : null))
      .then((data) => {
        if (cancelado || !data) return;
        setNotificaciones(data.notifications ?? []);
        setUnreadNotificaciones(Number(data.unread_count ?? 0));
        setReadNotificaciones(Number(data.read_count ?? 0));
      })
      .catch((error) => console.error('Error cargando notificaciones:', error));
    return () => {
      cancelado = true;
    };
  }, [isAuthenticated]);

  return {
    notificaciones,
    unreadNotificaciones,
    readNotificaciones,
    notificacionesAbiertas,
    setNotificaciones,
    setUnreadNotificaciones,
    setReadNotificaciones,
    setNotificacionesAbiertas,
  };
}
