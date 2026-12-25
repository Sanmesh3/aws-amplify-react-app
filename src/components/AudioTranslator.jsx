import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button } from '@mui/material';
import { getTranscript, listFiles, saveFile, uploadFile } from '../services/files';
import { translateFile } from '../services/translation';
import FileList from './FileList';
import TranslateForm from './TranslateForm';
import UploadForm from './UploadForm';

export default function AudioTranslator({ onSignOut }) {
  const [files, setFiles] = useState([]);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [translating, setTranslating] = useState(false);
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

  const handleTranslate = async ({ sourceLang, targetLang }) => {
    const controller = new AbortController();
    translation.current = controller;
    setTranslating(true);
    setTranscript('');
    setMessage({ severity: 'info', text: 'Translating. This can take a few minutes.' });

    try {
      const key = await translateFile({
        key: uploadedFile.filePath,
        sourceLang,
        targetLang,
        signal: controller.signal,
      });
      await saveFile({
        title: `${uploadedFile.title}: ${sourceLang} To ${targetLang}`,
        description: 'Converted',
        key,
      });
      setMessage({
        severity: 'success',
        text: `Translation from ${sourceLang} to ${targetLang} complete.`,
      });
      await refreshFiles();
      try {
        setTranscript(await getTranscript(key));
      } catch (error) {
        console.error('Could not load transcript', error);
        showError('The audio was translated, but its transcript could not be loaded.');
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error('Translation failed', error);
      showError(`${error.message}. Please try again.`);
    } finally {
      setTranslating(false);
    }
  };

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
