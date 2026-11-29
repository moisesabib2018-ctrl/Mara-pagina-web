import { siteConfig } from "@/config/site";
import type { Availability } from "@/lib/scheduler";

const toMinutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/**
 * Disponibilidad REAL (reserva conectada a Google Calendar): el horario de atención de `siteConfig.hours`
 * (lun–vie 10:00–18:00) menos lo que la asesora ya tenga ocupado en su calendario. Cada consulta dura 45 min y los
 * inicios se separan 60 (el descanso de 15 es interno). La última consulta debe TERMINAR antes del cierre.
 */
export function liveAvailability(): Availability {
  const { booking, hours } = siteConfig;
  return {
    weekdays: [...hours.weekdays],
    firstHour: Math.ceil(toMinutes(hours.open) / 60),
    lastHour: Math.floor((toMinutes(hours.close) - booking.consultationMinutes) / 60),
    stepMinutes: booking.consultationMinutes + booking.breakMinutes,
    consultationMinutes: booking.consultationMinutes,
    minNoticeMinutes: booking.minNoticeMinutes,
    maxAdvanceMonths: booking.maxAdvanceMonths,
  };
}
