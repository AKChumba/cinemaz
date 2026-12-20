import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: ['./resources/views/**/*.blade.php', './resources/js/**/*.tsx'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', ...defaultTheme.fontFamily.sans],
                display: ['Archivo', 'Inter', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                // neutral, slightly warm blacks: flat surfaces separated by hairlines, not shadows
                ink: { 950: '#0a0a0b', 900: '#111113', 800: '#18181b', 700: '#232327', 600: '#2f2f35', 500: '#45454d' },
                accent: { 300: '#ff8a90', 400: '#f2545e', 500: '#e5242f', 600: '#c4121d' },
                vip: '#d9a441',
            },
            borderRadius: { DEFAULT: '2px', sm: '2px', md: '3px', lg: '4px', xl: '4px', '2xl': '6px' },
        },
    },
    plugins: [forms],
};
