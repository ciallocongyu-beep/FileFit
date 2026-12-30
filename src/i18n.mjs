import en from './lang/en.json' with { type: 'json' }
import cn from './lang/zh-CN.json' with { type: 'json' }
import tw from './lang/zh-TW.json' with { type: 'json' }
import ja from './lang/ja.json' with { type: 'json' }
import ko from './lang/ko.json' with { type: 'json' }
export const translations = { en, 'zh-CN': cn, 'zh-TW': tw, ja, ko }
export function chooseLanguage(tag) {
  let value = tag.toLowerCase()
  if (value.startsWith('zh')) return /hant|tw|hk|mo/.test(value) ? 'zh-TW' : 'zh-CN'
  return ['ja', 'ko'].find((id) => value.startsWith(id)) || 'en'
}
export let lang = chooseLanguage(navigator.language)
try {
  const saved = localStorage.getItem('filefit-language')
  if (Object.hasOwn(translations, saved)) lang = saved
} catch {}
const preferred = new URLSearchParams(location.search).get('lang')
if (Object.hasOwn(translations, preferred)) lang = preferred
export function change(value) {
  if (!Object.hasOwn(translations, value)) return
  lang = value
  try {
    localStorage.setItem('filefit-language', lang)
  } catch {}
}
export const t = (k) =>
  Object.hasOwn(translations[lang], k) ? translations[lang][k] : translations[lang].error
