import english from './en.json' with { type: 'json' };
import heroes from '../../src/generated/od_heroes.json' with { type: 'json' };
import chineseHeroes from '../../src/generated/official_hero_names.json' with { type: 'json' };

const heroNames = Object.fromEntries(Object.values(heroes).map(hero => [chineseHeroes[hero.name.replace('npc_dota_hero_', '')], hero.localized_name]));
const patterns = [
  [/^(\d+) 场$/, (_, n) => `${n} ${n === '1' ? 'match' : 'matches'}`],
  [/^已读取 (\d+) 位好友。$/, (_, n) => `Loaded ${n} friends.`],
  [/^正在读取第 (\d+) \/ (\d+) 个账号…$/, (_, n, total) => `Loading account ${n} / ${total}…`],
  [/^正在分析 (\d+) \/ (\d+) 场…$/, (_, n, total) => `Analyzing match ${n} / ${total}…`],
  [/^有 (\d+) 场详情未读取，结果仅基于成功读取的记录。$/, (_, n) => `${n} match details could not be loaded. Results use successfully loaded records only.`],
  [/^(\d+) 胜 \/ (\d+) 负$/, (_, wins, losses) => `${wins} ${wins === '1' ? 'win' : 'wins'} / ${losses} ${losses === '1' ? 'loss' : 'losses'}`],
  [/^(赢局|败局) (\d+) 场(?: · 有效 (\d+) 场)?$/, (_, type, total, valid) => `${type === '赢局' ? 'Wins' : 'Losses'}: ${total}${valid === undefined ? '' : ` · Valid: ${valid}`}`],
  [/^找到 (\d+) 场 · 已算 (\d+) 场 · 失败 (\d+) 场 · 数据不全 (\d+) 场$/, (_, total, analyzed, failed, incomplete) => `Found ${total} · Analyzed ${analyzed} · Failed ${failed} · Incomplete ${incomplete}`],
  [/^只打了（(\d+) 场）$/, (_, n) => `Only ${n} ${n === '1' ? 'match' : 'matches'}`],
  [/^赢局发挥：(.*?) · 输局发挥：(.*)$/, (_, wins, losses) => `Win consistency: ${translate(wins, 'en')} · Loss consistency: ${translate(losses, 'en')}`],
  [/^无法识别账号：(.*)$/, (_, value) => `Unrecognized account: ${value}`],
  [/^OpenDota 请求失败（HTTP (\d+)），请稍后重试。$/, (_, code) => `OpenDota request failed (HTTP ${code}). Please try again later.`],
  [/^(.+) \/ 局$/, (_, duration) => `${duration} / match`],
];

export function translate(value, language) {
  if (language !== 'en' || typeof value !== 'string') return value;
  const key = value.trim();
  if (Object.hasOwn(english, key)) return value.replace(key, () => english[key]);
  for (const [pattern, replace] of patterns) if (pattern.test(value)) return value.replace(pattern, replace);
  return value;
}
export function translateHero(name, language) {
  return language === 'en' ? heroNames[name] || translate(name, language)?.replace(/^英雄 #/, 'Hero #') : name;
}
export function translateMessage(message, language) {
  const result = translate(message, language);
  // shortcut: 服务端未知错误仅展示通用英文提示，服务端返回稳定错误码后可逐项本地化。
  return language === 'en' && /\p{Script=Han}/u.test(result) ? 'Unable to load public data. Please check the accounts and try again.' : result;
}
