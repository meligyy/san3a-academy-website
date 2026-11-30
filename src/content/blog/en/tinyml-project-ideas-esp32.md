---
title: "6 TinyML and AI Project Ideas for the ESP32"
seoTitle: "TinyML Projects: 6 ESP32 AI Ideas, Easy to Capstone"
description: "Six TinyML projects and ESP32 AI ideas, each mapped sensor → model → actuator, with the data it needs, its difficulty and where the model really runs."
slug: "tinyml-project-ideas-esp32"
date: "2026-11-30"
category: "ai"
cover: "/images/blog/tinyml-project-ideas-esp32.jpg"
coverAlt: "Two learners study code on a laptop next to an ESP32 board, a USB webcam and small servo motors wired up for a physical AI project."
keywords: ["TinyML projects", "ESP32 AI projects", "ESP32-S3 machine learning", "edge AI project ideas", "AI graduation project ideas", "TensorFlow Lite Micro projects"]
author: "San3a Academy Education Team"
program: "physical-ai-bootcamp"
related: ["teachable-machine-beginners-guide", "what-is-physical-ai"]
featured: false
faq:
  - q: "Can I run TinyML on a classic Arduino Uno?"
    a: "Not for projects like these. The Uno R3's ATmega328P has just 2 kB of SRAM, which leaves almost no room for a model's working memory alongside your sensor code. A board such as the ESP32-S3, with 512 KB of internal SRAM, is a far better fit, and you can still program it with Arduino-style C++."
  - q: "Does every TinyML project run the AI model on the ESP32 itself?"
    a: "No. Motion and sound models are small enough to run on the board. Most image classifiers that beginners train, for example in Teachable Machine, run on a laptop with a webcam and send their prediction to the ESP32 over USB, and the board then drives lights, a servo or a buzzer."
  - q: "Which TinyML project is best for a beginner?"
    a: "Start with voice-controlled lights or a rock-paper-scissors judge, where the model runs on your laptop and the board only acts. Then move to a motion classifier with an MPU6050, which is the easiest way to run a model on the board itself."
  - q: "Is a TinyML project good enough for a graduation project?"
    a: "It can be, if you solve a real problem for a real user, compare your model with a simple rule-based version, test it on data it has never seen and document the results. An offline device that senses, decides and acts is a strong base for a final-year project."
  - q: "Where can I learn to build TinyML projects in Cairo?"
    a: "San3a Academy's Physical AI Bootcamp runs six hands-on sessions (24 in-person hours) at Fab Lab Egypt in Maadi. You train image, sound and sensor models, connect them to hardware and deploy a model on an ESP32-S3 so it runs offline. It needs no prior machine-learning experience, and a hardware kit is lent to you."
---

You can blink an LED and read a sensor on an ESP32. Now you want the board to *recognise* something: a word, a gesture, a piece of plastic. Good news: **TinyML projects** are within reach of anyone with a little Arduino experience. The catch is that most project lists blur one question: does the AI model actually run on the board, or on a laptop beside it?

This guide gives you six ideas, from a weekend build to a capstone, each written as **sensor → model → actuator**, with the data it needs, its difficulty, an Egyptian use case and an honest answer about where the model runs.

## TinyML in one minute: AI that runs on the board

TinyML means running a machine-learning model on a microcontroller instead of a computer or the cloud. The workflow almost always looks like this:

1. **Collect data** with the same sensor the device will use.
2. **Train** a small model on your laptop or in a browser tool.
3. **Shrink** it, usually by quantising its 32-bit numbers to 8-bit integers. Rule of thumb: each weight drops from 4 bytes to 1, so the model ends up roughly four times smaller.
4. **Compile** it into your firmware and run *inference* (predictions) on the board, over and over as new readings arrive.

The software that runs the model is tiny. Google's documentation says [LiteRT for Microcontrollers needs no operating system, its core runtime fits in 16 KB on an Arm Cortex-M3, and it has been ported to the ESP32](https://developers.google.com/edge/litert/microcontrollers/overview). Its example projects live in the open-source TensorFlow Lite for Microcontrollers (TFLM) repository, which is why you will see both names. If sensing, thinking and acting is a new idea for you, start with [what physical AI is](../what-is-physical-ai/).

## On the board or on the laptop? Two ways to connect AI to hardware

| | Model on a laptop (tethered) | Model on the board (TinyML) |
|---|---|---|
| How it works | Webcam or mic → model on the laptop → class name over USB → ESP32 acts | Sensor → model on the ESP32-S3 → actuator, all on one board |
| Best for | Webcam images, quick experiments | Motion, vibration, sound, simple sensor data |
| Needs | The laptop stays connected | Just power: no laptop, no internet |
| Difficulty | Easier: no model conversion | Harder: memory limits, conversion, on-device testing |
| Typical tools | Teachable Machine, Web Serial or Python | LiteRT for Microcontrollers, Edge Impulse, Espressif libraries |

Neither is "fake AI". The tethered setup is the fastest way to learn how predictions become actions, and our [Teachable Machine tutorial](../teachable-machine-beginners-guide/) shows it step by step. TinyML is what you need when the device must work alone: on a battery, in a field, or wherever the connection is unreliable.

## 6 TinyML and ESP32 AI project ideas, from easy to capstone

| # | Project | Sense | Think | Act | Model runs on | Difficulty |
|---|---|---|---|---|---|---|
| 1 | Voice-controlled lights | Microphone | Sound classifier | NeoPixel lights | Laptop, then board | Easy → medium |
| 2 | Rock-paper-scissors judge | Webcam | Image classifier | LEDs, buzzer, servo | Laptop | Easy |
| 3 | Smart waste sorter | Webcam | Image classifier | Servo flap | Laptop | Medium |
| 4 | Banknote reader | Webcam | Image classifier | Beep patterns | Laptop | Medium |
| 5 | Motion recogniser | MPU6050 | Motion classifier | Lights, relay, buzzer | ESP32-S3 | Medium |
| 6 | Offline guardian (capstone) | Several sensors | On-board model + rules | Relay, buzzer, lights | ESP32-S3 | Hard |

### 1. Voice-controlled lights

**Microphone → sound classifier → NeoPixel lights.** Train two or three words plus a background-noise class. Start with the model on your laptop sending a letter to the ESP32 over USB, then level up to on-board keyword spotting. The classic TinyML example, [micro_speech, recognises "yes" and "no" with a model of less than 20 kB](https://github.com/tensorflow/tflite-micro/tree/main/tensorflow/lite/micro/examples/micro_speech), and [Espressif's ESP-SR library offers offline wake-word and command recognition on the ESP32-S3](https://github.com/espressif/esp-sr).

- **Data:** many short recordings of each word from different people, plus "silence" with a fan, TV or street noise behind it.
- **Egyptian twist:** train it on the Egyptian Arabic words for "light on" and "off" ("nawwar" and "etfi") for a grandparent who finds small switches hard to reach.

### 2. Rock-paper-scissors judge

**Webcam → image classifier → LEDs, buzzer and a servo scoreboard.** The friendliest way to learn classes, confidence scores and why you need a "nothing" class.

- **Data:** each gesture from several hands, distances and lighting conditions, plus an empty frame.
- **Use case:** a game stand that draws a crowd at a school open day.

### 3. Smart waste sorter

**Webcam → image classifier (plastic, metal, paper, nothing) → servo-driven flap.** Our [Teachable Machine tutorial](../teachable-machine-beginners-guide/) builds the LED version; the new challenge here is mechanical. Move the flap only when the answer is confident and repeated over several frames, then hold it until the item has dropped.

- **Data:** apply the tutorial's image rules, then retake shots inside the finished chute, under its own light, because that is all the camera will ever see.
- **Use case:** a recycling corner for a school canteen or a residential compound.

### 4. Banknote reader

**Push button → webcam → image classifier → a distinct beep pattern for each note**, an assistive device for someone with low vision. The model itself is the running example of our Teachable Machine tutorial, including why you need both versions of the 10- and 20-pound notes, which the Central Bank of Egypt said in April 2025 [remain valid side by side](https://en.amwalalghad.com/egypts-c-bank-says-polymer-egp-10-20-notes-still-in-circulation-after-social-media-buzz/).

- **Data:** add shots of notes held the way the user will hold them: tilted, too close, partly covered by fingers. Give "not sure" its own sound, so a low-confidence answer is never read out as a note.
- **Limit:** it recognises a note's design; it is **not** a counterfeit detector.

### 5. Motion recogniser

**MPU6050 accelerometer and gyroscope → motion classifier on the ESP32-S3 → lights, relay or buzzer.** The best first project for running a model on the board itself, because motion data is small and quick to collect. Wave a "wand" to switch a fan, detect a shake or a fall, or tell normal machine vibration from odd vibration.

- **Data:** short windows of six readings (three acceleration axes, three rotation axes), dozens of repetitions per movement, plus an "idle" class.
- **Egyptian use case:** a clip-on monitor for a rooftop water pump that buzzes when its vibration pattern changes.

### 6. Capstone: an offline guardian

**Several sensors → on-board model plus simple rules → relay, buzzer and lights, with no internet.** Combine a motion or vibration model on the ESP32-S3 with an ultrasonic distance sensor and a DHT11. Rules handle what rules do well; the model handles patterns rules can't describe. A rule can be as simple as "fan on above 35 °C, off below 33 °C". The numbers are only an example; the gap stops the relay clicking on and off around one value.

- **Why offline matters:** a farm, poultry house or pump room often has weak connectivity. A device that decides locally keeps working.
- **Data:** everything above, plus a log of tests in the place the device will live.

**Safety tip for projects 5 and 6:** keep the relay on the low-voltage side. Switch a 5 V or 12 V fan, pump or LED strip from its own power supply, never straight from an ESP32 pin. Don't wire a relay module into 220 V mains as a beginner; for a mains appliance, use a ready-made, certified smart plug or ask a qualified electrician.

## Collecting sound and motion data that works

Image datasets have their own rules, covered in the [Teachable Machine tutorial](../teachable-machine-beginners-guide/). Sound and motion data need a few more:

- **Record with the final hardware,** mounted exactly as it will be. A phone microphone and the board's microphone hear differently.
- **Fix the sample rate and window length,** and keep them identical on the device. As a starting point, about 1 second covers a spoken word and 1–2 seconds a gesture; match the window to the longest event you want to catch.
- **Always add a "nothing" class:** background noise for sound, "idle" for motion.
- **Vary people and places:** voices, hands, speeds, rooms, times of day.
- **Test on new sessions.** Test clips from the same recording session as your training clips flatter your accuracy.
- **Save raw CSV files** with a clear header so you can retrain later:

```text
timestamp_ms,ax,ay,az,gx,gy,gz,label
0,0.02,-0.98,0.11,1.3,-0.4,0.2,wave
```

New to wiring an MPU6050, an ultrasonic sensor or a DHT11? Our [guide to Arduino and ESP32 sensors](../arduino-sensors-guide/) covers each one and the wiring mistakes behind false readings.

## Why the ESP32-S3 (and not a classic Arduino Uno)

If you searched for AI projects with Arduino, here is the honest answer: the classic Uno is too small. [Its ATmega328P has 32 kB of flash and just 2 kB of SRAM](https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf), and a model needs working memory on top of your own code.

According to Espressif, the ESP32-S3 is a [dual-core Xtensa LX7 microcontroller running at up to 240 MHz, with 512 KB of internal SRAM, support for external PSRAM, and vector instructions that accelerate neural-network and signal-processing workloads](https://www.espressif.com/en/products/socs/esp32-s3). It adds Wi-Fi and Bluetooth for when you *do* want to report results, and you still program it in Arduino-style C++. Choosing your first board? Read [ESP32 vs Arduino for beginners](../esp32-vs-arduino-beginners/).

Tools are maturing too: [Edge Impulse documents data collection and deployment for ESP32 boards such as the ESP-EYE](https://docs.edgeimpulse.com/hardware/boards/espressif-esp32), including export as an Arduino library.

## Growing one idea into a graduation project

Any of these can become one of your strongest **AI graduation project ideas** if you add engineering rigour:

1. **Name a real user and problem.** "A sorter for our faculty cafeteria" beats "a waste classifier".
2. **Build a rule-based baseline first,** then show where thresholds fail and how much the model helps.
3. **Measure honestly:** accuracy and a confusion matrix on data from new people and places.
4. **Test on the device, in the field:** latency, false alarms, what happens when the model is wrong.
5. **Design for power and a body:** battery life and an enclosure turn a demo into a product.
6. **Argue privacy:** with on-device processing, raw audio can stay on the board.
7. **Document everything:** dataset, settings, wiring and failures. That record becomes your portfolio.

## Build them in six sessions at San3a Academy

San3a Academy's [Physical AI Bootcamp](../../programs/physical-ai-bootcamp/) teaches this journey in six 4-hour sessions (24 in-person hours) at Fab Lab Egypt in Maadi, Cairo, on two evenings a week, usually from 6 PM. A round takes about three weeks.

- **Session 1:** program an ESP32-S3 in C++ with VS Code and PlatformIO, driving NeoPixels, a servo, a buzzer and a relay.
- **Sessions 2–3:** train image and sound classifiers in Google Teachable Machine, export them as TensorFlow Lite models and connect their predictions to hardware.
- **Session 4:** add an MPU6050, an ultrasonic sensor and a DHT11, record CSV datasets and write threshold logic.
- **Session 5:** deploy a model on the ESP32-S3 and close the loop offline: sensor → model → actuator.
- **Session 6:** build and present your capstone, a device that senses, decides with its on-board model and acts.

Example projects include voice-controlled lights and rock-paper-scissors, trash and banknote classifiers, plus a motion-based model: the same family as this list. It is for adults 20+, with no prior machine-learning experience needed, and a hardware kit (ESP32-S3 board, sensors and actuators) is lent to you. Final-year students looking for a graduation-project direction are among the people it was built for. New to code and electronics? Start with [ESP32 for Beginners](../../programs/esp32-for-beginners/). Prefer cloud dashboards? See the [IoT Explorers Bootcamp](../../programs/iot-explorers-bootcamp/).

## Conclusion: pick one, finish it, then make it smarter

You don't need all six. Pick the idea closest to a problem you care about, get the tethered version working this week, then move one model onto the board.

**Ready to build AI that senses, thinks and acts? [Register for the Physical AI Bootcamp](../../programs/physical-ai-bootcamp/)** through our short form. An advisor will call you within 24 hours and send the round dates, fees and details on WhatsApp.
