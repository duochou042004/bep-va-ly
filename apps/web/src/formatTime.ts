export const formatTime = (iso: string, _timeZone: string) =>
  new Intl.DateTimeFormat("vi-VN", { timeZone: "UTC", timeStyle: "medium", hourCycle: "h23" }).format(new Date(iso));
