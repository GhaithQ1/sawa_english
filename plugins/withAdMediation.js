const { withAppBuildGradle, createRunOncePlugin } = require('expo/config-plugins');

const AD_DEPENDENCIES = [
  "implementation 'com.applovin:applovin-adapter:+'",
  "implementation 'com.google.ads.mediation:facebook:+'",
  "implementation 'com.google.ads.mediation:unity:+'",
  "implementation 'com.google.ads.mediation:pangle:+'",
];

function addMediationDependencies(config) {
  return withAppBuildGradle(config, (cfg) => {
    let content = cfg.modResults.contents;
    let added = false;
    for (const dep of AD_DEPENDENCIES) {
      if (!content.includes(dep)) {
        content = content.replace(
          /dependencies\s*\{/,
          `dependencies {\n    ${dep}`
        );
        added = true;
      }
    }
    if (added) cfg.modResults.contents = content;
    return cfg;
  });
}

module.exports = createRunOncePlugin(addMediationDependencies, 'with-ad-mediation', '1.0.0');
