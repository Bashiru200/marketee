import { cuisines } from './cuisines'

const synonyms = [
  ['jollof', 'jolof'], ['injera', 'enjera'], ['fufu', 'foofoo', 'fufuo'],
  ['braids', 'braiding', 'braider'], ['barber', 'barbershop'],
  ['catering', 'caterer'], ['groceries', 'grocery', 'supermarket'],
  ['takeout', 'takeaway'], ['cafe', 'café'],
]

function variants(word: string) {
  const lower = word.toLowerCase()
  const group = synonyms.find(group => group.includes(lower))
  if (group) return group
  const choices = [...cuisines.map(name => name.toLowerCase()), ...synonyms.flat(), ...categories.keys()]
  if (lower.length < 5 || choices.includes(lower)) return [word]
  const matches = choices.filter(choice => {
    let i = 0
    while (i < lower.length && lower[i] === choice[i]) i++
    const a = lower.slice(i)
    const b = choice.slice(i)
    return a.slice(1) === b || a === b.slice(1) || a.slice(1) === b.slice(1) ||
      (a.length > 1 && a[1] + a[0] + a.slice(2) === b)
  })
  return matches.length === 1 ? [word, matches[0]] : [word]
}

const categories = new Map(Object.entries({
  restaurant: 'restaurant', restaurants: 'restaurant',
  grocery: 'food', groceries: 'food', food: 'food',
  fashion: 'fashion', fabric: 'fashion', beauty: 'beauty', hair: 'beauty',
  herbs: 'herbs', wellness: 'herbs', music: 'music', arts: 'music',
  crafts: 'crafts', decor: 'crafts', services: 'services', nightlife: 'nightlife',
}))

// Each word must match somewhere. Keep PostgREST operators out of user input.
export function businessKeywordFilters(input: string) {
  const phrase = (input.normalize('NFC').match(/[\p{L}\p{M}\p{N}’'-]+/gu) ?? []).join(' ')
  const words = [...new Set(phrase.split(' ').filter(Boolean))]
  return words.map(word => {
    const terms = variants(word)
    const filters = ['name', 'description', 'subcategory', 'city', 'state', 'country']
      .flatMap(field => terms.map(term => `${field}.ilike.%${term}%`))
    const tags = new Set([...terms, phrase].flatMap(value => [
      value, value.toLowerCase(), value.replace(/(^| )\p{L}/gu, letter => letter.toUpperCase()),
    ]))
    filters.push(`tags.ov.{${[...tags].join(',')}}`)
    for (const term of terms) {
      const category = categories.get(term.toLowerCase())
      if (category) filters.push(`category.eq.${category}`)
    }
    return filters.join(',')
  })
}
