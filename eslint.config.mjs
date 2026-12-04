import tseslint from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';
import a11y from 'eslint-plugin-jsx-a11y';

export default [
    { ignores: ['**/dist/**'] },
    ...tseslint.configs.recommended,
    {
        files: ['apps/web/src/**/*.{ts,tsx}'],
        plugins: { 'react-hooks': hooks, 'jsx-a11y': a11y },
        rules: {
            ...a11y.configs.recommended.rules,
            'jsx-a11y/no-noninteractive-tabindex': ['error', { roles: ['tabpanel', 'application'] }],
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'error'
        }
    },
    {
        rules: {
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
        }
    }
];
