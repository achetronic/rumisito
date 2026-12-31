const NAME_KEY = 'rumisito_player_name';
const AVATAR_KEY = 'rumisito_player_avatar';

export const DEFAULT_AVATAR = '👶🏻';
const TOKEN_KEY = 'rumisito_player_token';

function storage() {
  return typeof sessionStorage === 'undefined' ? null : sessionStorage;
}

function local() {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export function playerToken() {
  const store = storage();
  if (!store) return crypto.randomUUID();
  const existing = store.getItem(TOKEN_KEY);
  if (existing) return existing;
  const token = crypto.randomUUID();
  store.setItem(TOKEN_KEY, token);
  return token;
}

export function storedName() {
  return local()?.getItem(NAME_KEY) ?? '';
}

export function saveName(name) {
  local()?.setItem(NAME_KEY, name);
}

export function storedAvatar() {
  return local()?.getItem(AVATAR_KEY) || DEFAULT_AVATAR;
}

export function saveAvatar(avatar) {
  local()?.setItem(AVATAR_KEY, avatar);
}
