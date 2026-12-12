// The page footer of the shared portal frame (renderFooter in packages/portal-frame/frame.mjs): the brand and year on
// the left; Privacy, Terms and oneofficeautomation.com (new tab) on the right. No links to another portal.
import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { useWords } from '@site/src/components/ListPage';

const LEGAL = [['frame.privacy', 'https://oneofficeautomation.com/privacy'], ['frame.terms', 'https://oneofficeautomation.com/terms']];

export default function Footer() {
  const { siteConfig } = useDocusaurusContext();
  const { frame = {} } = siteConfig.customFields;
  const t = useWords();
  const logo = useBaseUrl('/brand/logo.svg');
  return (
    <footer className="of-footer">
      <span className="of-footer-brand"><img className="of-logo" src={logo} alt="" width="40" height="24" /><span className="of-wordmark">ONEOFFICEAUTOMATION</span><span>© {new Date().getFullYear()}</span></span>
      <nav className="of-footer-links" aria-label={t('frame.legal')}>
        {LEGAL.map(([k, u]) => <a key={u} href={u}>{t(k)}</a>)}
        <a href={frame.mainSite?.href ?? 'https://oneofficeautomation.com/'} target="_blank" rel="noopener">{t('frame.mainSite')}
          <svg className="of-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: frame.icons?.ext ?? '' }} />
          <span className="of-sr"> ({t('frame.newTab')})</span></a>
      </nav>
    </footer>
  );
}
