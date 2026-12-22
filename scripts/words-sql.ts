import { WORDS_DE } from '../src/games/decodo/words.de.ts'
import { ditoCards } from '../src/games/dito/categories.de.ts'
import { CATEGORIES_DE } from '../src/games/imposter/words.de.ts'
import { ALL_WORDS_DE } from '../src/games/just-one/words.de.ts'
import { DRAW_WORDS_DE } from '../src/games/mal-imposter/words.de.ts'
import { SENTENCES_DE } from '../src/games/walter/sentences.de.ts'
import { QUESTIONS_DE as FLUNKER_QUESTIONS_DE } from '../src/games/flunker/questions.de.ts'
import { QUESTIONS_DE } from '../src/games/pi-mal-duume/questions.de.ts'
import { PAIRS_DE } from '../src/games/wavelength/pairs.de.ts'

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`

/** SQL that makes the Just One word pool in the database match words.de.ts. */
export function justOneWordsSql(): string {
  const rows = ALL_WORDS_DE.map((w) => `  (${quote(w)})`).join(',\n')
  return [
    '-- Generated from src/games/just-one/words.de.ts by `npm run words`. Do not edit.',
    'delete from private.just_one_words;',
    'insert into private.just_one_words (word) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the Imposter word grids. */
export function imposterWordsSql(): string {
  const rows = Object.entries(CATEGORIES_DE)
    .map(([name, words]) => `  (${quote(name)}, array[${words.map(quote).join(', ')}])`)
    .join(',\n')
  return [
    '-- Generated from src/games/imposter/words.de.ts by `npm run words`. Do not edit.',
    'delete from private.imposter_categories;',
    'insert into private.imposter_categories (name, words) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the Wavelength scales. */
export function wavelengthPairsSql(): string {
  const rows = PAIRS_DE.map(([l, r]) => `  (${quote(l)}, ${quote(r)})`).join(',\n')
  return [
    '-- Generated from src/games/wavelength/pairs.de.ts by `npm run words`. Do not edit.',
    'delete from private.wavelength_pairs;',
    'insert into private.wavelength_pairs (left_label, right_label) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the sentences of "Der wahre Walter". */
export function walterSentencesSql(): string {
  const rows = SENTENCES_DE.map((text) => `  (${quote(text)})`).join(',\n')
  return [
    '-- Generated from src/games/walter/sentences.de.ts by `npm run words`. Do not edit.',
    'delete from private.walter_sentences;',
    'insert into private.walter_sentences (sentence) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the category cards of "Dito!". */
export function ditoCardsSql(): string {
  const rows = ditoCards()
    .map(([a, b]) => `  (${quote(a)}, ${quote(b)})`)
    .join(',\n')
  return [
    '-- Generated from src/games/dito/categories.de.ts by `npm run words`. Do not edit.',
    'delete from private.dito_cards;',
    'insert into private.dito_cards (category_a, category_b) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the keywords of "Decodo". */
export function decodoWordsSql(): string {
  const rows = WORDS_DE.map((w) => `  (${quote(w)})`).join(',\n')
  return [
    '-- Generated from src/games/decodo/words.de.ts by `npm run words`. Do not edit.',
    'delete from private.decodo_words;',
    'insert into private.decodo_words (word) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the questions of "Pi mal Duume". */
export function pimalQuestionsSql(): string {
  const rows = QUESTIONS_DE.map(([id, question, unit, answer, article, note]) => {
    const source = `https://de.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(' ', '_'))}`
    return `  (${id}, ${quote(question)}, ${quote(unit)}, ${answer}, ${note ? quote(note) : 'null'}, ${quote(source)})`
  }).join(',\n')
  return [
    '-- Generated from src/games/pi-mal-duume/questions.de.ts by `npm run words`. Do not edit.',
    'delete from private.pimal_questions;',
    'insert into private.pimal_questions (id, question, unit, answer, note, source) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the questions of "Flunker". */
export function flunkerQuestionsSql(): string {
  const rows = FLUNKER_QUESTIONS_DE.map(([id, question, answer, variants, decoys, fact, article]) => {
    const source = `https://de.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(' ', '_'))}`
    const list = (items: readonly string[]) => `array[${items.map(quote).join(', ')}]::text[]`
    return `  (${id}, ${quote(question)}, ${quote(answer)}, ${list(variants)}, ${list(decoys)}, ${quote(fact)}, ${quote(source)})`
  }).join(',\n')
  return [
    '-- Generated from src/games/flunker/questions.de.ts by `npm run words`. Do not edit.',
    'delete from private.flunker_questions;',
    'insert into private.flunker_questions (id, question, answer, variants, decoys, fact, source) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** The same for the secret words of "Mal-Imposter". */
export function malImposterWordsSql(): string {
  const rows = Object.entries(DRAW_WORDS_DE)
    .flatMap(([category, words]) => words.map((w) => `  (${quote(w)}, ${quote(category)})`))
    .join(',\n')
  return [
    '-- Generated from src/games/mal-imposter/words.de.ts by `npm run words`. Do not edit.',
    'delete from private.mal_imposter_words;',
    'insert into private.mal_imposter_words (word, category) values',
    `${rows};`,
    '',
  ].join('\n')
}

/** Migration name suffix -> SQL */
export const WORD_MIGRATIONS = {
  mal_imposter_wordlist: malImposterWordsSql,
  just_one_words: justOneWordsSql,
  imposter_words: imposterWordsSql,
  wavelength_pairs: wavelengthPairsSql,
  walter_sentences: walterSentencesSql,
  dito_cards: ditoCardsSql,
  decodo_words: decodoWordsSql,
  pimal_questions: pimalQuestionsSql,
  flunker_questions: flunkerQuestionsSql,
}
