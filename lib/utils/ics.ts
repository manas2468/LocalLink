// ============================================================
// LocalLink — Calendar .ics Generator (lib/utils/ics.ts)
// ============================================================

export function generateIcsCalendarFile(params: {
  title: string;
  description: string;
  location: string;
  startTimeUtc: Date;
  endTimeUtc: Date;
}): string {
  const formatDate = (date: Date) => {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  const startStr = formatDate(params.startTimeUtc);
  const endStr = formatDate(params.endTimeUtc);
  const nowStr = formatDate(new Date());
  const uid = `uid_${Date.now()}_${Math.random().toString(36).substring(2, 9)}@locallink.in`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Snap Shopp//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStr}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:${params.title}`,
    `DESCRIPTION:${params.description}`,
    `LOCATION:${params.location}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder: Your booking starts in 30 minutes',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function generateGoogleCalendarUrl(params: {
  title: string;
  description: string;
  location: string;
  startTimeUtc: Date;
  endTimeUtc: Date;
}): string {
  const format = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const dates = `${format(params.startTimeUtc)}/${format(params.endTimeUtc)}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    params.title
  )}&dates=${dates}&details=${encodeURIComponent(params.description)}&location=${encodeURIComponent(
    params.location
  )}`;
}
