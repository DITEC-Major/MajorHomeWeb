# Major Home – webová verzia

Tá istá appka ako na Androide, spustiteľná v prehliadači (Windows) a na iPhone.

## Skúška na Windows

1. Nainštaluj Node.js (LTS verziu) z https://nodejs.org
2. Rozbaľ ZIP, otvor priečinok v termináli a spusti:

       npm ci
       npm run web

3. Otvor adresu, ktorú vypíše terminál (zvyčajne http://localhost:8081).
4. Zadaj PubNub kľúče, oba kanály a Client ID. Response kanál zadaj celý,
   presne tak, ako si ho mal v Android verzii.

Pozor: tlačidlá brány posielajú skutočné príkazy.

## Skúška na iPhone v domácej sieti

iPhone musí byť na tej istej Wi-Fi ako PC. V Safari otvor `http://IP_ADRESA_PC:8081`.
Ak sa stránka nenačíta, povoľ Node.js vo Windows firewalle.
Údaje treba na iPhone zadať znova.

## Trvalé zverejnenie cez GitHub Pages

1. Vytvor repozitár a nahraj doň obsah priečinka do vetvy `main`, vrátane
   skrytého priečinka `.github` (bez `node_modules` a `dist`).
2. V repozitári: Settings → Pages → Source: **GitHub Actions**.
3. Actions → „Zverejniť web na GitHub Pages“ → Run workflow (ak sa nespustil sám).
4. Adresu `https://MENO.github.io/REPOZITAR/` otvor na iPhone v Safari,
   potom Zdieľať → **Pridať na plochu**.
5. Spusti appku z plochy a zadaj údaje. Appka z plochy má vlastné úložisko,
   oddelené od Safari.

Bezplatný GitHub účet vyžaduje pre Pages verejný repozitár.

## Kľúče

- V kóde nie sú. Ukladajú sa v prehliadači (localStorage) na každom zariadení zvlášť.
- Nedopĺňaj ich do súborov v repozitári. Nikdy nepoužívaj PubNub Secret Key.
- Kto pozná publish/subscribe kľúč a kanál, môže posielať príkazy. Odporúčané je
  zapnúť PubNub Access Manager (appka zatiaľ tokeny nepodporuje).
