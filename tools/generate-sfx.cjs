// Run with Node 18+ and ELEVENLABS_API_KEY in the environment.
// Only these prompts leave the machine. The browser gets audio, never the key.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const bank = path.resolve(__dirname, '../sound-samples.js');
class GenerationError extends Error {}
const prompts = {
  shuffle: [0.55, 'Fast compact riffle of a deck of playing cards, crisp paper flutter closing with a soft tap on felt'],
  flip: [0.5, 'A single playing card flicked face up, short airy paper swish with a delicate snap'],
  cupDown: [0.5, 'One hollow wooden dice cup set firmly upside down on a felt table, low wooden knock with a tiny rattle inside']
};

async function generate() {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) throw new GenerationError('Set ELEVENLABS_API_KEY locally before generating audio.');
  if (!/^[!-~]+$/.test(key)) throw new GenerationError('Invalid ELEVENLABS_API_KEY format.');
  const samples = {};
  for (const [name, [duration_seconds, prompt]] of Object.entries(prompts)) {
    const response = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
      method: 'POST',
      redirect: 'error',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: prompt + '. Immediate attack, dry close mic, no music or voices.', duration_seconds }),
      signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) throw new GenerationError(name + ': ElevenLabs HTTP ' + response.status);
    const mp3 = Buffer.from(await response.arrayBuffer());
    if (mp3.length < 4 || !(mp3.toString('ascii', 0, 3) === 'ID3' || (mp3.readUInt16BE(0) & 0xffe0) === 0xffe0)) {
      throw new GenerationError(name + ': expected MP3');
    }
    samples[name] = mp3.toString('base64');
  }
  fs.writeFileSync(bank, 'window.lobbySamples = ' + JSON.stringify(samples, null, 2) + ';\n');
}

generate().catch(error => {
  // Native fetch errors can include the value of a malformed header.
  console.error(error instanceof GenerationError ? error.message : 'Could not generate or save ElevenLabs samples.');
  process.exitCode = 1;
});
