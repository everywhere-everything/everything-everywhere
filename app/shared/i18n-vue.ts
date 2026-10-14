// Vue's side of app/shared/i18n.ts: the page's root provides the family's language, any component below asks for `t`.
import { inject, provide } from 'vue';
import { DEFAULT_LANGUAGE, translate, type Language, type MessageKey, type Params } from './i18n.ts';

type Translate = (key: MessageKey, params?: Params) => string;
const KEY = Symbol('machine-room-translate');

// `language` is read on every call, so templates update when the family changes the setting.
export function provideTranslate(language: () => Language | undefined): Translate {
  const t: Translate = (key, params) => translate(language() ?? DEFAULT_LANGUAGE, key, params);
  provide(KEY, t);
  return t;
}

export const useTranslate = (): Translate => inject<Translate>(KEY, (key, params) => translate(DEFAULT_LANGUAGE, key, params));
