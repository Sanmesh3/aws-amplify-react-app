import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button } from '@mui/material';
import { getTranscript, listFiles, saveFile, uploadFile } from '../services/files';
import {
  FIRST_CHECK_MS,
  JobFailedError,
  startTranslation,
  waitForTranslation,
} from '../services/translation';
import FileList from './FileList';
import TranslateForm from './TranslateForm';
import UploadForm from './UploadForm';

export default function AudioTranslator({ onSignOut }) {
  const [files, setFiles] = useState([]);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [translating, setTranslating] = useState(false);
  // A translation that still has to be checked on (no key yet) or saved (has a key).
  const [unfinishedJob, setUnfinishedJob] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [message, setMessage] = useState(null);
  const translation = useRef(null);

  const showError = useCallback((text) => setMessage({ severity: 'error', text }), []);

  const refreshFiles = useCallback(async () => {
    try {
      setFiles(await listFiles());
    } catch (error) {
      console.error('Could not load files', error);
      showError('Could not load your files.');
    }
  }, [showError]);

  useEffect(() => {
    refreshFiles();
    // Stop checking on a running translation when the user signs out.
    return () => translation.current?.abort();
  }, [refreshFiles]);

  const handleUpload = async (upload) => {
    try {
      setUploadedFile(await uploadFile(upload));
    } catch (error) {
      console.error('Upload failed', error);
      showError('The upload failed. Please try again.');
      return;
    }
    setShowUpload(false);
    setMessage({ severity: 'success', text: 'File uploaded.' });
    await refreshFiles();
  };

  const loadTranscript = async (key) => {
    try {
      setTranscript(await getTranscript(key));
    } catch (error) {
      console.error('Could not load transcript', error);
      setTranscript('The transcript could not be loaded.');
    }
  };

  const finishJob = async (job, options) => {
    let { key } = job;
    if (!key) {
      key = await waitForTranslation(job.executionArn, options);
      setUnfinishedJob({ ...job, key });
      await loadTranscript(key);
    }

    try {
      await saveFile({ title: job.title, description: 'Converted', key });
    } catch (error) {
      console.error('Could not save the translation', error);
      showError('The translation finished, but it could not be added to your files.');
      return;
    }
    setUnfinishedJob(null);
    setMessage({ severity: 'success', text: 'Translation complete.' });
    await refreshFiles();
  };

  const runTranslation = async (task) => {
    const controller = new AbortController();
    translation.current = controller;
    setTranslating(true);
    setMessage({ severity: 'info', text: 'Translating. This can take a few minutes.' });
    try {
      await task(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error('Translation failed', error);
      if (error instanceof JobFailedError) setUnfinishedJob(null);
      showError(`${error.message ?? 'Something went wrong'}. Please try again.`);
    } finally {
      setTranslating(false);
    }
  };

  const handleTranslate = ({ sourceLang, targetLang }) =>
    runTranslation(async (signal) => {
      setTranscript('');
      const executionArn = await startTranslation({
        key: uploadedFile.filePath,
        sourceLang,
        targetLang,
        signal,
      });
      const job = { executionArn, title: `${uploadedFile.title}: ${sourceLang} To ${targetLang}` };
      setUnfinishedJob(job);
      await finishJob(job, { signal, firstCheckMs: FIRST_CHECK_MS });
    });

  const handleResume = () => runTranslation((signal) => finishJob(unfinishedJob, { signal }));

  return (
    <div className="App">
      <header className="App-header">
        <h1>Audio Translator</h1>
        <Button variant="contained" color="warning" onClick={onSignOut}>
          Sign out
        </Button>
      </header>
      <main>
        {message && (
          <Alert severity={message.severity} onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}
        {unfinishedJob && !translating && (
          <Button variant="outlined" onClick={handleResume}>
            {unfinishedJob.key ? 'Save translation again' : 'Check translation again'}
          </Button>
        )}
        <h2>Your files</h2>
        <FileList files={files} onError={showError} />
        {showUpload ? (
          <UploadForm onUpload={handleUpload} onCancel={() => setShowUpload(false)} />
        ) : (
          <Button onClick={() => setShowUpload(true)}>Add file</Button>
        )}
        <TranslateForm file={uploadedFile} busy={translating} onTranslate={handleTranslate} />
        <h2>Transcript</h2>
        <output className="transcript">{transcript || '…'}</output>
      </main>
    </div>
  );
}
