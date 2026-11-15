// Release builds compile every native library for four CPU types, which needs
// more than Expo's default Gradle memory (2 GB heap, 512 MB metaspace).
const { withGradleProperties } = require("expo/config-plugins");

const JVM_ARGS = "-Xmx4096m -XX:MaxMetaspaceSize=1024m";

module.exports = function withGradleMemory(config) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === "property" && item.key === "org.gradle.jvmargs"));
    cfg.modResults.push({ type: "property", key: "org.gradle.jvmargs", value: JVM_ARGS });
    return cfg;
  });
};
