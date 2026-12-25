import { useState } from 'react';
import { Button, TextField } from '@mui/material';

export default function UploadForm({ onUpload, onCancel }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setUploading(true);
    // On success the parent closes this form; on failure it stays open with its values.
    await onUpload({ title: title.trim(), description: description.trim(), file });
    setUploading(false);
  };

  const ready = title.trim() && description.trim() && file;

  return (
    <form className="uploadForm" onSubmit={handleSubmit}>
      <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextField
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <input
        type="file"
        aria-label="MP3 file"
        accept="audio/mpeg,.mp3"
        onChange={(e) => setFile(e.target.files[0] ?? null)}
      />
      <Button type="submit" variant="contained" disabled={!ready || uploading}>
        {uploading ? 'Uploading…' : 'Upload'}
      </Button>
      <Button onClick={onCancel} disabled={uploading}>
        Cancel
      </Button>
    </form>
  );
}
