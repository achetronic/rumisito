const DICTS = {
  en: {
    'app.tagline': 'Tile rummy for 2-4 players. No accounts, no ads.',
    'lobby.name': 'Your name',
    'lobby.room': 'Room code',
    'lobby.timer': 'Turn timer in seconds (60, 0 off)',
    'lobby.create': 'Create room',
    'lobby.join': 'Join room',
    'lobby.offline': 'Play here',
    'lobby.start': 'Start game',
    'game.yourTurn': 'Your turn',
    'game.turnOf': "{name}'s turn",
    'game.wins': '{name} wins',
    'game.pool': 'Pool: {n}',
    'game.meldDone': 'Meld done',
    'game.meldNeeded': 'Meld needed: 30',
    'game.room': 'Room: {code}',
    'game.newSet': 'New set',
    'game.backToRack': 'Back to rack',
    'game.auto': 'Auto',
    'game.draw': 'Draw',
    'game.send': 'Send',
    'game.again': 'New game',
    'game.ready': 'Ready',
    'game.curtain': 'Pass the device to {name}',
    'game.clock': '{n}s',
    'msg.ended': '{name} emptied the rack. Scores: {scores}',
    'msg.tableTilesStay': 'Tiles already on the table cannot go back to the rack.',
    'msg.cannotArrange': 'Those tiles cannot be arranged into valid sets.',
    'conn.creating': 'Creating room',
    'conn.connecting': 'Connecting',
    'conn.roomReady': 'Room ready',
    'conn.connected': 'Connected',
    'conn.relayed': 'Relayed',
    'conn.relayConnecting': 'Connecting through relay',
    'conn.playerJoined': 'Player joined',
    'conn.local': 'Local game',
    'conn.roomExists': 'Room {room} already exists.',
    'conn.roomNotFound': 'Room {room} not found.',
    'conn.negotiation': 'The connection could not be negotiated.',
    'conn.signaling': 'Signaling error: {code}',
    'conn.closedByHost': 'The host closed the connection.',
    'conn.peerMissing': 'The signaling library did not load.',
    'conn.relayFailed': 'The relay did not answer.',
    'conn.relayTimeout': 'The relay did not answer.',
    'conn.relayLib': 'The relay library did not load.',
    'conn.relayPrep': 'The relay could not be prepared.',
    'reject.not-started': 'The game has not started.',
    'reject.not-your-turn': 'It is not your turn.',
    'reject.empty-move': 'Play something or draw a tile.',
    'reject.bad-set': 'A set on the table is not valid.',
    'reject.duplicate-tile': 'A tile appears twice.',
    'reject.tile-not-available': 'That tile is not available.',
    'reject.table-tile-removed': 'Tiles on the table must stay on the table.',
    'reject.no-rack-tile': 'Play at least one tile from your rack.',
    'reject.meld-first': 'You cannot touch the table before your first meld.',
    'reject.meld-too-small': 'The first meld must add up to at least 30 points.',
  },
  es: {
    'app.tagline': 'Rummy de fichas para 2-4 jugadores. Sin cuentas, sin anuncios.',
    'lobby.name': 'Tu nombre',
    'lobby.room': 'Código de sala',
    'lobby.timer': 'Reloj de turno en segundos (60, 0 desactivado)',
    'lobby.create': 'Crear sala',
    'lobby.join': 'Unirse',
    'lobby.offline': 'Jugar aquí',
    'lobby.start': 'Empezar partida',
    'game.yourTurn': 'Tu turno',
    'game.turnOf': 'Turno de {name}',
    'game.wins': 'Gana {name}',
    'game.pool': 'Pozo: {n}',
    'game.meldDone': 'Bajada hecha',
    'game.meldNeeded': 'Falta bajada: 30',
    'game.room': 'Sala: {code}',
    'game.newSet': 'Nueva serie',
    'game.backToRack': 'Al atril',
    'game.auto': 'Auto',
    'game.draw': 'Robar',
    'game.send': 'Enviar',
    'game.again': 'Nueva partida',
    'game.ready': 'Listo',
    'game.curtain': 'Pasa el dispositivo a {name}',
    'game.clock': '{n}s',
    'msg.ended': '{name} vació el atril. Puntos: {scores}',
    'msg.tableTilesStay': 'Las fichas de la mesa no pueden volver al atril.',
    'msg.cannotArrange': 'Esas fichas no se pueden colocar en sets válidos.',
    'conn.creating': 'Creando sala',
    'conn.connecting': 'Conectando',
    'conn.roomReady': 'Sala lista',
    'conn.connected': 'Conectado',
    'conn.relayed': 'Por relay',
    'conn.relayConnecting': 'Conectando por relay',
    'conn.playerJoined': 'Jugador dentro',
    'conn.local': 'Partida local',
    'conn.roomExists': 'La sala {room} ya existe.',
    'conn.roomNotFound': 'No existe la sala {room}.',
    'conn.negotiation': 'No se pudo negociar la conexión.',
    'conn.signaling': 'Error de señalización: {code}',
    'conn.closedByHost': 'El anfitrión cerró la conexión.',
    'conn.peerMissing': 'No cargó la librería de señalización.',
    'conn.relayFailed': 'El relay no respondió.',
    'conn.relayTimeout': 'El relay no respondió.',
    'conn.relayLib': 'No cargó la librería del relay.',
    'conn.relayPrep': 'No se pudo preparar el relay.',
    'reject.not-started': 'La partida no ha empezado.',
    'reject.not-your-turn': 'No es tu turno.',
    'reject.empty-move': 'Juega algo o roba una ficha.',
    'reject.bad-set': 'Algún set de la mesa no es válido.',
    'reject.duplicate-tile': 'Una ficha aparece dos veces.',
    'reject.tile-not-available': 'Esa ficha no está disponible.',
    'reject.table-tile-removed': 'Las fichas de la mesa tienen que quedarse en la mesa.',
    'reject.no-rack-tile': 'Juega al menos una ficha de tu atril.',
    'reject.meld-first': 'No puedes tocar la mesa antes de tu primera bajada.',
    'reject.meld-too-small': 'La primera bajada tiene que sumar al menos 30 puntos.',
  },
};

let lang = 'en';

export function detectLang() {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('rumisito_lang') : null;
  if (stored && DICTS[stored]) return stored;
  const nav = typeof navigator !== 'undefined' ? navigator.language || '' : '';
  return nav.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function setLang(next) {
  lang = DICTS[next] ? next : 'en';
  if (typeof localStorage !== 'undefined') localStorage.setItem('rumisito_lang', lang);
  return lang;
}

export function getLang() {
  return lang;
}

export function t(key, vars = {}) {
  const raw = DICTS[lang]?.[key] ?? DICTS.en[key] ?? key;
  return String(raw).replace(/\{(\w+)\}/g, (_, name) => (vars[name] ?? `{${name}}`));
}
