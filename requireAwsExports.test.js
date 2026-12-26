import { expect, test, vi } from 'vitest';
import requireAwsExports from './requireAwsExports';

test('fails a build only when the AWS settings are missing', () => {
  const error = vi.fn();
  requireAwsExports('package.json').buildStart.call({ error });
  expect(error).not.toHaveBeenCalled();

  requireAwsExports('no-such-file.js').buildStart.call({ error });
  expect(error).toHaveBeenCalledWith(expect.stringContaining('aws-exports.js is missing'));
});

test('does not run in development, where the setup page is shown instead', () => {
  expect(requireAwsExports('no-such-file.js').apply).toBe('build');
});
