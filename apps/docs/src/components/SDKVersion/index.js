import React from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

export default function SDKVersion() {
  const {siteConfig} = useDocusaurusContext();
  return <>v{siteConfig.customFields.sdkVersion}</>;
}
