# Webume private interview pilot

Open [the interview room](/interview) directly in a signed-in browser. The page defaults to Personal. Sample is disposable. The room is a dedicated private route. The route itself contains no permission or token. No link was sent and no site access was extended.

## Flow

1. Choose a workspace. Select written mode or read and accept the voice processing disclosure. Voice is off until the user presses the call button.
2. A live call requests one audio track before asking the server for a token. A successful token reservation consumes a trial even if the connection later fails. A tab that denied microphone access has not claimed it. For best playback open the room directly rather than in an embedded frame.
3. Use Mute, Unmute, Enable audio if needed, and End call. The client closes the call after 12 minutes. A lost connection or page closure can lose unsaved work. In review, compare suggested fields with the temporary conversation, correct errors and remove sensitive details. Mapping is a local heuristic. An explicit correction such as “I meant the morning shift” can replace the previous suggestion. Ungrouped, unfinished or long turns may require copying from the conversation.
4. Save a private draft into an existing or new career chapter. The server enforces Draft and review permission off. The same D1 commit creates both records when needed. Open Knowledge vault to continue. Submitting for review is a separate consent action. The browser holds unsaved turns in memory. Webume sends only selected fields to the vault and does not persist audio. Voice providers process speech on live calls. Guided voice uses browser speech services and written interviews avoid microphone access.

## Deployment

The implementation adapts the LiveKit call button, microphone, room, audio and teardown patterns from Elev8Ai-15/elev8-talk main at 340a097c8744a91d6c8bf21dc6d9c8fc636d4981. It replaces lead intake and campaign logic with a personal career interview. The managed LiveKit agent uses Deepgram Nova-3, OpenAI GPT-4.1 and Cartesia Sonic-3.5. This is a managed adaptation of the Talk.Elev8 stack. It does not start the sales worker. The managed configuration and test scenario are under interviewer/. Deploying the website does not redeploy the managed agent.

LiveKit agent webume-interviewer-v1. Anonymous embed stays disabled. LiveKit data recording and training settings were disabled at project setup.

For ongoing live calls, configure these server settings on the hosted project and deploy again. Only use a trusted secrets interface. Never add a real key, token or secret to this repository or a browser bundle.

- LIVEKIT_URL = wss://YOUR-PROJECT.livekit.cloud
- LIVEKIT_API_KEY and LIVEKIT_API_SECRET from the same private LiveKit project
- WEBUME_VOICE_ENABLED = true

Remove the three temporary WEBUME_ONE_CALL, WEBUME_ONE_CALL_ROOM and WEBUME_ONE_CALL_UNTIL settings once transitioning to persistent credentials. Setting WEBUME_VOICE_ENABLED to false and deploying disables new connections. Permanent mode provides up to three token requests per signed-in user per UTC day. A fresh room and guest identity, explicit agent dispatch, two-seat limit and a 120-second join token are generated per request. The 120 seconds apply to joining. A trial uses one pre-authorized room, with atomic reservation in the usage table and provider expiry. The application controls issuance and cannot invalidate an already delivered credential by closing a tab.

## Regression checks

Run npm run typecheck, npm run build, npm test, npm run test:worker and npm run test:journey. These use disposable D1, synthetic user identities, simulated browser speech and a LiveKit client stub. No live calls are made by the test commands. The separate audio simulation used a synthetic caller and did not test device microphone permissions. Before broader access, test physical devices and weak networks, verify playback and interruption handling, set provider usage alerts and review data retention with the operator. This pilot has no payment processing.

