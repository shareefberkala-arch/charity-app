# i18n Native Speaker Review Checklist

Please review the Malayalam (`ml`) and Kannada (`kn`) translations listed below where phrasing, cultural tone, compactness on CR80 ID cards, or administrative terminology could benefit from a native speaker's preference.

## Malayalam (`src/lib/i18n/ml.ts`)

| Key | English | Current Translation | Why Unsure |
| --- | --- | --- | --- |
| `app.name` | Charity Care | ചാരിറ്റി കെയർ | Transliterated brand name vs keeping "Charity Care" in English even in Malayalam UI. |
| `app.tagline` | Beneficiary & Aid Management | ഗുണഭോക്തൃ, സഹായ വിതരണ സംവിധാനം | "ഗുണഭോക്തൃ" (beneficiary adjective) + "സഹായ വിതരണ സംവിധാനം" is slightly formal; confirm whether simpler phrasing like "സഹായ വിതരണ സംവിധാനം" is preferred. |
| `roles.super_admin`, `roles.team_leader`, `roles.team_member` | Super Admin / Team Leader / Team Member | സൂപ്പർ അഡ്മിൻ / ടീം ലീഡർ / ടീം മെമ്പർ | Kept English role titles in Malayalam script so team terminology matches verbal usage; confirm vs pure Malayalam equivalents. |
| `nav.logout` | Sign Out | സൈൻ ഔട്ട് | Transliterated "Sign Out" vs "ലോഗൗട്ട്" or "പുറത്തുപോകുക". |
| `auth.sessionTimedOut` | You were signed out because your session was inactive. | ദീർഘനേരം ഉപയോഗിക്കാത്തതിനാൽ നിങ്ങളുടെ സെഷൻ സൈൻ ഔട്ട് ചെയ്തിരിക്കുന്നു. | Natural phrasing check for "session was inactive". |
| `applications.duplicateTitle` | Possible Duplicate Beneficiary | ഒരേപോലെയുള്ള അപേക്ഷ ഉണ്ടാകാൻ സാധ്യതയുണ്ട് | Chose natural sentence instead of literal "സാധ്യമായ ഡ്യൂപ്ലിക്കേറ്റ് ഗുണഭോക്താവ്"; verify tone. |
| `applications.possibleDuplicateBadge` | Possible duplicate | ആവർത്തന സാധ്യത | Short badge label; verify whether "ആവർത്തന സാധ്യത" or "ഡ്യൂപ്ലിക്കേറ്റ് സാധ്യത" is clearer to field staff. |
| `applications.aidTypePresets` | Medical, Education, Food Kit, Housing, Monthly Pension, Marriage Assistance | ചികിത്സാ സഹായം, വിദ്യാഭ്യാസ സഹായം, ഭക്ഷ്യക്കിറ്റ്, ഭവന സഹായം, പ്രതിമാസ പെൻഷൻ, വിവാഹ സഹായം | When clicked as presets, these localize new user entries unless kept in English or normalized; confirm if preset labels should be localized in Malayalam. |
| `idCards.cardTagline` | Beneficiary Assistance Program | ഗുണഭോക്തൃ സഹായ പദ്ധതി | Printed inside a compact 85.6 × 54 mm CR80 card header; verify length and tone. |
| `idCards.signatureLabel` | Authorized Signatory | അധികാരപ്പെട്ട ഒപ്പ് | Verify whether "അധികാരപ്പെടുത്തിയ ഒപ്പ്" or "അംഗീകൃത ഒപ്പ്" sounds more natural on official ID cards. |
| `notifications.liveConnected` / `pollingFallback` | Live / Auto-refresh (30s) | തത്സമയം / സ്വയം പുതുക്കൽ (30s) | Small status badge labels; verify naturalness. |
| `auditLogs.systemActor` | System / Trigger | സിസ്റ്റം / ഓട്ടോമാറ്റിക് | Used "ഓട്ടോമാറ്റിക്" instead of technical "ട്രിഗർ" for readability; confirm preference. |
| `sessionTimeout.warningBody` | You have been inactive. For your security, you will be signed out in | നിങ്ങൾ കുറച്ചുനേരമായി ഉപയോഗിക്കുന്നില്ല. സുരക്ഷയ്ക്കായി നിങ്ങളെ സൈൻ ഔട്ട് ചെയ്യാൻ ഇനി | Followed directly by `MM:SS` countdown; verify sentence flow with trailing countdown timer. |
| `nav.divisionsUnits` | Divisions & Units | ഡിവിഷനുകളും യൂണിറ്റുകളും | Transliterated "Divisions" and "Units" to match local administrative terms; confirm vs Malayalam equivalents like "മേഖലകൾ / ഘടകങ്ങൾ". |
| `applications.divisionLabel` / `unitLabel` | Division / Unit | ഡിവിഷൻ / യൂണിറ്റ് | Transliterated "Division" and "Unit" rather than translating literally so field workers recognize exact hierarchy names. |
| `applications.indianPhoneInvalid` | Enter a valid 10-digit Indian mobile number (starting with 6-9). | ശരിയായ 10 അക്ക ഇന്ത്യൻ മൊബൈൽ നമ്പർ നൽകുക (6-9 ൽ തുടങ്ങുന്നത്). | Verify naturalness of "(6-9 ൽ തുടങ്ങുന്നത്)" in validation text. |
| `applications.entryReasonLabel` | Reason for adding this application | ഈ അപേക്ഷ ചേർക്കാനുള്ള കാരണം | Check tone for super_admin internal prompt. |
| `adminRemarks.remarksSectionSubtitle` | Append-only internal remarks visible only to Super Admins. | സൂപ്പർ അഡ്മിൻമാർക്ക് മാത്രം കാണാവുന്ന ആന്തരിക കുറിപ്പുകൾ (മാറ്റം വരുത്താനാവില്ല). | Used "(മാറ്റം വരുത്താനാവില്ല)" for "append-only / immutable"; confirm clarity. |
| `divisionsPage.bulkImportSubtitle` | Paste one entry per line: "Division, Unit" or "Division". | ഓരോ വരിയിലും "Division, Unit" അല്ലെങ്കിൽ "Division" എന്ന രീതിയിൽ നൽകുക. | Kept format example `"Division, Unit"` in English script so users understand exact comma syntax. |

## Kannada (`src/lib/i18n/kn.ts`)

| Key | English | Current Translation | Why Unsure |
| --- | --- | --- | --- |
| `app.name` | Charity Care | ಚಾರಿಟಿ ಕೇರ್ | Transliterated brand name vs keeping "Charity Care" in English. |
| `app.tagline` | Beneficiary & Aid Management | ಫಲಾನುಭವಿ ಮತ್ತು ನೆರವು ನಿರ್ವಹಣಾ ವ್ಯವಸ್ಥೆ | Slightly long for narrow mobile headers; confirm concise phrasing if needed. |
| `roles.super_admin`, `roles.team_leader`, `roles.team_member` | Super Admin / Team Leader / Team Member | ಸೂಪರ್ ಅಡ್ಮಿನ್ / ಟೀಮ್ ಲೀಡರ್ / ಟೀಮ್ ಮೆಂಬರ್ | Kept English role titles in Kannada script for everyday familiarity; confirm preference. |
| `districts.namePlaceholder` | e.g. Kasaragod | ಉದಾ. ದಕ್ಷಿಣ ಕನ್ನಡ / ಕಾಸರಗೋಡು | Included both Dakshina Kannada and Kasaragod as familiar regional examples; confirm if only one example is preferred. |
| `applications.duplicateTitle` | Possible Duplicate Beneficiary | ಒಂದೇ ರೀತಿಯ ಅರ್ಜಿ ಇರುವ ಸಾಧ್ಯತೆ | Used natural phrasing over literal "ಡ್ಯೂಪ್ಲಿಕೇಟ್ ಫಲಾನುಭವಿ"; verify clarity. |
| `applications.possibleDuplicateBadge` | Possible duplicate | ಮರು-ಅರ್ಜಿ ಸಾಧ್ಯತೆ | Short badge label; confirm vs "ನಕಲು ಸಾಧ್ಯತೆ" or "ಒಂದೇ ರೀತಿಯ ಅರ್ಜಿ". |
| `applications.aidTypePresets` | Medical, Education, Food Kit, Housing, Monthly Pension, Marriage Assistance | ವೈದ್ಯಕೀಯ ನೆರವು, ಶಿಕ್ಷಣ ನೆರವು, ಆಹಾರ ಕಿಟ್, ವಸತಿ ನೆರವು, ತಿಂಗಳ ಪಿಂಚಣಿ, ವಿವಾಹ ನೆರವು | Verify everyday terms used by field teams in coastal Karnataka. |
| `idCards.signatureLabel` | Authorized Signatory | ಅಧಿಕೃತ ಸಹಿ | Check whether "ಅಧಿಕೃತ ಸಹಿ" or "ಅಧಿಕಾರಿಯ ಸಹಿ" is preferred on printed ID cards. |
| `auditLogs.systemActor` | System / Trigger | ಸಿಸ್ಟಮ್ / ಟ್ರಿಗರ್ | Kept "ಟ್ರಿಗರ್" in Kannada script; confirm if "ಸ್ವಯಂಚಾಲಿತ" is clearer. |
| `sessionTimeout.warningBody` | You have been inactive. For your security, you will be signed out in | ನೀವು ನಿಷ್ಕ್ರಿಯರಾಗಿದ್ದೀರಿ. ನಿಮ್ಮ ಭದ್ರತೆಗಾಗಿ ನೀವು ಸೈನ್ ಔಟ್ ಆಗಲು ಇನ್ನು | Followed directly by `MM:SS` countdown; verify natural grammar with the trailing timer. |
| `filters.allAidTypes` | All Aid Types | ಎಲ್ಲಾ ನೆರವಿನ ವಿಧಗಳು | Verify plural/naturalness vs "ಎಲ್ಲಾ ಬಗೆಯ ನೆರವು". |
| `nav.divisionsUnits` | Divisions & Units | ಡಿವಿಷನ್ ಮತ್ತು ಯೂನಿಟ್‌ಗಳು | Transliterated "Division" and "Unit" for clarity with English records; confirm vs pure Kannada words like "ವಿಭಾಗ / ಘಟಕ". |
| `applications.indianPhoneInvalid` | Enter a valid 10-digit Indian mobile number (starting with 6-9). | ಸರಿಯಾದ 10 ಅಂಕಿಯ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ (6-9 ರಿಂದ ಪ್ರಾರಂಭವಾಗುವುದು). | Verify phrasing for "(starting with 6-9)". |
| `applications.entryReasonLabel` | Reason for adding this application | ಈ ಅರ್ಜಿಯನ್ನು ಸೇರಿಸಲು ಕಾರಣ | Check formal administrative tone. |
| `adminRemarks.remarksSectionSubtitle` | Append-only internal remarks visible only to Super Admins. | ಸೂಪರ್ ಅಡ್ಮಿನ್‌ಗಳಿಗೆ ಮಾತ್ರ ಕಾಣುವ ಆಂತರಿಕ ಟಿಪ್ಪಣಿಗಳು (ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ). | Used "(ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ)" for append-only behavior. |
| `divisionsPage.bulkImportSubtitle` | Paste one entry per line: "Division, Unit" or "Division". | ಪ್ರತಿ ಸಾಲಿನಲ್ಲಿ "Division, Unit" ಅಥವಾ "Division" ನಮೂದಿಸಿ. | Kept `"Division, Unit"` in English so users match the comma delimiter accurately. |

## Phase 7C (ID Card Lifecycle) Additions

| Language | Key | English | Current Translation | Why Unsure |
| --- | --- | --- | --- | --- |
| `ml` | `cardLifecycle.reissueButton` | Reissue | വീണ്ടും നൽകുക (Reissue) | Included English `(Reissue)` alongside `"വീണ്ടും നൽകുക"` because `"പുനർവിതരണം"` can feel overly formal for office staff; confirm preference. |
| `ml` | `cardLifecycle.reissueCountLabel` | Reissue Count | പുനർവിതരണ എണ്ണം | Verify whether `"പുനർവിതരണ എണ്ണം"` or `"വീണ്ടും നൽകിയ എണ്ണം"` is clearer. |
| `ml` | `cardLifecycle.reactivateButton` | Reactivate | വീണ്ടും സജീവമാക്കുക | Verify tone for restoring a cancelled ID card (`"വീണ്ടും സജീവമാക്കുക"` vs `"പുനഃസ്ഥാപിക്കുക"`). |
| `ml` | `idCards.validUntilLabel` / `verify.validUntilLabel` | Valid until / Valid Until | കാലാവധി | Short label `"കാലാവധി"` chosen to fit cleanly on the CR80 `85.6 × 54 mm` card; confirm vs `"കാലാവധി തീയതി"`. |
| `kn` | `cardLifecycle.reissueButton` | Reissue | ಮರು-ನೀಡಿ (Reissue) | Added English `(Reissue)` beside `"ಮರು-ನೀಡಿ"` vs `"ಮರು-ವಿತರಿಸಿ"` for administrative clarity; confirm preference. |
| `kn` | `cardLifecycle.reissueCountLabel` | Reissue Count | ಮರು-ವಿತರಣೆ ಸಂಖ್ಯೆ | Confirm `"ಮರು-ವಿತರಣೆ ಸಂಖ್ಯೆ"` vs `"ಮರು-ನೀಡಿಕೆ ಸಂಖ್ಯೆ"`. |
| `kn` | `cardLifecycle.reactivateSubmitButton` | Confirm Reactivate | ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ ದೃಢೀಕರಿಸಿ | Verify naturalness of `"ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ ದೃಢೀಕರಿಸಿ"` in confirmation dialogs. |
| `kn` | `idCards.validUntilLabel` | Valid until | ಮಾನ್ಯತೆ | Short form `"ಮಾನ್ಯತೆ"` kept concise for CR80 `85.6 × 54 mm` card space; confirm vs `"ಮಾನ್ಯತೆ ಅವಧಿ"`. |

## Phase 8A (Manual Activation Gate) Additions

| Language | Key | English | Current Translation | Why Unsure |
| --- | --- | --- | --- | --- |
| `ml` | `activation.title` / `nav.licenseAdmin` | Activation required / License Admin | ആക്ടിവേഷൻ ആവശ്യമാണ് / ലൈസൻസ് അഡ്മിൻ | Kept technical English terms (`ആക്ടിവേഷൻ`, `ലൈസൻസ് അഡ്മിൻ`) in Malayalam script for familiarity; verify preference. |
| `ml` | `activation.claimSectionTitle` | I have paid | ഞാൻ പണം അടച്ചു | Everyday conversational wording; confirm button/section tone vs `"പേയ്‌മെന്റ് പൂർത്തിയാക്കി"`. |
| `ml` | `activation.utrLabel` | UTR / UPI Reference | UTR / UPI റഫറൻസ് | Kept `UTR` and `UPI` acronyms in English script per convention. |
| `ml` | `licenseAdmin.activateWithoutClaimButton` | Activate without a claim | ക്ലെയിം ഇല്ലാതെ സജീവമാക്കുക | Transliterated `"ക്ലെയിം"`; confirm whether `"പേയ്‌മെന്റ് അപേക്ഷയില്ലാതെ സജീവമാക്കുക"` is clearer. |
| `kn` | `activation.title` / `nav.licenseAdmin` | Activation required / License Admin | ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ ಅಗತ್ಯವಿದೆ / ಲೈಸೆನ್ಸ್ ಅಡ್ಮಿನ್ | Used formal `"ಸಕ್ರಿಯಗೊಳಿಸುವಿಕೆ"` for activation; confirm vs `"ಆ್ಯಕ್ಟಿವೇಶನ್"`. |
| `kn` | `activation.claimSectionTitle` | I have paid | ನಾನು ಪಾವತಿ ಮಾಡಿದ್ದೇನೆ | Natural button/heading phrasing; verify tone vs `"ಪಾವತಿ ಮಾಡಲಾಗಿದೆ"`. |
| `kn` | `licenseAdmin.activateWithoutClaimButton` | Activate without a claim | ಕ್ಲೈಮ್ ಇಲ್ಲದೆ ಸಕ್ರಿಯಗೊಳಿಸಿ | Used `"ಕ್ಲೈಮ್"`; confirm whether `"ಪಾವತಿ ಅರ್ಜಿಯಿಲ್ಲದೆ ಸಕ್ರಿಯಗೊಳಿಸಿ"` reads better. |
| `ml` | `licenseAdmin.deactivateButton` | Deactivate (lock the app) | നിർജ്ജീവമാക്കുക (ആപ്പ് ലോക്ക് ചെയ്യുക) | Used `"നിർജ്ജീവമാക്കുക"`; confirm natural phrasing for admin lock button. |
| `kn` | `licenseAdmin.deactivateButton` | Deactivate (lock the app) | ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಿ (ಆ್ಯಪ್ ಲಾಕ್ ಮಾಡಿ) | Used `"ನಿಷ್ಕ್ರಿಯಗೊಳಿಸಿ"`; confirm natural phrasing for admin lock button. |
