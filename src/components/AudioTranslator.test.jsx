import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { getTranscript, listFiles, saveFile, uploadFile } from '../services/files';
import { JobFailedError, startTranslation, waitForTranslation } from '../services/translation';
import AudioTranslator from './AudioTranslator';

vi.mock('../services/files');
vi.mock('../services/translation', async (importOriginal) => ({
  ...(await importOriginal()),
  startTranslation: vi.fn(),
  waitForTranslation: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  listFiles.mockResolvedValue([]);
});

async function upload(user) {
  await user.click(screen.getByRole('button', { name: 'Add file' }));
  await user.type(screen.getByLabelText('Title'), 'Talk');
  await user.type(screen.getByLabelText('Description'), 'Demo');
  await user.upload(
    screen.getByLabelText('MP3 file'),
    new File(['x'], 'talk.mp3', { type: 'audio/mpeg' }),
  );
  await user.click(screen.getByRole('button', { name: 'Upload' }));
}

test('a failed upload shows an error and keeps what was typed', async () => {
  uploadFile.mockRejectedValue(new Error('denied'));
  render(<AudioTranslator />);
  await upload(userEvent.setup());

  expect(await screen.findByText(/upload failed/i)).toBeInTheDocument();
  expect(screen.queryByText('File uploaded.')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Title')).toHaveValue('Talk');
});

async function translate(user) {
  uploadFile.mockResolvedValue({ id: '1', title: 'Talk', filePath: 'in.mp3' });
  startTranslation.mockResolvedValue('arn');
  await upload(user);
  await screen.findByText('File: Talk');
  await user.selectOptions(screen.getByLabelText('From'), 'French');
  await user.selectOptions(screen.getByLabelText('To'), 'Hindi');
  await user.click(screen.getByRole('button', { name: 'Translate' }));
}

const savedTranslation = { title: 'Talk: French To Hindi', description: 'Converted', key: 'out.mp3' };

test('translates an uploaded file and shows its transcript as plain text', async () => {
  waitForTranslation.mockResolvedValue('out.mp3');
  getTranscript.mockResolvedValue('<img src=x onerror=alert(1)>');
  const { container } = render(<AudioTranslator />);
  await translate(userEvent.setup());

  expect(await screen.findByText('Translation complete.')).toBeInTheDocument();
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  expect(container.querySelector('img')).toBeNull();
  expect(startTranslation).toHaveBeenCalledWith(
    expect.objectContaining({ key: 'in.mp3', sourceLang: 'French', targetLang: 'Hindi' }),
  );
  expect(saveFile).toHaveBeenCalledWith(savedTranslation);
});

test('a failed save keeps the translation and retries only the save', async () => {
  const user = userEvent.setup();
  waitForTranslation.mockResolvedValue('out.mp3');
  getTranscript.mockResolvedValue('Namaste');
  // Amplify rejects with a plain object that has no message.
  saveFile.mockRejectedValueOnce({ data: null, errors: [{ message: 'Network error' }] });
  render(<AudioTranslator />);
  await translate(user);

  expect(await screen.findByText(/could not be added to your files/)).toBeInTheDocument();
  expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  expect(screen.getByText('Namaste')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Save translation again' }));
  expect(await screen.findByText('Translation complete.')).toBeInTheDocument();
  expect(saveFile).toHaveBeenLastCalledWith(savedTranslation);
  expect(startTranslation).toHaveBeenCalledTimes(1);
  expect(waitForTranslation).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: /again/ })).not.toBeInTheDocument();
});

test('a slow translation can be checked again without restarting it', async () => {
  const user = userEvent.setup();
  waitForTranslation
    .mockRejectedValueOnce(new Error('The translation is taking longer than expected'))
    .mockResolvedValueOnce('out.mp3');
  getTranscript.mockResolvedValue('Namaste');
  render(<AudioTranslator />);
  await translate(user);

  await user.click(await screen.findByRole('button', { name: 'Check translation again' }));
  expect(await screen.findByText('Translation complete.')).toBeInTheDocument();
  expect(startTranslation).toHaveBeenCalledTimes(1);
  expect(waitForTranslation).toHaveBeenLastCalledWith('arn', expect.anything());
});

test('a failed job cannot be checked again', async () => {
  waitForTranslation.mockRejectedValue(new JobFailedError('The translation failed'));
  render(<AudioTranslator />);
  await translate(userEvent.setup());

  expect(await screen.findByText(/The translation failed/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /again/ })).not.toBeInTheDocument();
});
