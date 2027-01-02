# Hindi and Telugu recordings

`src/voice` holds the speech for the child's screens: one MP3 per language, and a JSON file saying where
each phrase starts. Play an MP3 in any player to hear every phrase in order.

Make them again after changing a Hindi or Telugu text, or `npm test` fails with the missing phrases.

1. With Python 3.9 to 3.14: `pip install piper-tts lameenc`
2. From https://huggingface.co/rhasspy/piper-voices download these two models, each with its `.onnx.json`
   file, into one folder: `hi_IN-rasa_female-medium.onnx` and `te_IN-padmavathi-medium.onnx`
3. `node scripts/voice/list.mjs phrases.json`
4. `python scripts/voice/record.py phrases.json <models folder> src/voice`

If a word sounds wrong, change how it is spelled for the voice in `texts.ts` and record again.
The voices learned from AI4Bharat Rasa (Hindi) and IndicVoices-R (Telugu), both CC BY 4.0.
