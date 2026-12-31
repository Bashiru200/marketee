import { test } from 'node:test'
import assert from 'node:assert/strict'

const origin = process.env.TEST_SITE_URL || 'http://localhost:3000'
const examples = [
  ['/', 'Découvrez les commerces de proximité'],
  ['/search', 'Rechercher des entreprises africaines'],
  ['/businesses/new', 'Parlez-nous de votre entreprise'],
  ['/auth/login', 'Mot de passe oublié ?'],
  ['/about', 'Nous avons créé l’annuaire'],
  ['/blog', 'Portraits d’entreprises'],
  ['/how-it-works', 'Trouvez. Comparez. Allez-y.'],
  ['/faq', 'Recherchez votre entreprise'],
  ['/privacy', 'Politique de confidentialité'],
  ['/terms', 'Conditions d’utilisation'],
]

for (const [path, text] of examples) {
  test('French server rendering on ' + path, async () => {
    const response = await fetch(new URL(path, origin), {
      headers: { cookie: 'markeetee-locale=fr', 'accept-language': 'en-US' },
    })
    assert.equal(response.status, 200)
    const html = (await response.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      '',
    )
    assert.match(html, /<html lang="fr"/)
    assert.ok(html.includes(text), 'Missing French copy on ' + path)
  })
}

test('Browser preference and explicit override', async () => {
  for (const cookie of ['', 'markeetee-locale=en']) {
    const html = await (
      await fetch(origin, {
        headers: { cookie, 'accept-language': 'fr-CA,en;q=0.5' },
      })
    ).text()
    assert.ok(html.includes(cookie ? '<html lang="en"' : '<html lang="fr"'))
    assert.ok(
      html.includes(
        cookie
          ? 'Find the local businesses'
          : 'Découvrez les commerces de proximité',
      ),
    )
  }
})
