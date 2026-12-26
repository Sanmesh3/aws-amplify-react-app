import { existsSync } from 'node:fs';

/** Fails production builds that would otherwise ship only the "Setup needed" page. */
export default function requireAwsExports(file) {
  return {
    name: 'require-aws-exports',
    apply: 'build',
    buildStart() {
      if (!existsSync(file)) {
        this.error('src/aws-exports.js is missing. Generate it with the Amplify CLI (see README.md).');
      }
    },
  };
}
