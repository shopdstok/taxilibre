const { computeExpoExtensions, jsExtensions, tsExtensions, platformSubextensions } =
  require('eslint-config-expo/utils/extensions');

const allExtensions = computeExpoExtensions(
  [...jsExtensions, ...tsExtensions],
  platformSubextensions
);

module.exports = {
  extends: ['expo', 'eslint:recommended'],
  settings: {
    // eslint-config-expo enables the `typescript` import resolver, which loads
    // the hoisted typescript@7 package and crashes ("invalid interface").
    // The mobile app bundles its own typescript@5, so the node resolver with
    // the full Expo extension list is sufficient here.
    'import/resolver': {
      node: { extensions: allExtensions },
      typescript: false,
    },
  },
  rules: {
    // These rules build export maps through the (disabled) typescript
    // resolver and crash on typescript@7.
    'import/namespace': 'off',
    'import/default': 'off',
    'import/named': 'off',
    'import/export': 'off',
    'import/no-unresolved': 'off',
    'import/no-named-as-default': 'off',
    'import/no-named-as-default-member': 'off',
  },
  ignorePatterns: ['node_modules/', 'dist/', '.expo/'],
};
