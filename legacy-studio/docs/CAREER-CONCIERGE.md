# Phase 23 · AI career concierge

The concierge helps someone explore a shared professional history. It identifies itself as an AI guide and quotes the candidate. The candidate remains the source of claims about work and results.

## Try the original sample

Open **Employer profile** from Overview or My Webume, or go to `/employer?mode=sample`.

1. Ask “Who did they coach?” The profile describes teaching technicians how to document repeat calls. Choose **View Service Lead** to see the entry.
2. Ask “When was that?” The guide points to 1996–2006. Ask “What came next?” for Regional Manager, then “What was the scale?” for eight stores.
3. Ask “Where did they use Team development?” to explore experience across two jobs. Choose a company to narrow the conversation.
4. Ask about an unlisted technology. A missing match is a limit on the evidence in this view. It tells you nothing about other work the candidate may have done.
5. Use **Earlier questions** to revisit a source. **Clear chat** removes the current exchange and history and stops pending speech or model work.

The sample uses fictional roles. A customized sample or a personal profile may have different answers.

## Choose what an employer can use

Open **Customize**. Select the roles, fields and previously approved stories. **Enable AI career concierge** starts on for a new selection. Turn it off for a timeline without a question box. Review the preview, then use **Share profile** to approve that selection and its concierge setting for one account. The link manager shows the saved setting. To change an issued link, revoke it and create another.

- Previously issued links keep basic profile search. The new setting is an optional property of the existing grant. The concierge option itself needs no migration. The [Phase 24 gateway](EMPLOYER-GATEWAY-AUDIT.md) adds a migration for personalized URLs.
- The host still controls site access. The deployed owner-only audience needs a separate access decision before a real employer can open the site. No email is sent.
- The concierge receives the projected profile, never the original studio records or interview transcript. Review all selected free text for sensitive details. An omitted employer can still be mentioned in the summary or another selected role.
- Shared answers and playback check the current grant before use. The check sends only the action and the profile path or legacy identifier to the authenticated reader endpoint. A failed check closes the shared view. The existing viewer also rechecks every 30 seconds, clears when hidden and enforces expiry. Material already viewed or copied cannot be recalled.

## How the guide answers

A small local nearest-neighbor classifier compares question words and phrases against built-in examples. The guide combines an active role or story from the preceding answer with dates, explicit skill tags, related terms and ranked passages from this one projection. It can ask for clarification when several roles match. It retains up to eight exchanges in React memory. There is no transcript table or browser storage of questions. The [optional activity report](EMPLOYER-INSIGHTS.md) can count a reader’s explicit jump to a role after they opt in. Questions, answers and audio stay out of that report.

The guide offers a timeline, comparisons, examples, story details and reported outcomes. Missing evidence can lead to a missed match or a request for clarification. Skill associations may reflect related wording. A figure such as a store count describes scope and need not represent improvement. Hiring judgments and private data requests are outside the purpose of the guide.

If the browser reports a ready language model, an unmatched question offers **Try the on-device language model**. This optional step examines up to 32 excerpts truncated to 280 characters each, with the question and limited prior context. The model can select one excerpt index or abstain. Its prose is never displayed or spoken. The selected source is shown in full with a possible-match label. Unsupported, malformed, out-of-range or timed-out responses leave the original no-match answer in place. The app does not request a model download or call a hosted model.

## Voice

Open **Privacy & voice** to check this device. Text remains available with no additional setup.

- **Dictate** appears when the browser reports installed local English (US) recognition. It requests the microphone on click, listens for one question, then places final text in the question field. Review or edit before submitting. Dictation stops on cancel, error, page hiding or a 20-second timeout. There is no automatic submission or cloud recognition fallback.
- **Listen** appears with an available local English speech synthesis voice. It speaks the answer, with Webume pronounced “web-oo-may”. **Stop reading** ends playback. The device selects the voice. This is separate from Ellis and uses no LiveKit room or interview credit.
- If a device lacks these capabilities, the controls remain hidden. Optional APIs are checked at runtime. Reload after changing device speech settings.

## Validation

Run `npm run verify` in the app directory. The tests cover multi-turn navigation, role ambiguity, sources, story results, withheld content, optional local language-model responses, consent settings, legacy links and use after revocation. A compiled Worker and disposable D1 database exercise the recipient and owner flow. Browser API doubles cover local speech and model paths, including cancellation and invalid output. Testing voice quality or microphone permission prompts requires a compatible physical device.
