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

export function parseDeepLink(value, origin, games) {
  try {
    const url = new URL(value), home = new URL(origin);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const code = (url.searchParams.get('room') || '').toUpperCase();
    if (!pattern.test(code) || url.searchParams.getAll('room').length !== 1) return null;
    if (url.origin === home.origin && url.pathname === '/invite.html') {
      const game = url.searchParams.get('game');
      return Object.hasOwn(games, game) && games[game] && url.searchParams.getAll('game').length === 1 ? {game, code} : null;
    }
    for (const [game, base] of Object.entries(games)) {
      if (!base) continue;
      const target = new URL(base);
      if (target.origin === url.origin && target.pathname === url.pathname) return {game, code};
    }
  } catch {}
  return null;
}
export function appInvitationUrl(origin, game, code, games) {
  if (!Object.hasOwn(games, game) || !games[game] || !pattern.test(code)) throw Error('Invitación inválida');
  const url = new URL('/invite.html', origin);
  if (url.protocol !== 'https:') throw Error('Invitación inválida');
  url.searchParams.set('game',game); url.searchParams.set('room',code);
  return url.href;
}
