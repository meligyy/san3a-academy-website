---
title: "The 5E Lesson Model, Explained With a Hands-On Example"
seoTitle: "5E Lesson Plan: The 5E Model With a Hands-On Example"
description: "How to write a 5E lesson plan for a hands-on science class: each E explained, a full 45-minute smart night-light lesson with timings, and a simple rubric."
slug: "5e-lesson-model-stem"
date: "2026-11-30"
category: "educators"
cover: "/images/blog/5e-lesson-model-stem.jpg"
coverAlt: "Teachers sit together outdoors writing reflections on printed cards in front of an EduMakers Diploma banner."
keywords: ["5E lesson plan", "5E model of instruction", "5E lesson plan example science", "inquiry-based learning", "STEM lesson plan template", "assessment rubric for projects"]
author: "San3a Academy Education Team"
program: "edumakers"
related: ["project-based-learning-for-teachers", "design-thinking-in-the-classroom"]
featured: false
faq:
  - q: "What are the five stages of the 5E model?"
    a: "Engage, Explore, Explain, Elaborate and Evaluate. Students first get curious and share what they already think, then investigate, then build an explanation with the teacher's help, then apply the idea to a new situation, and finally show and reflect on what they understood."
  - q: "Can a 5E lesson fit into one 45-minute period?"
    a: "Yes, if the activity is small and well prepared, for example with a sketch already uploaded to each board. A workable split is about 5 minutes to engage, 12 to explore, 8 to explain, 12 to elaborate and 8 to evaluate. For bigger topics, spread the five stages over two or three periods."
  - q: "Do I need Arduino kits to teach a 5E lesson?"
    a: "No. 5E is a sequence for any lesson. For the night-light example you can run Explore with a light sensor and a multimeter, or with one teacher kit and a projected screen, and still keep every stage."
  - q: "What should a rubric for hands-on projects assess?"
    a: "Assess understanding and process, not only whether the device works. A simple rubric can score scientific understanding, use of evidence, the working build and communication on three levels, and should be shared with students before they start."
  - q: "Where can teachers in Egypt practise 5E lesson planning?"
    a: "San3a Academy's EduMakers Diploma, a full scholarship for educators in Cairo and Aswan, covers the 5E lesson model and assessment rubrics. Mid-program, participants build an Arduino smart device and turn it into a 5E lesson plan with an assessment rubric. Applications are open for Summer 2027."
---

Your supervisor wants this week's lessons "in 5E format". You know the five words by heart, but most of what you find online is theory, slide decks and blank templates. Very few show what a real **5E lesson plan** looks like when students are holding wires, not worksheets.

This guide explains each stage in plain language, then walks through one complete hands-on lesson, a light-sensing smart night-light, timed for a 45-minute period, with a rubric you can copy. It is written for science, maths and STEAM teachers in Egypt, and for the supervisors who review their plans.

## What the 5E model is

The 5E model of instruction was developed by BSCS Science Learning, an American science-education organisation that has used it to design curriculum materials [since the late 1980s](https://bscs.org/reports/the-bscs-5e-instructional-model-origins-and-effectiveness/). It grew out of an earlier "learning cycle" from the 1960s, and it rests on a simple idea: students learn more when they meet an idea through experience before they get the official explanation.

| Stage | What students do | What the teacher does |
|---|---|---|
| **Engage** | Get curious, make a prediction, share what they already think | Pose a puzzle or question; listen for existing ideas, including wrong ones |
| **Explore** | Investigate with materials, collect observations or data | Set up the task, ask questions, hold back the answer |
| **Explain** | Describe what they found in their own words | Introduce the correct terms and concepts, built on what students saw |
| **Elaborate** | Apply the idea to a new situation or challenge | Raise the bar with a fresh problem |
| **Evaluate** | Show and reflect on what they understood | Check progress against clear criteria; students assess themselves too |

The same BSCS review notes that the sequence can shape a whole program, a unit or a single lesson. This post focuses on the single lesson.

## Why 5E fits hands-on and maker lessons

5E is a form of inquiry-based learning, and making is inquiry with your hands: students test ideas, notice surprises and ask "why did that happen?" That is exactly what the Explore stage needs.

The order matters. Research on the learning cycle that 5E grew from, summarised in that BSCS review, reported that it worked best when the exploration came **before** the teacher introduced the terms, and that students themselves preferred to gather their own data before discussing the concept. In a maker lesson, the device gives students something concrete to explore, and the explanation then has something to stick to. If you want the learning theory behind this, our post on [why kids learn better by making](../why-kids-learn-better-by-making/) explains constructionism in plain language.

One distinction: 5E structures **one lesson or a short sequence**. A project that runs over several weeks is a different format, covered in our [project-based learning guide for teachers](../project-based-learning-for-teachers/), and it can contain several 5E lessons.

## A full 5E lesson: the smart night-light

**Topic:** light, sensors and automatic control. **Suits:** preparatory (middle school) science or technology classes, in teams of three or four. **Learning goals:** students can explain how a light sensor's reading changes with light, and can choose a "switch-on" level using their own data.

**Per team:** an Arduino Uno (or compatible board), a breadboard, a light-dependent resistor (LDR), a 10 kΩ resistor, an LED with a 220 Ω resistor, jumper wires and a USB cable. Our [Arduino starter kit guide](../arduino-starter-kit-guide/) explains each part.

**Before the bell:** wire one leg of the LDR to 5V and the other to pin A0, with the 10 kΩ resistor from A0 to GND. Connect the LED and its resistor to pin 9. Upload this short sketch to every board:

```cpp
const int sensorPin = A0;
const int ledPin = 9;
int threshold = 500;  // students change this number

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(sensorPin);
  Serial.println(light);
  if (light < threshold) {
    digitalWrite(ledPin, HIGH);  // dark: lamp on
  } else {
    digitalWrite(ledPin, LOW);   // bright: lamp off
  }
  delay(200);
}
```

With this wiring, the reading falls as the sensor gets darker. On an Uno, `analogRead()` returns a whole number from [0 to 1023](https://docs.arduino.cc/language-reference/en/functions/analog-io/analogRead/).

### 1. Engage

Ask: *"Some street lights and garden lamps switch on by themselves when it gets dark. How does a lamp know it is dark?"* Students write a one-line guess, then compare with a partner. Write three or four answers on the board without correcting them. "Someone switches them on" and "there's a timer" are useful: they are the ideas the lesson will test.

### 2. Explore

Teams open the Serial Monitor and record the number in four conditions: room light, a hand over the sensor, the sensor fully covered, and a phone torch on it. Then they try to make the LED switch on. Your job is to circulate and ask: *"What happens to the number when you cover it? Is that what you predicted?"* Do not explain yet.

### 3. Explain

Build the explanation from the teams' numbers. Introduce the terms now: **sensor** (input), **LED** (output), **light-dependent resistor**, **analog reading**, and **threshold**, the number where the decision flips. Point to the `if` line in the code: the board compares the reading to the threshold and decides. Ask a student to explain the street light again using the new words: sensor, decision, action.

### 4. Elaborate

Set a new challenge: *"Your lamp should switch on when it's really dark, not every time someone's hand passes over it."* Teams must choose a new threshold, justify it with the numbers in their table, edit one line and test it. Fast teams can answer a transfer question: where else could a light sensor save electricity at school?

### 5. Evaluate

Each team gives a 30-second demo while you score it with the rubric below. Then every student fills in an exit ticket: draw the night-light as *input → decision → output*, and answer *"Why did your team choose that threshold?"* Ask students to circle the rubric level they think they reached; that self-assessment is part of the Evaluate stage, not an extra.

## Fitting 5E into a 45-minute period

| Stage | Minutes | Keep it on time by... |
|---|---|---|
| Engage | 5 | One question, one written guess, no long discussion |
| Explore | 12 | Pre-wired boards and a ready data table |
| Explain | 8 | Building on two or three teams' numbers, not all of them |
| Elaborate | 12 | Changing one line of code only |
| Evaluate | 8 | 30-second demos plus a half-page exit ticket |

A few practical notes:

- **Preparation decides the lesson.** If students wire and code from scratch, the technology eats the time. Pre-wire, pre-upload and let students change one variable.
- **Two periods are fine.** For a first attempt, run Engage, Explore and Explain on day one, and Elaborate and Evaluate on day two.
- **Large classes.** With 40 students, form ten teams with rotating roles: builder, recorder, reporter and timekeeper.
- **Few kits.** Use one teacher kit with the Serial Monitor projected, and let teams take turns covering the sensor. Or explore without a board: a multimeter on an LDR shows its resistance dropping in brighter light, which makes the same point.

## Evaluate: a simple rubric for hands-on projects

A good assessment rubric for projects scores the thinking, not only whether the LED lights up. Share it at the start of the lesson so students know what counts.

| Criterion | Beginning | Developing | Secure |
|---|---|---|---|
| **Scientific understanding** | Says the lamp "just works" | Says light changes the reading but not how | Explains that less light gives a lower reading here, and the board compares it to a threshold |
| **Use of evidence** | Threshold chosen by guessing | Threshold based on one reading | Threshold justified with several recorded readings |
| **Working build** | Device not working or not tested | Works in one condition | Tested in all four conditions and adjusted after testing |
| **Communication and teamwork** | One member does most of the talking and work | Roles shared, but explanation uses everyday words | Every member contributes; the team uses the new terms correctly |

Score while teams demo, not afterwards. For a process rubric for open-ended challenges, see the assessment section of our guide to [design thinking in the classroom](../design-thinking-in-the-classroom/).

## Common 5E mistakes

1. **Explaining first.** If Engage becomes a mini-lecture, Explore turns into confirming what you already said. Hold the terms until the Explain stage.
2. **Making Explore a recipe.** Step-by-step instructions with one correct result leave nothing to discover. Give a goal and a data table, not every step.
3. **Treating Evaluate as a quiz at the end.** Evaluation runs through the lesson: the predictions in Engage, the questions you ask during Explore, the demo and the self-assessment.
4. **Elaborate as "more of the same".** A second identical worksheet is practice, not elaboration. Change the situation, as the "hand passing over it" challenge does.
5. **Letting the device become the lesson.** If students leave knowing how to wire but not why the lamp switches, the lesson missed.
6. **Squeezing everything into one period.** Five rushed stages are worse than five calm ones over two days.

## Practise 5E with real projects in EduMakers

San3a Academy's **[EduMakers Diploma](../../programs/edumakers/)** is a hands-on maker-education diploma for educators in Cairo and Aswan, and 5E is built into it. Its Foundations of Maker Education module covers how to plan, teach and assess 21st-century skills through making, including the 5E lesson model and assessment rubrics. The module after it covers physical computing with Arduino.

Mid-program, in weeks 5–6, participants build an Arduino smart device and turn it into a 5E lesson plan with an assessment rubric: the same device-plus-5E pairing as the night-light above.

- EduMakers is part of Nur Tech, a three-year initiative supported by the Drosos Foundation in Cairo and Aswan.
- It is a full scholarship. Accepted participants pay an 800 EGP commitment fee, refunded in full when they complete the scholarship.
- It is open to teachers of any subject and other educators aged 20–50 living in Cairo or Aswan: about 13 weeks of training, then a six-month fellowship with a club of at least 15 of your students.
- The first cohort of 51 teachers graduated in October 2026 after 166+ learning hours, 32 interactive labs, 130+ classroom experiments and two integrated projects.

For the full picture of eligibility, schedule and selection, read our guide to [EduMakers free teacher training](../edumakers-free-teacher-training/), or see everything we offer in our [programs for teachers](../../learners/?stage=teaching).

## Conclusion

A 5E lesson plan is not a form to fill in for your supervisor. It is a promise to your students that they will meet the idea before they are told about it. Start with one small device, a clear question and a short rubric, and let the numbers on the screen do some of the teaching. Your second 5E lesson will be easier than the first.

**Teach in Cairo or Aswan and want to design lessons like this with support? [Apply to EduMakers for Summer 2027](../../programs/edumakers/)**, and the San3a Academy team will review your application and contact shortlisted educators about the next steps.
