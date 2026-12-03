// Docusaurus' own page footer (last updated date), then a static "Was this page helpful?" block that sends readers to
// the support portal. Plain links: nothing is counted or sent anywhere.
import React from 'react';
import Footer from '@theme-original/DocItem/Footer';
import { useDoc } from '@docusaurus/plugin-content-docs/client';

export default function FooterWrapper(props) {
  const { metadata } = useDoc();
  return (
    <>
      <Footer {...props} />
      {metadata.id !== 'index' && (
        <aside className="doc-feedback" aria-labelledby="doc-feedback-title">
          <div>
            <h2 id="doc-feedback-title">Was this page helpful?</h2>
            <p>If something is missing, unclear or wrong, tell us and we will fix it. Partners and customers can also raise a ticket.</p>
          </div>
          <a className="home-btn home-btn--secondary" href="https://support.oneofficeautomation.com/">Ask support</a>
        </aside>
      )}
    </>
  );
}
