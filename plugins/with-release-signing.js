/**
 * Signs Android release builds with the upload key described in credentials/keystore.properties.
 * `android/` is generated, so the signing setup has to be applied on every prebuild.
 * Without that file, release builds keep the debug key, which no store accepts.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const LOADER = `
def uploadKeyFile = rootProject.file("../credentials/keystore.properties")
def uploadKey = new Properties()
if (uploadKeyFile.exists()) {
    uploadKeyFile.withInputStream { uploadKey.load(it) }
}
`;

const SIGNING_CONFIG = `signingConfigs {
        release {
            if (uploadKeyFile.exists()) {
                storeFile rootProject.file("../credentials/" + uploadKey["storeFile"])
                storePassword uploadKey["storePassword"]
                keyAlias uploadKey["keyAlias"]
                keyPassword uploadKey["keyPassword"]
            }
        }
`;

function replaceOnce(source, pattern, replacement) {
  if (!pattern.test(source)) {
    throw new Error(`with-release-signing: android/app/build.gradle changed, no match for ${pattern}`);
  }
  return source.replace(pattern, replacement);
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    let gradle = gradleConfig.modResults.contents;
    if (gradle.includes('uploadKeyFile')) return gradleConfig;

    gradle = replaceOnce(gradle, /^android \{/m, `${LOADER}\nandroid {`);
    gradle = replaceOnce(gradle, /signingConfigs \{\n/, SIGNING_CONFIG);
    gradle = replaceOnce(
      gradle,
      /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig uploadKeyFile.exists() ? signingConfigs.release : signingConfigs.debug',
    );

    gradleConfig.modResults.contents = gradle;
    return gradleConfig;
  });
};
