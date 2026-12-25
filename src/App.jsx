// SJSU CS 218 Spring 2021 TEAM4

import { Authenticator } from '@aws-amplify/ui-react';
import AudioTranslator from './components/AudioTranslator';
import './App.css';

export default function App() {
  return (
    <Authenticator loginMechanisms={['email']}>
      {({ signOut }) => <AudioTranslator onSignOut={signOut} />}
    </Authenticator>
  );
}
