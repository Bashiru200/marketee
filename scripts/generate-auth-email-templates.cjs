const { readFileSync, writeFileSync, mkdirSync } = require('node:fs')
const { resolve } = require('node:path')
const ts = require('typescript')

const source = readFileSync(resolve(__dirname, '../lib/emailTemplates.ts'), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const renderer = { exports: {} }
new Function('exports', outputText)(renderer.exports)

const templates = [
  ['confirmation', 'Confirm your email', 'Confirm your email address to finish creating your Markeetee account.', 'Confirm email'],
  ['recovery', 'Reset your password', 'Use the link below to choose a new password. If you didn’t request a reset, you can ignore this email.', 'Reset password'],
  ['invite', 'You’re invited to Markeetee', 'Accept your invitation to join Markeetee.', 'Accept invitation'],
  ['magic-link', 'Sign in to Markeetee', 'Use the link below to sign in to your account.', 'Sign in'],
  ['email-change', 'Confirm your email change', 'Confirm this email address to continue updating your account.', 'Confirm email change'],
  ['reauthentication', 'Verify your identity', 'Enter this code in Markeetee to continue.'],
]

const output = resolve(__dirname, '../supabase/templates')
mkdirSync(output, { recursive: true })
for (const [file, subject, message, action] of templates) {
  writeFileSync(resolve(output, `${file}.html`), renderer.exports.authVerificationEmail(subject, message, action).replace(/[ \t]+$/gm, ''))
}
