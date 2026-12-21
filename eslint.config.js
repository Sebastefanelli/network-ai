import js from '@eslint/js'
import ts from 'typescript-eslint'

export default [
  { ignores: ['.venv/**', 'ml/data/**', 'dist/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
]
