// The portals' footer (packages/brand/README.md, "Footer"): navy, logo and one line, then Product, Help and Company,
// then the legal row. The same four columns on every portal.
import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

const COLUMNS = [
  ['Product', [
    ['Downloads', 'https://downloads.oneofficeautomation.com/'],
    ['Docs', 'https://docs.oneofficeautomation.com/'],
    ['Store', 'https://store.oneofficeautomation.com/'],
  ]],
  ['Help', [
    ['Support', 'https://support.oneofficeautomation.com/'],
    ['Contact', 'https://oneofficeautomation.com/contact'],
    ['FAQs', 'https://oneofficeautomation.com/resources/faqs'],
  ]],
  ['Company', [
    ['About', 'https://oneofficeautomation.com/about'],
    ['Partners', 'https://oneofficeautomation.com/partners'],
    ['Trust', 'https://oneofficeautomation.com/trust'],
  ]],
];

export default function Footer() {
  const logo = useBaseUrl('/brand/logo.svg');
  return (
    <footer className="site-footer">
      <div className="site-footer__cols">
        <div>
          <a className="logo-pill" href="https://oneofficeautomation.com/">
            <img src={logo} alt="ONEOFFICEAUTOMATION" width="49" height="30" />
          </a>
          <p>Automation for every office.</p>
        </div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>{links.map(([label, href]) => <li key={href}><a href={href}>{label}</a></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="site-footer__legal">
        <div>
          <span>© ONEOFFICEAUTOMATION</span>
          <a href="https://oneofficeautomation.com/privacy">Privacy</a>
          <a href="https://oneofficeautomation.com/terms">Terms</a>
        </div>
      </div>
    </footer>
  );
}
