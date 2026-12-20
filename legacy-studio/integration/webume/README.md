# Optional Webume export route
This code belongs in a staging checkout of Elev8Ai-15/Webume. It is inactive in the studio. The source tree was inspected at baf1c20002ec47e9f055cb14d1626c0eb9a1d4b7. Recheck auth and field names if the repository advanced.

1. In a new branch copy the two files in src/app/api/export/legacy into the same new directory in Webume. Keep Clerk middleware on /api/export/legacy. Do not replace the ATS route.
2. Optionally place an anchor in the signed-in profile page. Use the label “Download career data” and href="/api/export/legacy". Explain the export includes work history and location. Confirm the user wants to download it. Keep it off public pages.
3. Set ENABLE_LEGACY_EXPORT=true only on the staging service. Run the repository type check and tests using staging credentials. Its build command runs migrations. Do not use the production database.
4. Verify disabled requests return 404, signed-out users are blocked, a user without a profile gets 404 and two signed-in users receive only their own records. Check the JSON response cannot be cached. Read free text for confidential material before import.
5. In the studio switch to Personal, then My Webume, Import profile. Select and confirm roles. The bridge is a one-time transfer, with no back-write or ongoing sync. It copies basic professional fields, skills, roles, responsibilities and metrics. It omits raw source documents, linked references, contact fields, organization metadata and media.
6. Disable the flag and revert the two new files to roll back. Imported copies remain in the studio until the owner removes them there.
