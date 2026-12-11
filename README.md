# Meal Prep

Meal Prep turns your pantry, appliances, and saved preferences into up to five recipes using Chrome’s on-device AI. It runs as a static site on GitHub Pages and uses no paid API.

- Type, paste, or dictate comma-separated ingredients. Review voice transcripts before adding them to the pantry.
- Select appliances and add any that aren’t listed. Include staples such as water, salt, and oil if you want them in recipes.
- Choose **Get meal ideas**. Open a card for quantities and cooking steps, or ask a follow-up on the same page. Use **Save this as a preference** to carry a follow-up into future sessions.

Use desktop Chrome 148 or later on a compatible computer. Chrome may download its on-device model on the first request. Model availability depends on Chrome’s settings, hardware requirements, and free storage. If the model is unavailable, the app can prepare a request to paste into ChatGPT Free and display the reply you bring back. [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)

The pantry, appliances, and saved preferences stay in this browser’s storage. Clearing site data removes them. Chrome generates local recipe replies on the computer. Voice entry depends on the browser’s speech recognition, which may process audio online. Chrome and macOS provide text dictation options if the site’s mic is unavailable.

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
