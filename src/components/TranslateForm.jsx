import { useState } from 'react';
import { Button } from '@mui/material';
import { LANGUAGES } from '../languages';

function LanguageSelect({ label, value, onChange }) {
  return (
    <label>
      {label}
      <select required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>
          Choose a language
        </option>
        {LANGUAGES.map((language) => (
          <option key={language}>{language}</option>
        ))}
      </select>
    </label>
  );
}

export default function TranslateForm({ file, busy, onTranslate }) {
  const [sourceLang, setSourceLang] = useState('');
  const [targetLang, setTargetLang] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    onTranslate({ sourceLang, targetLang });
  };

  return (
    <form className="translateForm" onSubmit={handleSubmit}>
      <h2>Translate</h2>
      <p>{file ? `File: ${file.title}` : 'Upload a file first, then choose the languages.'}</p>
      <LanguageSelect label="From" value={sourceLang} onChange={setSourceLang} />
      <LanguageSelect label="To" value={targetLang} onChange={setTargetLang} />
      <Button type="submit" variant="contained" disabled={!file || busy}>
        {busy ? 'Translating…' : 'Translate'}
      </Button>
    </form>
  );
}
