import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name, steps) => Object.fromEntries(steps.map((s) => [s, v(`${name}-${s}`)]));
const accent = { 300: v('accent-300'), 400: v('accent-400'), 500: '#e5242f', 600: '#c4121d' };

export default {
    content: ['./resources/views/**/*.blade.php', './resources/js/**/*.tsx'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', ...defaultTheme.fontFamily.sans],
                display: ['Archivo', 'Inter', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                // neutrals come from CSS variables (resources/css/app.css) so light mode can redefine them
                ink: scale('ink', [950, 900, 800, 700, 600, 500]),
                zinc: scale('zinc', [100, 200, 300, 400, 500, 600]),
                fg: v('fg'),   // primary foreground: white on dark, near-black on light
                accent,
                crimson: accent,
                vip: '#d9a441',
            },
            borderRadius: { DEFAULT: '2px', sm: '2px', md: '3px', lg: '4px', xl: '4px', '2xl': '6px' },
        },
    },
    plugins: [forms],
};
