import React from 'react';
import Translate from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

export default function CurrentVersions() {
  const {siteConfig} = useDocusaurusContext();
  const {projectVersion, sdkVersion} = siteConfig.customFields;

  return (
    <p>
      <strong>
        <Translate id="currentVersions.webDocsRelease" description="Label for the web and documentation release version">
          Web and docs release:
        </Translate>
      </strong>{' '}
      v{projectVersion} |{' '}
      <strong>
        <Translate id="currentVersions.sdk" description="Label for the SDK version">
          SDK:
        </Translate>
      </strong>{' '}
      v{sdkVersion}
    </p>
  );
}
