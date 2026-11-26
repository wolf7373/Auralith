# Phase 9: real-device test (phone)

Ye steps sirf real phone par ho sakte hain: lock screen, install, app switch. Desktop/CDP proof yahan cover nahi hota.

**Setup**
- Deployed HTTPS link kholo (Vercel). PWA install aur service worker sirf HTTPS par chalte hain; LAN `http://192.168…` par nahi.
- Ek baar online rehkar app poora load hone do: pehli visit par service worker install hota hai.
- Test gaane: **Ruaan** (Arijit Singh, Tiger 3), **DARKHAAST** (Mithoon; official video wala), aur queue mein ek teesra gaana.
- Ek local audio file (mp3/m4a) phone par rakho.
- Har step ke saamne Result likho: PASS / FAIL + note.

## A. Brave (Android)

| # | Step | Expected | Result |
|---|------|----------|--------|
| A1 | Link kholo → menu → "Install app" / "Add to Home screen" | Install prompt mein naam **Auralith** aur dark icon (purple bars). Home screen par icon aata hai, white box ya blurry icon nahi. | |
| A2 | Home screen icon se app kholo | Standalone khulta hai: browser address bar nahi, dark (#0B0A12) splash/status bar. | |
| A3 | Search karke **Ruaan** play karo, phir queue mein DARKHAAST aur ek aur gaana daalo | Gaana bajta hai. Now Playing mein lock wala amber note **nahi** dikhta (Brave). | |
| A4 | Screen lock karo (power button) | Gaana bajta rehta hai. Lock screen par title **Ruaan…**, artist **Arijit Singh**, gaane ki thumbnail. | |
| A5 | Lock screen par Pause, phir Play | Pause par audio rukta hai aur button Play ban jata hai; Play par wahi jagah se chalta hai. | |
| A6 | Lock screen par Next | DARKHAAST shuru hota hai. Lock screen par **turant** naya title/artist (**Mithoon**) aur DARKHAAST ki art; video ka title ("…Full Video Song…") ya channel (T-Series) **nahi**. | |
| A7 | Lock screen seek bar ko beech mein kheencho (agar dikhe) | Audio us jagah se chalta hai; seek bar ka time sahi rehta hai, 0 par wapas nahi jata. | |
| A8 | 10s aage/peeche buttons (agar OS dikhaye) | Ek tap = 10 second jump. | |
| A9 | Gaana 3s se zyada chalne ke baad lock screen par Previous | Wahi gaana shuru se (smart previous). Turant dobara Previous → pichla gaana (Ruaan). | |
| A10 | Unlock karo | App mein wahi gaana, wahi time, play/pause state lock screen jaisa. Video/poster apni jagah par (chhota/hata hua nahi). | |
| A11 | App switch: dusri app kholo 30s, wapas aao | Gaana chalta raha (Brave). Wapas aane par UI time ke saath sahi, koi auto-skip ya error toast nahi. | |
| A12 | Paused rehte hue lock karo, 1 min baad unlock | Gaana paused hi rehta hai; khud se shuru nahi hota, agle gaane par skip nahi hota. | |
| A13 | Notification shade kholo | Auralith media notification wahi title/artist/art aur controls ke saath. | |

## B. Chrome (Android)

| # | Step | Expected | Result |
|---|------|----------|--------|
| B1 | Link kholo → menu → "Install app" | Naam **Auralith**, sahi icon; maskable icon gol/squircle mein kata hua theek dikhe (logo kinare se na kate). | |
| B2 | Installed app se **Ruaan** (YouTube) play karo, Now Playing kholo | Amber note dikhta hai: "Screen lock hone par YouTube gaana Chrome mein ruk sakta hai — background ke liye Brave/Firefox ya apni local files use karo." Settings mein bhi wahi note. | |
| B3 | Screen lock karo | Ho sakta hai gaana ruk jaye (yehi known limit hai, note isi ke liye hai). Agar chalta rahe to bhi PASS: note sirf "sakta hai" kehta hai. Likho kya hua. | |
| B4 | Lock screen par controls dikhte hain to Play dabao | Ya to gaana chalta hai, ya Chrome rok deta hai; app crash/blank nahi hota. Likho kya hua. | |
| B5 | Unlock karo | App sahi state mein: agar gaana ruka tha to Play se wahi jagah se chalta hai; galat gaane par skip nahi hua. | |
| B6 | Note par × dabao, app band karke dobara kholo, YouTube gaana chalao | Note dobara **nahi** dikhta (ek baar ka note). | |

## C. Local audio file (Brave aur Chrome dono)

| # | Step | Expected | Result |
|---|------|----------|--------|
| C1 | Library → Local files → apni mp3/m4a add karke play karo | Gaana bajta hai; amber lock note **nahi** dikhta (local audio). | |
| C2 | Screen lock karo, 2 min wait | Gaana chalta rehta hai, Chrome mein bhi. Lock screen par file ka title/artist aur Auralith icon. | |
| C3 | Lock screen par Pause / Play / Next / seek | Sab kaam karte hain; Next queue ka agla gaana. | |

## D. Offline aur update (koi bhi browser, installed app)

| # | Step | Expected | Result |
|---|------|----------|--------|
| D1 | Airplane mode on karke installed app kholo | App shell khulta hai (blank/dinosaur page nahi), upar "Offline: sirf Local files chalengi". Local files chal sakti hain. | |
| D2 | Airplane mode off | Offline banner hat jata hai; search phir chalti hai. | |
| D3 | Naya deploy hone ke baad app kholo (ya wapas aao) | Neeche toast: "Naya version aaya · Reload". | |
| D4 | Reload dabao | App ek baar reload hota hai, naya version; toast dobara nahi aata, app atakta nahi. | |

## Known limits (fail mat maano, sirf likho)
- iPhone: Safari/Chrome/Brave/Firefox sab WebKit hain. Lock par YouTube rukna expected ho sakta hai; iPhone par test Phase 1.5 mein skip hua tha.
- YouTube gaane ke lock screen controls is par depend karte hain ki browser YouTube iframe ke media session ko dikhata hai ya app ka. Agar lock screen par title "YouTube" ya video ka naam dikhe to screenshot ke saath likho.
- Background playback ke liye silent-audio loop ya wake lock jaisa koi jugaad nahi kiya gaya (SPEC rule).
