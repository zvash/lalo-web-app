import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { initI18n } from '@/shared/i18n';

// Component tests render in English unless a test changes the language.
initI18n('en');

afterEach(() => {
  cleanup();
});
