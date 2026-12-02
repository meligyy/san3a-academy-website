---
title: "Teachable Machine Tutorial: Train an AI Model With No Code"
description: "A Teachable Machine tutorial for beginners: train an image AI model with no code, build a dataset that works, read the results and send predictions to hardware."
slug: "teachable-machine-beginners-guide"
date: "2026-11-30"
category: "ai"
cover: "/images/blog/teachable-machine-beginners-guide.jpg"
coverAlt: "Two learners work together on a laptop next to a boxed USB webcam during a Physical AI bootcamp session."
keywords: ["Teachable Machine tutorial", "train AI model without coding", "image classification for beginners", "TensorFlow Lite for beginners", "AI projects for beginners", "machine learning course Cairo"]
author: "San3a Academy Education Team"
program: "physical-ai-bootcamp"
related: ["what-is-physical-ai", "esp32-vs-arduino-beginners"]
featured: false
faq:
  - q: "Do I need to know coding or machine learning to use Teachable Machine?"
    a: "No. You train the model by adding examples and clicking Train, with no machine-learning code. You only need a little code later if you want to use the exported model in your own website, app or hardware project, and the export panel gives you starter snippets."
  - q: "How many images do I need per class?"
    a: "There is no magic number. A practical start is around 100 varied images per class, with roughly the same number in every class. Variety in angle, lighting, background and condition matters more than the total, and the best way to improve a model is to add examples of exactly the cases it gets wrong."
  - q: "Are my photos and recordings uploaded when I train?"
    a: "According to Teachable Machine's FAQ, training happens in your browser tab and your samples are not sent to any servers unless you save the project to your own Google Drive. If you upload your model to get a shareable link, the model is published but your training samples are not."
  - q: "Can a Teachable Machine model run on a microcontroller like the ESP32?"
    a: "Teachable Machine offers an embedded image model, using small greyscale images, that exports to TensorFlow Lite for Microcontrollers. Getting a model running on a board such as the ESP32-S3 takes extra steps beyond this tutorial. San3a Academy's Physical AI Bootcamp gives on-device AI its own session, where you deploy a model on an ESP32-S3 with TinyML so it runs offline."
  - q: "Who can join San3a Academy's Physical AI Bootcamp?"
    a: "It is for adults aged 20 and over and needs no prior machine-learning experience, just basic computer skills and a laptop. Sessions run in person at Fab Lab Egypt in Maadi, Cairo, and a hardware kit is lent to you for the bootcamp."
---

Most people meet AI as a finished app or chatbot, and training your own model sounds like a job for people with maths degrees and powerful GPUs. It isn't. In this **Teachable Machine tutorial** you'll train a working image classifier in your browser without writing any machine-learning code, then take the step most tutorials skip: making a real device react to what the model sees.

Our running example tells Egyptian banknotes apart; for the hardware step we borrow a waste sorter. Along the way you'll learn the lesson that matters most: a model is only as good as its examples.

## What Teachable Machine is (and what it isn't)

Teachable Machine is a web tool from Google for training **image**, **sound** and **pose** models. You create a few classes (categories), give each examples from your webcam, microphone or files, and click Train. Sound models learn from one-second clips. You don't need an account to start, and [according to the official FAQ](https://teachablemachine.withgoogle.com/faq) the model trains inside your browser tab, so your samples aren't sent to any server unless you save the project to your Google Drive.

Why so few examples? The same FAQ explains it uses **transfer learning**: image and pose models build on a pretrained network, MobileNet, that already knows shapes, edges and textures.

Know what it isn't, too:

- **Not general intelligence.** It only picks among your classes. Show the banknote model a sandwich and it will still name a note, unless you teach it a "nothing" class.
- **Not object detection.** It classifies the whole frame; it won't find or count three notes in one photo.
- **Not a counterfeit detector.** Recognising a note's design is not checking its security features.

## Step 1: Pick a problem and plan your classes

A good first project answers one clear question: *"Which banknote is in front of the camera?"* Plan your classes:

| Class | What goes in it |
|---|---|
| 10 pounds | The note, front and back |
| 50 pounds | The note, front and back |
| 100 pounds | The note, front and back |
| Nothing | The empty background, your hand alone, random objects |

Three tips that save hours:

1. **Start small.** Three or four classes teach the whole workflow.
2. **Always include a "Nothing" class,** or the model must choose a note even when there isn't one.
3. **Train in the conditions you'll use:** a camera fixed above a table, or notes held up to a laptop?

## Step 2: Collect a dataset that won't fool you

Engineers have a blunt rule: **trash in, trash out**. A good image dataset has:

- **Variety.** Different angles and distances, daylight and lamplight, flat and in a hand, new and crumpled.
- **Every version of the same thing.** Egypt's 10-pound note, for example, exists in both plastic (polymer) and paper versions, and [the Central Bank of Egypt says both remain valid and circulate side by side](https://en.amwalalghad.com/egypts-c-bank-says-polymer-egp-10-20-notes-still-in-circulation-after-social-media-buzz/). Show only one and the model may fail on the other; polymer's shine also means you need a few shots with glare.
- **Balance.** Roughly the same number of examples per class, so no answer is favoured.
- **No accidental shortcuts.** If every 100-pound note was photographed on a wooden desk and every 50 on white paper, the model may learn "wood means 100." Mix backgrounds across all classes.
- **Movement while recording.** *Hold to Record* captures many frames per second, so slowly turn and move the note; 300 identical frames teach less than 50 varied ones.

As a rule of thumb (not an official number), start with around 100 varied images per class. The same rules apply to a waste sorter: dented cans, flattened bottles, labels facing toward and away from the camera.

## Step 3: Train, test and read the results

Click **Train Model** and keep the tab open until it finishes. The **Preview** panel then shows live confidence bars.

Now test like a sceptic: use **notes the model has never seen**, in another room and light; ask **someone else** to hold them; check **Nothing** with an empty frame; then try a note upside down or on a phone screen.

For numbers, open **Advanced → Under the hood**. Teachable Machine automatically keeps 15% of your samples aside as *test samples* that are never used in training, and it can show you:

- **Accuracy per class** on those test samples. A weak class needs better examples.
- **Confusion matrix:** rows are the real class, columns the prediction. If many 10s land in the 100 column, you know which pair to work on.
- **Accuracy and loss per epoch:** near-perfect on training samples but much lower on test samples means *overfitting*: the model memorised your photos instead of learning the notes.

The fix is nearly always **better data, not more settings**: add examples of exactly what failed, then retrain. You can raise the **epochs** (full passes over your data) a little, but leave batch size and learning rate alone; the tool warns that small learning-rate changes can have huge effects.

## Step 4: Export the model

First, **save your project** to Google Drive or download it: close the tab unsaved and everything is gone.

Then click **Export Model**. The [FAQ confirms](https://teachablemachine.withgoogle.com/faq) you can host the model as TensorFlow.js or download it as TensorFlow or TensorFlow Lite:

| Format | Options | Best for |
|---|---|---|
| TensorFlow.js | Upload (shareable link) or download | Web pages, p5.js sketches, the hardware method below |
| TensorFlow | Keras or SavedModel | Python scripts on a computer |
| TensorFlow Lite | Floating point, quantized, Edge TPU | Phone apps and edge devices |

**TensorFlow Lite for beginners:** a compact model format for phones and small devices; "quantized" shrinks it further by storing numbers with less precision. Teachable Machine also offers an *embedded image model* (small greyscale images) that exports to TensorFlow Lite for Microcontrollers.

Privacy note: anyone with your upload link can use the model, but your training images are not published with it. The quantized, Edge TPU and microcontroller conversions run in the cloud with a subset of your samples, which the tool says is not stored.

## Step 5: Send predictions to real hardware

The simplest setup keeps the model on your laptop and lets a microcontroller act:

**Webcam → model in the browser → class name → USB cable → ESP32 or Arduino → light, buzzer or servo**

Take the waste sorter: when the model confidently sees *Plastic*, *Metal* or *Paper*, the board lights the matching LED.

**On the board**, upload a sketch that listens for one letter at a time (change the pins to match your wiring, and give each LED a series resistor, such as 220 Ω):

```cpp
const int PLASTIC = 4, METAL = 5, PAPER = 13;

void setup() {
  Serial.begin(115200);
  pinMode(PLASTIC, OUTPUT); pinMode(METAL, OUTPUT); pinMode(PAPER, OUTPUT);
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();  // 'P', 'M', 'R' (paper) or 'N' (nothing)
    digitalWrite(PLASTIC, c == 'P');
    digitalWrite(METAL, c == 'M');
    digitalWrite(PAPER, c == 'R');
  }
}
```

**In the browser**, take the export panel's TensorFlow.js snippet and add the Web Serial API, which lets a web page talk to a USB device. [It works in desktop Chrome and Edge (and recent Firefox), but not in Safari](https://caniuse.com/web-serial), and [it only runs on secure pages](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API) (HTTPS or localhost). Connect from a button click, then send a letter only when the answer is confident and has changed:

```js
const codes = { Plastic: "P", Metal: "M", Paper: "R", Nothing: "N" };
let writer, lastSent = "";

async function connect() {            // call this from a button's click
  const port = await navigator.serial.requestPort();
  await port.open({ baudRate: 115200 });
  writer = port.writable.getWriter();
}

// inside the snippet's predict() loop:
const prediction = await model.predict(webcam.canvas);
const best = prediction.reduce((a, b) => (b.probability > a.probability ? b : a));
const code = codes[best.className];
if (writer && code && best.probability > 0.85 && best.className !== lastSent) {
  await writer.write(new TextEncoder().encode(code));
  lastSent = best.className;
}
```

Tips: name your classes exactly as in `codes`; some boards reset when the port opens, so wait a second; if outputs flicker, act only on an answer repeated over several frames. Prefer Python? Send the letter with `pyserial` from the TensorFlow export's snippet.

The next level is running the model **on the board itself**, with no laptop: that's TinyML, a topic for its own guide. For the big picture, read [what physical AI is](../what-is-physical-ai/), and if you're still choosing a board, see [ESP32 vs Arduino for beginners](../esp32-vs-arduino-beginners/).

## Ideas to try next

These **AI projects for beginners** reuse the five steps:

1. **Rock-paper-scissors judge:** an image model that recognises hand gestures.
2. **Voice-controlled lights:** a sound model trained on "on" and "off" (plus the required Background Noise class) that switches LEDs or a NeoPixel strip.
3. **Waste sorter with a flap:** swap the LEDs for a servo that tilts toward the right bin.
4. **A classroom lesson on bias:** train a sound model on one voice and test it on another, as Teachable Machine's FAQ suggests, to show how training data shapes results.

## Take your model off the screen at San3a Academy

To learn this with instructors and real hardware, San3a Academy's [Physical AI Bootcamp](../../programs/physical-ai-bootcamp/) follows this exact journey in six hands-on sessions (24 hours in person at Fab Lab Egypt in Maadi, Cairo):

- **Sessions 2–3:** train image and sound classifiers in Google Teachable Machine, export them as TensorFlow Lite models, connect their predictions to hardware and see why dataset quality decides everything.
- **Session 5:** deploy a model on an ESP32-S3 with TinyML so it runs offline: sensor → model → actuator.
- **Session 6:** build and present your own autonomous, AI-powered device.

Example projects include a banknote classifier and a trash classifier, like this guide's.

It's for adults 20+ with no prior machine-learning experience, just basic computer skills and a laptop. A hardware kit (ESP32-S3 board, sensors and actuators) is lent to you and returned at the end, and you earn a San3a Academy certificate for 24 in-person training hours. New to code and electronics? Our team may suggest starting with [ESP32 for Beginners](../../programs/esp32-for-beginners/). Looking for a hands-on **machine learning course in Cairo**? Browse our [programs for students, graduates and career shifters](../../learners/?stage=university).

## Conclusion: the data is the program

Teachable Machine removes the code, not the thinking: a clear question, honest examples, sceptical testing and an answer that acts in the world. Train your first model tonight, break it, fix it with better data, then make it switch on a light.

**Ready to give your AI a body? [Register for the Physical AI Bootcamp](../../programs/physical-ai-bootcamp/)** through our short form. An advisor will call you within 24 hours and send the round dates, fees and details on WhatsApp.
