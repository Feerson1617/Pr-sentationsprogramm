// Use the system's time-zone rules, independently of the Mac's display zone.
// The current instant is never part of the presentation or its undo history.
const berlin = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});
export function berlinTime(now = Date.now()) {
  return berlin.format(now);
}
