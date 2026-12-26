import { generateClient } from 'aws-amplify/api';
import { getCurrentUser } from 'aws-amplify/auth';
import { getUrl, uploadData } from 'aws-amplify/storage';
import { v4 as uuid } from 'uuid';
import { createUserFile } from '../graphql/mutations';
import { listUserFiles } from '../graphql/queries';

// The database stores keys without this prefix, and the translation backend reads
// from here. Moving to private storage needs a matching change in that backend.
const toPath = (key) => `public/${key}`;

export async function listFiles() {
  const client = generateClient();
  const { username } = await getCurrentUser();
  const files = [];
  let nextToken = null;

  do {
    const { data } = await client.graphql({
      query: listUserFiles,
      variables: { filter: { owner: { eq: username } }, nextToken },
    });
    files.push(...data.listUserFiles.items);
    nextToken = data.listUserFiles.nextToken;
  } while (nextToken);

  return files;
}

export async function saveFile({ title, description, key }) {
  const { username } = await getCurrentUser();
  const { data } = await generateClient().graphql({
    query: createUserFile,
    variables: {
      input: { id: uuid(), title, description, owner: username, filePath: key },
    },
  });
  return data.createUserFile;
}

export async function uploadFile({ title, description, file }) {
  const key = `${uuid()}.mp3`;
  await uploadData({
    path: toPath(key),
    data: file,
    options: { contentType: 'audio/mpeg' },
  }).result;
  return saveFile({ title, description, key });
}

export async function getFileUrl(key) {
  const { url } = await getUrl({ path: toPath(key) });
  return url.toString();
}

// The backend writes the transcript next to the audio, with a .txt extension.
export async function getTranscript(audioKey) {
  const response = await fetch(await getFileUrl(audioKey.replace(/\.mp3$/, '.txt')));
  if (!response.ok) throw new Error(`Transcript request failed (${response.status})`);
  return response.text();
}
