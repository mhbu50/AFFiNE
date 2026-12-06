import { I18nextProvider } from '@affine/i18n';
import { DirectionProvider } from '@radix-ui/react-direction';
import { useService } from '@toeverything/infra';
import { type PropsWithChildren, useEffect, useState } from 'react';

import { I18nService } from './services/i18n';

export function I18nProvider({ children }: PropsWithChildren) {
  const i18n = useService(I18nService).i18n;
  const [dir, setDir] = useState<'ltr' | 'rtl'>(() =>
    document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'
  );

  useEffect(() => {
    i18n.init();
  }, [i18n]);

  // Radix UI primitives (scroll areas, menus, popovers, ...) default to
  // `ltr` unless told otherwise; follow the document direction, which is
  // updated whenever the interface language changes.
  useEffect(() => {
    const sync = () =>
      setDir(document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr');
    sync();
    i18n.i18next.on('languageChanged', sync);
    return () => i18n.i18next.off('languageChanged', sync);
  }, [i18n]);

  return (
    <I18nextProvider i18n={i18n.i18next}>
      <DirectionProvider dir={dir}>{children}</DirectionProvider>
    </I18nextProvider>
  );
}
