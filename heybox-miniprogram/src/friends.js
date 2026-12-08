import account from './generated/account.js';

export function toSteamId(value) {
  return String(BigInt(account.toAccountId(value)) + 76561197960265728n);
}

export async function readUserFriends(getInfo, request, endpoint, owner = '') {
  if (!endpoint) throw new Error('好友读取服务尚未启用，暂时可手动输入账号。');
  if (!owner) {
    let info;
    try { info = await getInfo(); }
    catch (cause) {
      if (['USER_GESTURE_REQUIRED', 'AUTHORIZATION_REQUIRED', 'UNAUTHORIZED', 'AUTHORIZATION_CANCELLED'].includes(cause?.code)) throw cause;
      throw Object.assign(new Error('小黑盒绑定账号暂时无法读取。可重试，或填写自己的 Steam 账号后读取好友。'), { code: 'HEYBOX_ACCOUNT_READ_FAILED', cause });
    }
    if (!info.isHeyboxAppLoggedIn) throw Object.assign(new Error('请登录小黑盒，登录后自动读取 Steam 好友。'), { code: 'HEYBOX_APP_LOGIN_REQUIRED' });
    owner = info.userInfo?.steam_id;
    if (!owner) throw Object.assign(new Error('未能读取绑定的 Steam 账号，请检查小黑盒的 Steam 绑定，或填写自己的账号。'), { code: 'HEYBOX_ACCOUNT_READ_FAILED' });
  }
  return readFriends(request, endpoint, owner);
}

export async function readFriends(request, endpoint, owner) {
  if (!endpoint) throw new Error('好友读取服务尚未启用，暂时可手动输入账号。');
  const steamId = toSteamId(owner);
  const response = await request({ url: endpoint, method: 'GET', params: { steamId }, timeout: 30000 });
  if (response.status !== 200) throw new Error(response.data?.message || '好友列表暂时无法读取，请稍后重试。');
  const data = response.data;
  if (data?.ownerSteamId !== steamId || !Array.isArray(data.friends) || data.friends.length > 2000) throw new Error('好友列表格式异常，请稍后重试。');
  const seen = new Set([steamId]);
  const friends = data.friends.map(person => {
    if (typeof person?.steamId !== 'string' || toSteamId(person.steamId) !== person.steamId || typeof person.name !== 'string') throw new Error('好友资料格式异常。');
    return { steamId: person.steamId, name: person.name.slice(0, 100), avatar: typeof person.avatar === 'string' ? person.avatar : '' };
  }).filter(person => { if (seen.has(person.steamId)) return false; seen.add(person.steamId); return true; });
  return { owner: steamId, friends };
}
