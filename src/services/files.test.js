import { beforeEach, expect, test, vi } from 'vitest';
import { uploadData } from 'aws-amplify/storage';
import { listFiles, uploadFile } from './files';

const graphql = vi.hoisted(() => vi.fn());
vi.mock('aws-amplify/api', () => ({ generateClient: () => ({ graphql }) }));
vi.mock('aws-amplify/auth', () => ({ getCurrentUser: async () => ({ username: 'user-1' }) }));
vi.mock('aws-amplify/storage', () => ({ getUrl: vi.fn(), uploadData: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

test('loads every page of files', async () => {
  graphql
    .mockResolvedValueOnce({ data: { listUserFiles: { items: [{ id: 'a' }], nextToken: 'next' } } })
    .mockResolvedValueOnce({ data: { listUserFiles: { items: [{ id: 'b' }], nextToken: null } } });

  expect(await listFiles()).toEqual([{ id: 'a' }, { id: 'b' }]);
  expect(graphql.mock.calls[1][0].variables).toEqual({
    filter: { owner: { eq: 'user-1' } },
    nextToken: 'next',
  });
});

test('does not record a file whose upload failed', async () => {
  uploadData.mockReturnValue({ result: Promise.reject(new Error('denied')) });
  await expect(uploadFile({ title: 't', description: 'd', file: {} })).rejects.toThrow('denied');
  expect(graphql).not.toHaveBeenCalled();
});
