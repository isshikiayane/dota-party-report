import config from './config.js';

export function openDotaUrl(url) {
  if (!/^https:\/\/api\.opendota\.com\/api\/(?:players\/[1-9]\d*(?:\/matches)?|matches\/[1-9]\d*)$/.test(url)) throw new Error('请求地址不受支持。');
  return config.serviceBaseUrl + '/api/opendota' + url.slice('https://api.opendota.com/api'.length);
}

export function avatarUrl(url) {
  if (!/^https:\/\/avatars\.steamstatic\.com\/[a-zA-Z0-9_.-]+$/.test(url || '')) return '';
  return config.serviceBaseUrl + '/api/avatars/' + url.slice(url.lastIndexOf('/') + 1);
}
