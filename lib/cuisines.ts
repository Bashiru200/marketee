export const cuisines = [
  'Nigerian', 'Ethiopian', 'Ghanaian', 'Somali', 'Eritrean', 'Senegalese',
  'Kenyan', 'Moroccan', 'Cameroonian', 'Liberian', 'Congolese', 'Egyptian',
  'Tanzanian', 'Ugandan', 'Sudanese', 'Ivorian', 'Rwandan', 'Algerian', 'Tunisian',
]

export function cuisineSlug(name: string) {
  return name.toLowerCase() + '-restaurants'
}

export function cuisineFilter(name: string) {
  return ['name', 'description', 'subcategory'].map(field => `${field}.ilike.%${name}%`)
    .concat(`tags.ov.{${name},${name.toLowerCase()}}`).join(',')
}
