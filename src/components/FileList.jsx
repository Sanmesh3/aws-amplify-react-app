import { useState } from 'react';
import { IconButton, Paper } from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import { getFileUrl } from '../services/files';

export default function FileList({ files, onError }) {
  const [playing, setPlaying] = useState(null);

  const toggle = async (file) => {
    if (playing?.id === file.id) {
      setPlaying(null);
      return;
    }
    try {
      setPlaying({ id: file.id, url: await getFileUrl(file.filePath) });
    } catch (error) {
      console.error('Could not load audio', error);
      setPlaying(null);
      onError('Could not load that audio file.');
    }
  };

  return files.map((file) => {
    const isPlaying = playing?.id === file.id;
    return (
      <Paper variant="outlined" key={file.id}>
        <div className="userFileCard">
          <IconButton
            aria-label={`${isPlaying ? 'Stop' : 'Play'} ${file.title}`}
            onClick={() => toggle(file)}
          >
            {isPlaying ? <StopIcon /> : <PlayArrowIcon />}
          </IconButton>
          <div className="userFileTitle">{file.title}</div>
          <div>{file.description}</div>
        </div>
        {isPlaying && <audio src={playing.url} controls autoPlay />}
      </Paper>
    );
  });
}
