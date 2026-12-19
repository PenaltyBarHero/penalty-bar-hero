// Shared pure rules; rewards must be validated and persisted by the server.
export function challengeDay(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', hourCycle:'h23'
  }).formatToParts(now).map(p => [p.type,p.value]));
  const date = new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
  if (+parts.hour < 13) date.setUTCDate(date.getUTCDate()-1);
  return { id: date.toISOString().slice(0,10), gemsPerWin: date.getUTCDay()===4 ? 2 : 1 };
}
export function comparePlayer(guess, answer) {
  return Object.fromEntries(['nationality','position','club','league'].map(key =>
    [key, guess[key] != null && guess[key] === answer[key]]));
}
export function compareClub(guess, answer) {
  return Object.fromEntries(['country','league','club'].map(key =>
    [key, guess[key] != null && guess[key] === answer[key]]));
}
