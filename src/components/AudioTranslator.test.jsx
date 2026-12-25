import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { getTranscript, listFiles, saveFile, uploadFile } from '../services/files';
import { translateFile } from '../services/translation';
import AudioTranslator from './AudioTranslator';

vi.mock('../services/files');
vi.mock('../services/translation');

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

test('translates an uploaded file and shows its transcript as plain text', async () => {
  const user = userEvent.setup();
  uploadFile.mockResolvedValue({ id: '1', title: 'Talk', filePath: 'in.mp3' });
  translateFile.mockResolvedValue('out.mp3');
  getTranscript.mockResolvedValue('<img src=x onerror=alert(1)>');
  const { container } = render(<AudioTranslator />);

  await upload(user);
  await screen.findByText('File: Talk');
  await user.selectOptions(screen.getByLabelText('From'), 'French');
  await user.selectOptions(screen.getByLabelText('To'), 'Hindi');
  await user.click(screen.getByRole('button', { name: 'Translate' }));

  expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  expect(container.querySelector('img')).toBeNull();
  expect(translateFile).toHaveBeenCalledWith(
    expect.objectContaining({ key: 'in.mp3', sourceLang: 'French', targetLang: 'Hindi' }),
  );
  expect(saveFile).toHaveBeenCalledWith({
    title: 'Talk: French To Hindi',
    description: 'Converted',
    key: 'out.mp3',
  });
});
