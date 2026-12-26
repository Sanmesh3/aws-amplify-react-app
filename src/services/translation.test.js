import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { JobFailedError, startTranslation, waitForTranslation } from './translation';

vi.mock('aws-amplify/auth', () => ({ fetchAuthSession: vi.fn() }));

const ARN = 'arn:aws:states:eu-west-1:1:execution:m:0f0e0d0c-0b0a-4908-8706-050403020100';
const KEY = '11111111-2222-4333-8444-555555555555.mp3';
const request = { key: 'in.mp3', sourceLang: 'French', targetLang: 'Hindi' };
const json = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('starts a job with the chosen file and languages', async () => {
  fetch.mockResolvedValueOnce(json({ executionArn: ARN }));

  expect(await startTranslation(request)).toBe(ARN);
  const sent = JSON.parse(fetch.mock.calls[0][1].body);
  expect(JSON.parse(sent.input)).toEqual({
    file: 'in.mp3',
    sourceLang: 'French',
    targetLang: 'Hindi',
  });
});

test('waits for the job and returns the audio key', async () => {
  fetch
    .mockResolvedValueOnce(json({ statusCode: 202 }))
    .mockResolvedValueOnce(json({ statusCode: 200, audioFile: `s3://bucket/public/${KEY}` }));

  const result = waitForTranslation(ARN);
  await vi.runAllTimersAsync();

  expect(await result).toBe(KEY);
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('executionStateArn')).toBe(ARN);
});

test('survives one failed status check', async () => {
  fetch
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockResolvedValueOnce(json({ statusCode: 200, audioFile: KEY }));

  const result = waitForTranslation(ARN);
  await vi.runAllTimersAsync();
  expect(await result).toBe(KEY);
});

test('finds a job that finished while the computer slept past the deadline', async () => {
  fetch
    .mockResolvedValueOnce(json({ statusCode: 202 }))
    .mockRejectedValueOnce(new TypeError('Wi-Fi is still reconnecting'))
    .mockResolvedValueOnce(json({ statusCode: 200, audioFile: KEY }));

  const result = waitForTranslation(ARN);
  await vi.advanceTimersByTimeAsync(1000);
  vi.setSystemTime(Date.now() + 60 * 60_000);
  await vi.runAllTimersAsync();
  expect(await result).toBe(KEY);
});

test.each([
  ['the job fails', json({ statusCode: 400 }), 'failed', true],
  ['the job has no audio', json({ statusCode: 200 }), 'without an audio file', true],
  ['checks keep failing', json({}, false), 'returned 500', false],
  ['the job never ends', json({ statusCode: 202 }), 'longer than expected', false],
])('rejects when %s', async (_name, response, message, jobFailed) => {
  fetch.mockResolvedValue(response);
  const caught = waitForTranslation(ARN).catch((error) => error);
  await vi.runAllTimersAsync();

  const error = await caught;
  expect(error.message).toContain(message);
  expect(error instanceof JobFailedError).toBe(jobFailed);
});

test('stops checking when aborted', async () => {
  fetch.mockResolvedValue(json({ statusCode: 202 }));
  const controller = new AbortController();
  const assertion = expect(
    waitForTranslation(ARN, { signal: controller.signal }),
  ).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(1000);
  controller.abort();
  await assertion;
  await vi.runAllTimersAsync();
  expect(fetch).toHaveBeenCalledTimes(1);
});
