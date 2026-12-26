import { fetchAuthSession } from 'aws-amplify/auth';

const {
  VITE_TRANSLATION_START_URL: START_URL,
  VITE_TRANSLATION_STATUS_URL: STATUS_URL,
  VITE_TRANSLATION_STATE_MACHINE_ARN: STATE_MACHINE_ARN,
  VITE_TRANSLATION_SEND_TOKEN: SEND_TOKEN,
} = import.meta.env;

export const FIRST_CHECK_MS = 20_000;
const CHECK_INTERVAL_MS = 10_000;
const TIMEOUT_MS = 15 * 60_000;
const MAX_FAILED_CHECKS = 3;

async function authHeaders() {
  if (SEND_TOKEN !== 'true') return {};
  const { tokens } = await fetchAuthSession();
  return { Authorization: tokens.idToken.toString() };
}

/** The job itself ended without a result, so checking on it again cannot help. */
export class JobFailedError extends Error {}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...options.headers, ...(await authHeaders()) },
  });
  if (!response.ok) throw new Error(`Translation service returned ${response.status}`);
  return response.json();
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Starts a translation and returns the ARN used to check on it. */
export async function startTranslation({ key, sourceLang, targetLang, signal }) {
  const { executionArn } = await requestJson(START_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: JSON.stringify({ file: key, sourceLang, targetLang }),
      stateMachineArn: STATE_MACHINE_ARN,
    }),
    signal,
  });
  if (!executionArn) throw new Error('The translation could not be started');
  return executionArn;
}

function toAudioKey(audioFile) {
  const key = audioFile?.match(/[0-9a-f-]{36}\.mp3$/i)?.[0];
  if (!key) throw new JobFailedError('The translation finished without an audio file');
  return key;
}

/**
 * Waits for a translation and returns the storage key of the new audio file.
 * Unless it throws a JobFailedError, it can be called again to keep waiting.
 */
export async function waitForTranslation(executionArn, { signal, firstCheckMs = 0 } = {}) {
  const statusUrl = `${STATUS_URL}?${new URLSearchParams({ executionStateArn: executionArn })}`;
  const deadline = Date.now() + TIMEOUT_MS;
  let failedChecks = 0;

  await wait(firstCheckMs, signal);
  for (;;) {
    let result;
    try {
      result = await requestJson(statusUrl, { signal });
      failedChecks = 0;
    } catch (error) {
      // Tolerate brief network problems, since the job keeps running in AWS.
      failedChecks += 1;
      if (signal?.aborted || failedChecks >= MAX_FAILED_CHECKS) throw error;
    }

    if (result?.statusCode === 200) return toAudioKey(result.audioFile);
    if (result && result.statusCode !== 202) throw new JobFailedError('The translation failed');
    // Give up only after a check says the job is still running. The computer may have
    // slept past the deadline while the job finished.
    if (result && Date.now() >= deadline) {
      throw new Error('The translation is taking longer than expected');
    }
    await wait(CHECK_INTERVAL_MS, signal);
  }
}
