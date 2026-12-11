# Meal Prep

Meal Prep turns your pantry and saved preferences into up to five recipes using Chrome’s on-device AI. It runs as a static site on GitHub Pages and uses no paid API.

[Open Meal Prep](https://adhesivebeef.github.io/meal-prep/)

- Open **Pantry** to add or search ingredients. Type, paste, or dictate comma-separated items and review voice transcripts before saving. Include staples such as water, salt, and oil if you want them in recipes.
- Open **Meal Ideas** and choose **Get meal ideas**. Recipe cards contain quantities and steps. The follow-up box handles questions and feedback on the current ideas.
- Open **Preferences** to save likes and dislikes for future requests. The app uses recent follow-ups for context within the current visit.

Use desktop Chrome 148 or later on a compatible computer. Chrome may download Gemini Nano on the first request. Model availability depends on Chrome’s settings, hardware, and free storage. On-device generation requires no API account or token charges. The model has a limit on how much text it can process per request. If it’s unavailable, the app can prepare a request to send in ChatGPT Free and display the reply you bring back. [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)

The pantry and saved preferences stay in this browser’s storage. Clearing site data removes them. Chrome generates local recipe replies on the computer. Voice entry depends on the browser’s speech recognition, which may process audio online. Chrome and macOS provide text dictation options if the site’s mic is unavailable.

## Development

Serve the `docs` directory on localhost and run the dependency-free tests.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory docs
node --test tests/*.test.mjs
```

The Pages source is the `docs` folder on `main`. The site has no build step.

## Hero photo

[Hero photo](docs/assets/hero.jpg) made with the built-in image generation tool from this prompt.

> Photorealistic-natural food editorial hero photo for a home pantry meal planning website. Landscape composition, 3:2. Overhead editorial photograph of a rich dark moss green linen-covered dinner table with a large off-white speckled ceramic bowl of roasted bright cherry tomatoes, herbs, chickpeas, greens, and short rustic pasta at center-right, a wooden spoon, a few loose cherry tomatoes, olive oil in a little ceramic dipping bowl, and a crinkled natural linen napkin. Soft natural window light, tactile real food photography, deep olive shadows and warm cream highlights, appetizing and lived-in. Fill the frame with the dark green textile, leave the far left quarter mostly dark moss green cloth with light texture so this image can blend into a dark green website banner. Place the main plate around 65 percent across the image, all key food within center 70 percent height for a wide crop. No text, letters, stamps, humans, or watermark.
