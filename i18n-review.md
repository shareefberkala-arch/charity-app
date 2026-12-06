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
