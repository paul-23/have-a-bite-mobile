const pattern = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
export function invitationUrl(base, code) {
  const url = new URL(base);
  if (url.protocol !== 'https:' || !pattern.test(code)) throw Error('Invitación inválida');
  url.search = ''; url.hash = ''; url.searchParams.set('room', code);
  return url.href;
}
export function roomCodeFromUrl(value, base) {
  const text = String(value).trim();
  if (pattern.test(text.toUpperCase())) return text.toUpperCase();
  try { const url = new URL(text), code = (url.searchParams.get('room') || '').toUpperCase(); return url.origin === new URL(base).origin && pattern.test(code) ? code : null; } catch { return null; }
}

export function isBackSwipe(start,end,width){
 const dx=end.x-start.x,dy=Math.abs(end.y-start.y),duration=end.time-start.time;
 return start.x>=0&&start.x<=24&&dx>=Math.max(85,width*.22)&&dy<=dx*.45&&duration>=0&&duration<=650;
}
