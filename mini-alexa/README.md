# Mini Alexa

A simple browser voice assistant using the Web Speech API.

## Features

- Speech-to-text with `SpeechRecognition`
- Text-to-speech with `SpeechSynthesis`
- Local assistant responses for greetings, time, date, and more

## Usage

### Option 1: Open locally
1. Open `index.html` in a modern browser (Chrome, Edge, or Safari).
2. Click **Start Listening** and speak a command.
3. The assistant will display the text and speak back the response.

### Option 2: Run with a local server
1. Open a terminal in the project folder.
2. Run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in your browser.

## Notes

- Browser support is required for the Web Speech API.
- If speech recognition is unavailable, use the manual prompt input.
